// Recorded Listening audio (PREMIUM_PLAN.md 4.1). Each script line is an MP3 in the private
// "listening-audio" bucket; the server decides who may hear it (can_hear_test), so the app
// asks Storage for short-lived links and plays the lines in order. Tests without recorded
// audio still use the device voice (speech.ts).
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from "expo-audio";

import { supabase } from "@/lib/supabase";
import type { AudioLine } from "@/lib/tests";

const BUCKET = "listening-audio";
/** A short breath between lines, as in a real recording. */
const GAP_MS = 300;

/** Signed links for every line, by line id. Throws when any line can't be signed. */
export async function signLines(lines: AudioLine[]): Promise<Record<string, string>> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(
    lines.map((l) => l.path),
    60 * 60,
  );
  if (error || !data) throw error ?? new Error("no links");
  const byPath = Object.fromEntries(data.map((d) => [d.path, d.signedUrl]));
  const out: Record<string, string> = {};
  for (const l of lines) {
    const url = byPath[l.path];
    if (!url) throw new Error(`no link for ${l.id}`);
    out[l.id] = url;
  }
  return out;
}

/** Plays one loaded player to the end. Resolves early if it never reports finishing. */
function playToEnd(player: AudioPlayer, ms: number, stopped: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(guard);
      clearInterval(poll);
      sub.remove();
      resolve();
    };
    const sub = player.addListener("playbackStatusUpdate", (s) => {
      if (s.didJustFinish) finish();
    });
    // A file that fails to load must not stall the test.
    const guard = setTimeout(finish, ms * 1.5 + 8000);
    const poll = setInterval(() => {
      if (stopped()) {
        player.pause();
        finish();
      }
    }, 200);
    player.play();
  });
}

/**
 * Plays the lines once, in order, loading the next line while the current one plays.
 * onLine(i) fires as each line starts. Call the returned stop() to end early.
 */
export function playRecording(lines: AudioLine[], urls: Record<string, string>, onLine: (i: number) => void) {
  let stopped = false;
  const isStopped = () => stopped;
  const done = (async () => {
    await setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    let next: AudioPlayer | null = lines.length ? createAudioPlayer(urls[lines[0].id]) : null;
    for (let i = 0; i < lines.length && !stopped; i++) {
      const current = next!;
      next = i + 1 < lines.length ? createAudioPlayer(urls[lines[i + 1].id]) : null;
      onLine(i);
      await playToEnd(current, lines[i].ms, isStopped);
      current.remove();
      if (!stopped && next) await new Promise((r) => setTimeout(r, GAP_MS));
    }
    next?.remove();
  })();
  return {
    done,
    stop: () => {
      stopped = true;
    },
  };
}

/** Plays a single line (the review's replay button). */
export function playLine(line: AudioLine, url: string) {
  let stopped = false;
  const player = createAudioPlayer(url);
  const done = playToEnd(player, line.ms, () => stopped).then(() => player.remove());
  return {
    done,
    stop: () => {
      stopped = true;
    },
  };
}
