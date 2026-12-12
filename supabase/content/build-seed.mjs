// Builds supabase/migrations/<stamp>_seed_content.sql from the content files and checks it:
// every proof sentence must appear in its passage or transcript line, every answer key must
// be one of the options, and gap answers must respect the word limit.
//   node supabase/content/build-seed.mjs            -> writes the migration
//   node supabase/content/build-seed.mjs --check    -> only validates
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { listening, listeningDrills } from "./listening.mjs";
import { reading, readingDrills, vocabDrills } from "./reading.mjs";
import { speaking, speakingDrills, writing, writingDrills } from "./writing-speaking.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// --out <file> writes a NEW migration instead (content already applied to the hosted
// project must never change an applied file; the upsert by slug makes a later copy safe).
const outArg = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : null;
const OUT = join(here, "..", "migrations", outArg ?? "20261206000004_seed_content.sql");
const TFNG = ["TRUE", "FALSE", "NOT GIVEN"];
const errors = [];
const fail = (slug, msg) => errors.push(`${slug}: ${msg}`);

// Layout groups (apps/mobile/src/lib/questionGroups.ts): what each layout's questions are.
const GROUP_TYPE = { matching: "match", wordbox: "match", plan: "match", flowchart: "gap", diagram: "gap", table: "gap" };
const letters = (list) => list.map((text, j) => ({ key: String.fromCharCode(65 + j), text }));
const BLANK = /_{3,}/;
const blanks = (text) => text.split(BLANK).length - 1;

/** The groups as the app sees them, and for each blank layout the text around each blank. */
function buildGroups(set) {
  const out = [];
  const contexts = {};
  for (const g of set.groups ?? []) {
    if (!GROUP_TYPE[g.layout]) fail(set.slug, `group ${g.id}: unknown layout ${g.layout}`);
    const mine = set.questions.filter((q) => q.group === g.id);
    if (!mine.length) fail(set.slug, `group ${g.id} has no questions`);
    const group = { id: g.id, layout: g.layout, instructions: g.instructions, ...(g.title ? { title: g.title } : {}) };
    if (g.layout === "matching" || g.layout === "wordbox") {
      if (!g.options?.length) fail(set.slug, `group ${g.id} needs options`);
      group.options = letters(g.options ?? []);
    }
    if (g.layout === "wordbox" || g.layout === "flowchart") {
      // Each question's prompt is the sentence (or step) around its blank, for the review.
      const parts = g.layout === "wordbox" ? (g.text ?? "").split(/(?<=[.!?])\s+/) : g.steps ?? [];
      const found = parts.flatMap((part) => Array.from({ length: blanks(part) }, () => part));
      if (found.length !== mine.length) fail(set.slug, `group ${g.id}: ${found.length} blanks for ${mine.length} questions`);
      contexts[g.id] = found.map((part) => part.replace(BLANK, "______"));
      if (g.layout === "wordbox") group.text = g.text;
      else group.steps = g.steps;
    }
    if (g.layout === "table") {
      // Blanks are read row by row; each question's prompt names its row and column.
      if (!g.columns?.length || !g.rows?.length) fail(set.slug, `group ${g.id} needs columns and rows`);
      const found = [];
      for (const row of g.rows ?? []) {
        if (row.length !== g.columns.length) fail(set.slug, `group ${g.id}: a row has ${row.length} cells for ${g.columns.length} columns`);
        row.forEach((cell, c) => {
          const n = blanks(cell);
          if (n > 1) fail(set.slug, `group ${g.id}: one blank per cell`);
          if (n === 1) found.push(`${row[0].replace(BLANK, "______")} · ${g.columns[c]}: ${cell.replace(BLANK, "______")}`);
        });
      }
      if (found.length !== mine.length) fail(set.slug, `group ${g.id}: ${found.length} blanks for ${mine.length} questions`);
      contexts[g.id] = found;
      group.columns = g.columns;
      group.rows = g.rows;
    }
    if (g.layout === "plan" || g.layout === "diagram") {
      if (!g.plan?.markers?.length) fail(set.slug, `group ${g.id} needs a plan with markers`);
      group.plan = g.plan;
    }
    out.push(group);
  }
  return { groups: out, contexts };
}

function objective(set, module, purpose) {
  const lines = (set.script ?? []).map(([id, speaker, text]) => ({ id, speaker, text }));
  const questions = [];
  const answers = [];
  const explanations = [];
  const { groups, contexts } = buildGroups(set);
  const seen = {};
  set.questions.forEach((raw, i) => {
    const id = `q${i + 1}`;
    const g = raw.group ? set.groups?.find((x) => x.id === raw.group) : null;
    if (raw.group && !g) fail(set.slug, `${id} group ${raw.group} missing`);
    // A grouped question takes its type, options and (for blanks) its prompt from the group.
    const q = { ...raw };
    if (g) {
      q.type = GROUP_TYPE[g.layout];
      const n = (seen[g.id] = (seen[g.id] ?? -1) + 1);
      if (contexts[g.id]) q.prompt = contexts[g.id][n] ?? q.prompt;
      if (g.layout === "matching" || g.layout === "wordbox") q.options = g.options;
      if (g.layout === "diagram" && !g.plan?.markers?.some((m) => m.key === String(i + 1)))
        fail(set.slug, `${id}: diagram has no marker ${i + 1}`);
    }
    if (!q.prompt) fail(set.slug, `${id} has no prompt`);
    let options;
    if (g?.layout === "plan") options = (g.plan?.markers ?? []).map((m) => ({ key: m.key, text: "" }));
    else if (q.type === "tfng") options = TFNG.map((k) => ({ key: k, text: k }));
    else if (q.options) options = q.options.map((text, j) => ({ key: String.fromCharCode(65 + j), text }));
    if (options && !q.answer.every((a) => options.some((o) => o.key === a))) fail(set.slug, `${id} answer not an option`);
    if (q.type === "gap") {
      // Only the main answer must fit; the rest are accepted spellings ("7 pm", "rain water").
      if (q.answer[0].split(/\s+/).length > (q.limit ?? 3)) fail(set.slug, `${id} answer "${q.answer[0]}" over word limit`);
    }
    if (q.proof) {
      const haystack = module === "listening" ? lines.find((l) => l.id === q.segment)?.text : set.passage;
      if (module === "listening" && !haystack) fail(set.slug, `${id} segment ${q.segment} missing`);
      else if (!haystack?.includes(q.proof)) fail(set.slug, `${id} proof not found: "${q.proof}"`);
    }
    questions.push({
      id,
      number: i + 1,
      type: q.type,
      prompt: q.prompt,
      ...(options ? { options } : {}),
      ...(q.type === "gap" ? { word_limit: q.limit ?? 3 } : {}),
      skill_tag: q.tag,
      ...(raw.group ? { group: raw.group } : {}),
    });
    answers.push({ id, accepted: q.answer });
    explanations.push({
      id,
      explanation: q.explanation,
      explanation_ur: q.ur ?? null,
      proof: q.proof ?? null,
      segment: q.segment ?? null,
      trap: q.trap ?? null,
    });
  });
  const tags = set.tags ?? [...new Set(set.questions.map((q) => q.tag))];
  return {
    slug: set.slug,
    module,
    purpose,
    test_type: set.test_type ?? "both",
    difficulty: set.difficulty ?? "medium",
    title: set.title,
    passage_or_prompt: set.passage ?? null,
    questions_json: questions,
    answers_json: answers,
    explanations_json: explanations,
    transcript_json: lines,
    extra_json: groups.length ? { groups } : {},
    skill_tags: tags,
    is_free: !!set.free,
    time_limit_seconds: set.time ?? 5 * 60,
  };
}

const rows = [
  ...reading.map((s) => objective(s, "reading", s.purpose)),
  ...readingDrills.map((s) => objective(s, "reading", "drill")),
  ...vocabDrills.map((s) => objective(s, "reading", "drill")),
  ...listening.map((s) => objective(s, "listening", s.purpose)),
  ...listeningDrills.map((s) => objective(s, "listening", "drill")),
  ...writingDrills.map((s) => objective(s, "writing", "drill")),
  ...speakingDrills.map((s) => objective(s, "speaking", "drill")),
  ...writing.map((w) => ({
    slug: w.slug,
    module: "writing",
    purpose: w.purpose,
    test_type: w.test_type ?? "both",
    difficulty: "medium",
    title: w.title,
    passage_or_prompt: w.prompt,
    questions_json: [],
    answers_json: [],
    explanations_json: [],
    transcript_json: [],
    extra_json: { min_words: w.min_words, ...(w.chart ? { chart: w.chart } : {}) },
    skill_tags: w.tags,
    is_free: !!w.free,
    time_limit_seconds: w.time,
  })),
  ...speaking.map((s) => ({
    slug: s.slug,
    module: "speaking",
    purpose: s.purpose,
    test_type: "both",
    difficulty: "medium",
    title: s.title,
    passage_or_prompt: s.cue.topic,
    questions_json: [],
    answers_json: [],
    explanations_json: [],
    transcript_json: [],
    extra_json: { part1: s.part1, cue: s.cue, part3: s.part3, part2_seconds: s.part2_seconds ?? 120 },
    skill_tags: ["speaking"],
    is_free: !!s.free,
    time_limit_seconds: s.purpose === "diagnostic" ? 3 * 60 : 15 * 60,
  })),
];

const slugs = new Set();
for (const r of rows) {
  if (slugs.has(r.slug)) fail(r.slug, "duplicate slug");
  slugs.add(r.slug);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const lit = (v) => {
  const s = JSON.stringify(v);
  if (s.includes("$j$")) throw new Error("content contains $j$");
  return `$j$${s}$j$`;
};
// Plain text columns are dollar-quoted as-is (lit() JSON-encodes, which is only right for jsonb).
const text = (v) => {
  if (v == null) return "null";
  const str = String(v);
  if (str.includes("$t$")) throw new Error("content contains the $t$ quote marker");
  return "$t$" + str + "$t$";
};
const values = rows.map(
  (r, i) =>
    `(${text(r.slug)}, ${text(r.module)}, ${text(r.purpose)}, ${text(r.test_type)}, ${text(r.difficulty)}, ${text(r.title)}, ` +
    `${text(r.passage_or_prompt)}, ${lit(r.questions_json)}::jsonb, ${lit(r.answers_json)}::jsonb, ${lit(r.explanations_json)}::jsonb, ` +
    `${lit(r.transcript_json)}::jsonb, ${lit(r.extra_json)}::jsonb, array[${r.skill_tags.map(text).join(", ")}]::text[], ` +
    `${r.is_free}, ${r.time_limit_seconds}, ${i})`,
);

const sql = `-- Generated by supabase/content/build-seed.mjs. Do not edit by hand: change the content
-- files and add a new migration instead. All passages and scripts are original.
insert into public.tests_bank (slug, module, purpose, test_type, difficulty, title, passage_or_prompt,
    questions_json, answers_json, explanations_json, transcript_json, extra_json, skill_tags, is_free,
    time_limit_seconds, sort_order)
values
${values.join(",\n")}
on conflict (slug) do update set
    module = excluded.module, purpose = excluded.purpose, test_type = excluded.test_type,
    difficulty = excluded.difficulty, title = excluded.title, passage_or_prompt = excluded.passage_or_prompt,
    questions_json = excluded.questions_json, answers_json = excluded.answers_json,
    explanations_json = excluded.explanations_json, transcript_json = excluded.transcript_json,
    extra_json = excluded.extra_json, skill_tags = excluded.skill_tags, is_free = excluded.is_free,
    time_limit_seconds = excluded.time_limit_seconds, sort_order = excluded.sort_order;
`;

const counts = rows.reduce((acc, r) => ((acc[`${r.module}/${r.purpose}`] = (acc[`${r.module}/${r.purpose}`] ?? 0) + 1), acc), {});
console.log(`${rows.length} tests OK`, counts);
if (!process.argv.includes("--check")) {
  writeFileSync(OUT, sql);
  console.log("wrote", OUT);
}
