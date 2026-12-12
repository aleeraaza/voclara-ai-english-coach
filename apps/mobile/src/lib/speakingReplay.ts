// Speaking replay (PREMIUM_PLAN.md 5.2): the student's own recording beside its transcript.
// There is one file per part and no word timings, so a sentence's place in the recording
// is estimated from its place in the transcript (characters spoken at an even pace).

/** Recordings are deleted after this many days (CLAUDE.md; cleanup-audio). */
export const AUDIO_KEEP_DAYS = 30;

export interface Sentence {
  text: string;
  /** Where it starts and ends in the transcript, as a share of its length (0..1). */
  from: number;
  to: number;
}

/** Splits a transcript into sentences, keeping each one's share of the whole. */
export function sentencesOf(transcript: string): Sentence[] {
  const text = transcript.trim();
  if (!text) return [];
  const pieces = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const total = text.length;
  let at = 0;
  return pieces
    .map((p) => {
      const from = at / total;
      at += p.length;
      return { text: p.trim(), from, to: Math.min(1, at / total) };
    })
    .filter((s) => s.text);
}

/** The sentence being said at this point of the recording (estimated). */
export function sentenceAt(sentences: Sentence[], position: number, duration: number): number {
  if (!sentences.length || duration <= 0) return -1;
  const share = Math.min(1, Math.max(0, position / duration));
  const i = sentences.findIndex((s) => share >= s.from && share < s.to);
  return i === -1 ? sentences.length - 1 : i;
}

/** Where to start playing for a sentence (seconds), a little early so its start isn't cut. */
export function seekFor(sentence: Sentence, duration: number): number {
  return Math.max(0, sentence.from * duration - 0.4);
}

/** The recording paths in part order, from the attempt's comma-separated list. */
export function recordingPaths(stored: string | null | undefined): string[] {
  return (stored ?? "").split(",").map((p) => p.trim()).filter(Boolean);
}

/** The day the recordings will be deleted. */
export function audioDeletedOn(createdAt: string): Date {
  const d = new Date(createdAt);
  d.setDate(d.getDate() + AUDIO_KEEP_DAYS);
  return d;
}

/** Splits text so the given phrases can be marked; marked pieces carry the phrase index. */
export function markPhrases(text: string, phrases: string[]): { text: string; mark: number | null }[] {
  const out: { text: string; mark: number | null }[] = [];
  let rest = text;
  while (rest) {
    let best: { at: number; i: number; len: number } | null = null;
    phrases.forEach((p, i) => {
      if (!p) return;
      const at = rest.toLowerCase().indexOf(p.toLowerCase());
      if (at !== -1 && (!best || at < best.at)) best = { at, i, len: p.length };
    });
    if (!best) {
      out.push({ text: rest, mark: null });
      break;
    }
    const { at, i, len } = best as { at: number; i: number; len: number };
    if (at > 0) out.push({ text: rest.slice(0, at), mark: null });
    out.push({ text: rest.slice(at, at + len), mark: i });
    rest = rest.slice(at + len);
  }
  return out;
}

/** 75 -> "1:15" */
export function clockOf(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
