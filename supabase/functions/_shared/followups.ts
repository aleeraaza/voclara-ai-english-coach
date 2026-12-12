// Dynamic Speaking Part 3 (PREMIUM_PLAN.md 5.3): checks on the examiner's follow-up questions.

/** How many follow-up sets a student may ask for per day (each one is a paid model call). */
export const FOLLOWUPS_PER_DAY = 12;
/** Questions asked in Part 3. */
export const FOLLOWUP_COUNT = 4;
/** A follow-up set can be graded for this long after it was written. */
export const FOLLOWUPS_VALID_HOURS = 3;

/**
 * Keeps the model's usable questions: strings of a sensible length ending in "?", no
 * duplicates, at most 4. Falls back to the standard questions when fewer than 3 survive.
 */
export function cleanFollowups(raw: unknown, standard: string[]): { questions: string[]; dynamic: boolean } {
  const list = Array.isArray((raw as { questions?: unknown })?.questions) ? (raw as { questions: unknown[] }).questions : [];
  const seen = new Set<string>();
  const questions: string[] = [];
  for (const q of list) {
    if (typeof q !== "string") continue;
    const text = q.replace(/\s+/g, " ").trim();
    const key = text.toLowerCase();
    if (text.length < 12 || text.length > 200 || !text.endsWith("?") || seen.has(key)) continue;
    if (/https?:|<|>|\{|\}/.test(text)) continue;
    seen.add(key);
    questions.push(text);
    if (questions.length === FOLLOWUP_COUNT) break;
  }
  return questions.length >= 3 ? { questions, dynamic: true } : { questions: standard.slice(0, FOLLOWUP_COUNT), dynamic: false };
}

/** Length of a 48 kbit/s MP3 in milliseconds, from its size (Azure's audio-24khz-48kbitrate-mono-mp3). */
export function mp3Ms(bytes: number): number {
  return Math.round((bytes * 8) / 48);
}

/** SSML for one examiner line in the given Azure voice. */
export function examinerSsml(voice: string, text: string): string {
  const lang = voice.split("-").slice(0, 2).join("-");
  const safe = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}"><voice name="${voice}">${safe}</voice></speak>`;
}
