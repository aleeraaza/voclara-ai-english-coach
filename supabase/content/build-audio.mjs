// Recorded audio (PREMIUM_PLAN.md 4.1). Renders every line of every Listening script, and
// every examiner line of every Speaking set, once with Azure neural voices, keeps the MP3s,
// uploads them to the private "listening-audio" bucket (it holds both) and writes the
// migration that tells the app they exist. Nothing is synthesised at runtime.
//
//   node supabase/content/build-audio.mjs                 dry run: casting and character counts (free)
//   node supabase/content/build-audio.mjs --voices        check every voice name with Azure (free)
//   node supabase/content/build-audio.mjs --render        render missing lines (uses your Azure key)
//   node supabase/content/build-audio.mjs --upload [--env supabase/.env.test]
//                                                         upload rendered files to that stack's Storage
//   node supabase/content/build-audio.mjs --sql <file>    write supabase/migrations/<file> from the manifest
//   add --only <slug> to limit any step to one test
//
// Keys come from supabase/.env (never the app): AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.
// Upload reads the stack's URL (API_URL or SUPABASE_URL) and SERVICE_ROLE_KEY from --env:
// a secret key (sb_secret_...) or a legacy service_role key.
//
// Each line's file name carries a hash of its voice, text and the audio format, so changing
// a line re-renders only that line. Rendered files live in supabase/content/audio/
// (git-ignored); supabase/content/audio-manifest.json (committed) records what exists.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { listening, listeningDrills } from "./listening.mjs";
import { speaking } from "./writing-speaking.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const AUDIO_DIR = join(HERE, "audio");
const MANIFEST = join(HERE, "audio-manifest.json");
const BUCKET = "listening-audio";
// 24 kHz mono MP3 at 48 kbit/s: clear speech, about 6 KB a second.
const FORMAT = "audio-24khz-48kbitrate-mono-mp3";
const KBPS = 48;

// Voices by accent, female then male. Run --voices to check them against Azure's list.
// Mostly British and Australian, as in the real test, with other accents mixed in.
export const VOICES = {
  "en-GB": { female: ["en-GB-SoniaNeural", "en-GB-LibbyNeural"], male: ["en-GB-RyanNeural", "en-GB-ThomasNeural"] },
  "en-AU": { female: ["en-AU-NatashaNeural"], male: ["en-AU-WilliamNeural"] },
  "en-NZ": { female: ["en-NZ-MollyNeural"], male: ["en-NZ-MitchellNeural"] },
  "en-IE": { female: ["en-IE-EmilyNeural"], male: ["en-IE-ConnorNeural"] },
  "en-US": { female: ["en-US-JennyNeural"], male: ["en-US-GuyNeural"] },
  "en-CA": { female: ["en-CA-ClaraNeural"], male: ["en-CA-LiamNeural"] },
  "en-IN": { female: ["en-IN-NeerjaNeural"], male: ["en-IN-PrabhatNeural"] },
  "en-ZA": { female: ["en-ZA-LeahNeural"], male: ["en-ZA-LukeNeural"] },
};
// The main accent of each test in turn; a third speaker comes from the next accent along.
const ACCENT_ROTATION = ["en-GB", "en-AU", "en-GB", "en-NZ", "en-GB", "en-IE", "en-AU", "en-US", "en-GB", "en-CA", "en-AU", "en-IN", "en-GB", "en-ZA"];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

/** Reads KEY=value lines (no shell expansion). */
function readEnv(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

/** Who speaks with which voice in one test. Content can override with `voices: { Speaker: "voice" }`. */
export function castTest(test, index) {
  const speakers = [...new Set(test.script.map(([, speaker]) => speaker))];
  const accent = test.accent ?? ACCENT_ROTATION[index % ACCENT_ROTATION.length];
  const next = ACCENT_ROTATION[(index + 1) % ACCENT_ROTATION.length];
  const cast = {};
  const used = new Set(Object.values(test.voices ?? {}));
  speakers.forEach((speaker, i) => {
    if (test.voices?.[speaker]) {
      cast[speaker] = test.voices[speaker];
      return;
    }
    // Gender from the content (`genders`), else first speaker female, second male.
    const gender = test.genders?.[speaker] ?? (i % 2 === 0 ? "female" : "male");
    // The first two speakers share the test's accent; others come from the next accent.
    // Never give two speakers the same voice.
    const order = i < 2 ? [accent, next, "en-GB", "en-AU"] : [next, accent, "en-GB", "en-AU"];
    const voice = order.flatMap((a) => VOICES[a][gender]).find((v) => !used.has(v));
    if (!voice) throw new Error(`${test.slug}: no ${gender} voice left for ${speaker}; add one to VOICES or set voices.`);
    cast[speaker] = voice;
    used.add(voice);
  });
  return cast;
}

const escapeXml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function ssml(voice, text) {
  const lang = voice.split("-").slice(0, 2).join("-");
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}"><voice name="${voice}">${escapeXml(text)}</voice></speak>`;
}

// Speaking examiners, one per set in turn (content can set `examiner: "voice"`). Calm,
// clear voices, mostly British and Australian as in the real test.
const EXAMINERS = ["en-GB-RyanNeural", "en-GB-SoniaNeural", "en-AU-NatashaNeural", "en-GB-ThomasNeural", "en-AU-WilliamNeural", "en-GB-LibbyNeural"];
// The examiner's fixed Part 2 lines. SpeakingTest.tsx shows the same text in its bubble:
// the build checks they still match.
export const EXAMINER_LINES = {
  "p2-intro": "Now, I'm going to give you a topic. You have one minute to prepare.",
  "p2-start": "Please start speaking now.",
};
const SPEAKING_SCREEN = join(ROOT, "apps", "mobile", "src", "features", "exam", "SpeakingTest.tsx");

/** The examiner's lines for one Speaking set, in the order the test asks them. */
export function examinerScript(set) {
  return [
    ...(set.part1 ?? []).map((q, i) => [`p1-${i}`, q]),
    ...(set.cue ? Object.entries(EXAMINER_LINES) : []),
    ...(set.part3 ?? []).map((q, i) => [`p3-${i}`, q]),
  ];
}

const hashOf = (voice, text) => createHash("sha256").update(`${FORMAT}|${voice}|${text}`).digest("hex").slice(0, 10);

const line = (slug, id, speaker, text, voice) => {
  const hash = hashOf(voice, text);
  return { id, speaker, text, voice, hash, path: `${slug}/${id}-${hash}.mp3` };
};

/** Every line of every Listening test and Speaking set, with its voice and file path. */
export function plan(only) {
  const heard = [...listening, ...listeningDrills].map((test, index) => {
    const cast = castTest(test, index);
    return {
      slug: test.slug,
      title: test.title,
      cast,
      lines: test.script.map(([id, speaker, text]) => line(test.slug, id, speaker, text, cast[speaker])),
    };
  });
  const asked = speaking.map((set, index) => {
    const voice = set.examiner ?? EXAMINERS[index % EXAMINERS.length];
    return {
      slug: set.slug,
      title: set.title,
      cast: { Examiner: voice },
      lines: examinerScript(set).map(([id, text]) => line(set.slug, id, "Examiner", text, voice)),
    };
  });
  return [...heard, ...asked].filter((t) => !only || t.slug === only);
}

/** The Speaking screen must show the same fixed lines the examiner says. */
function checkExaminerLines() {
  if (!existsSync(SPEAKING_SCREEN)) return;
  const screen = readFileSync(SPEAKING_SCREEN, "utf8");
  const missing = Object.entries(EXAMINER_LINES).filter(([, text]) => !screen.includes(JSON.stringify(text)));
  if (missing.length) {
    console.error(`SpeakingTest.tsx no longer says: ${missing.map(([id]) => id).join(", ")}. Update EXAMINER_LINES or the screen.`);
    process.exit(1);
  }
}

const local = (path) => join(AUDIO_DIR, path);

function loadManifest() {
  return existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
}

function saveManifest(manifest) {
  const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
  writeFileSync(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
}

function azure() {
  const env = { ...readEnv(join(ROOT, "supabase", ".env")), ...process.env };
  const key = env.AZURE_SPEECH_KEY;
  const region = env.AZURE_SPEECH_REGION;
  if (!key || !region) {
    console.error("Add AZURE_SPEECH_KEY and AZURE_SPEECH_REGION to supabase/.env first.");
    process.exit(1);
  }
  return { key, region };
}

async function checkVoices(tests) {
  const { key, region } = azure();
  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
    headers: { "Ocp-Apim-Subscription-Key": key },
  });
  if (!res.ok) throw new Error(`Azure voices list: ${res.status} ${await res.text()}`);
  const names = new Set((await res.json()).map((v) => v.ShortName));
  const wanted = new Set([...Object.values(VOICES).flatMap((a) => [...a.female, ...a.male]), ...tests.flatMap((t) => Object.values(t.cast))]);
  const missing = [...wanted].filter((v) => !names.has(v));
  if (missing.length) {
    console.error(`Not available in ${region}: ${missing.join(", ")}`);
    process.exit(1);
  }
  console.log(`All ${wanted.size} voices are available in ${region}.`);
}

async function render(tests) {
  const { key, region } = azure();
  const manifest = loadManifest();
  let made = 0;
  let chars = 0;
  for (const t of tests) {
    for (const line of t.lines) {
      const file = local(line.path);
      if (existsSync(file)) continue;
      // The free tier limits requests per minute: wait and retry on 429 (and brief 5xx).
      let res;
      for (let attempt = 0; ; attempt++) {
        res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
          method: "POST",
          headers: {
            "Ocp-Apim-Subscription-Key": key,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": FORMAT,
            "User-Agent": "content-build",
          },
          body: ssml(line.voice, line.text),
        });
        if (res.ok || attempt >= 6 || !(res.status === 429 || res.status >= 500)) break;
        const wait = Number(res.headers.get("retry-after")) * 1000 || 5000 * (attempt + 1);
        process.stdout.write(`\n  ${res.status}: waiting ${Math.round(wait / 1000)}s `);
        await new Promise((r) => setTimeout(r, wait));
      }
      if (!res.ok) throw new Error(`${line.path}: Azure ${res.status} ${await res.text()}`);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      made += 1;
      chars += line.text.length;
      process.stdout.write(".");
    }
    // Record the test once every line has a file.
    if (t.lines.every((l) => existsSync(local(l.path)))) {
      manifest[t.slug] = t.lines.map((l) => ({
        id: l.id,
        speaker: l.speaker,
        voice: l.voice,
        path: l.path,
        ms: Math.round((statSync(local(l.path)).size * 8) / KBPS),
      }));
      // Saved after every test, so a stopped run keeps what it finished.
      saveManifest(manifest);
    }
  }
  saveManifest(manifest);
  console.log(`\nRendered ${made} lines (${chars.toLocaleString()} characters). Manifest updated.`);
}

async function upload(tests) {
  const env = readEnv(resolve(ROOT, value("--env") ?? "supabase/.env.test"));
  const url = env.SUPABASE_URL ?? env.API_URL;
  const service = env.SERVICE_ROLE_KEY;
  if (!url || !service) {
    console.error("The --env file needs SUPABASE_URL (or API_URL) and SERVICE_ROLE_KEY.");
    process.exit(1);
  }
  const manifest = loadManifest();
  let sent = 0;
  for (const t of tests) {
    const lines = manifest[t.slug];
    if (!lines) {
      console.log(`skip ${t.slug}: not fully rendered yet`);
      continue;
    }
    for (const l of lines) {
      const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${l.path}`, {
        method: "POST",
        // New secret keys (sb_secret_...) go only in the apikey header; legacy service_role
        // JWTs also go in Authorization.
        headers: {
          apikey: service,
          ...(service.startsWith("sb_secret_") ? {} : { Authorization: `Bearer ${service}` }),
          "Content-Type": "audio/mpeg",
          "x-upsert": "true",
        },
        body: readFileSync(local(l.path)),
      });
      if (!res.ok) throw new Error(`${l.path}: upload ${res.status} ${await res.text()}`);
      sent += 1;
    }
  }
  console.log(`Uploaded ${sent} files to ${url} (${BUCKET}).`);
}

/**
 * SQL that points each test at its audio lines (id, speaker, path, ms). Speaking examiner
 * lines also keep their voice, so speaking-followups can say new Part 3 questions in it.
 */
export function toSql(manifest) {
  const rows = Object.entries(manifest).map(([slug, lines]) => {
    const audio = JSON.stringify(
      lines.map(({ id, speaker, path, ms, voice }) => (speaker === "Examiner" ? { id, speaker, path, ms, voice } : { id, speaker, path, ms })),
    );
    return `update public.tests_bank set audio_json = '${audio.replace(/'/g, "''")}'::jsonb where slug = '${slug}';`;
  });
  return `-- Generated by supabase/content/build-audio.mjs --sql. Do not edit by hand.\n-- Upload the files (--upload) to the same stack before applying this.\n${rows.join("\n")}\n`;
}

function dryRun(tests) {
  const manifest = loadManifest();
  let total = 0;
  let todo = 0;
  for (const t of tests) {
    const chars = t.lines.reduce((n, l) => n + l.text.length, 0);
    const missing = t.lines.filter((l) => !existsSync(local(l.path)));
    const missingChars = missing.reduce((n, l) => n + l.text.length, 0);
    total += chars;
    todo += missingChars;
    const cast = Object.entries(t.cast).map(([s, v]) => `${s}: ${v}`).join(", ");
    const state = missing.length === 0 ? "rendered" : `${missing.length}/${t.lines.length} lines to render`;
    console.log(`${t.slug.padEnd(30)} ${String(chars).padStart(6)} chars  ${state}${manifest[t.slug] ? ", in manifest" : ""}\n    ${cast}`);
  }
  console.log(`\n${tests.length} tests, ${total.toLocaleString()} characters in all; ${todo.toLocaleString()} still to render.`);
  console.log("Nothing was sent. Compare the characters to Azure's neural TTS free tier and price, then run --render.");
}

checkExaminerLines();
const tests = plan(value("--only"));
if (flag("--voices")) await checkVoices(tests);
else if (flag("--render")) await render(tests);
else if (flag("--upload")) await upload(tests);
else if (value("--sql")) {
  const name = value("--sql");
  const out = join(ROOT, "supabase", "migrations", name);
  writeFileSync(out, toSql(loadManifest()));
  console.log(`Wrote ${out}`);
} else dryRun(tests);
