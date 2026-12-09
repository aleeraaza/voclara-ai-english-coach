// Cheap checks that an answer is real English before we pay a model to grade it. They catch
// keyboard mashing, Roman Urdu/Hindi, one word repeated, and essays that just copy the task.
// Thresholds are deliberately loose: a weak but genuine answer must always get through.

// Very common English function words. Real English prose is roughly 40-50% these; gibberish
// and other languages are close to 0%.
const FUNCTION_WORDS = new Set(
  (
    "a an the and or but so because if when while although though than then that this these those " +
    "i me my we our you your he him his she her it its they them their " +
    "is am are was were be been being have has had do does did will would can could should may might must " +
    "of in on at to for from with by about into over after before as not no there here what which who how why " +
    "very more most also just some any all many much one other such only too"
  ).split(" "),
);

export type AnswerIssue = "not_english" | "repetitive" | "copied_prompt";

export const ISSUE_MESSAGES: Record<AnswerIssue, { writing: string; speaking: string }> = {
  not_english: {
    writing: "This doesn't look like an English answer. Write your response in English sentences, then submit again.",
    speaking: "We couldn't hear an English answer. Answer the questions in English and try again.",
  },
  repetitive: {
    writing: "Your answer repeats the same few words. Write a full response to the task, then submit again.",
    speaking: "Your answer repeats the same few words. Answer the questions fully and try again.",
  },
  copied_prompt: {
    writing: "Most of this is copied from the task. Write the answer in your own words, then submit again.",
    speaking: "Most of this repeats the question. Answer it in your own words and try again.",
  },
};

/** Lower-case word tokens, keeping apostrophes (don't, it's). */
export function wordTokens(text: string): string[] {
  return text.toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? [];
}

function ngrams(words: string[], n: number): string[] {
  const out: string[] = [];
  for (let i = 0; i + n <= words.length; i++) out.push(words.slice(i, i + n).join(" "));
  return out;
}

/**
 * Returns why an answer can't be graded, or null if it looks like a genuine attempt.
 * `prompt` is the task text, used to spot answers that are mostly copied from it.
 */
export function answerIssue(text: string, prompt = ""): AnswerIssue | null {
  const words = wordTokens(text.replace(/\(pause\)/gi, " "));
  // Non-Latin scripts (Urdu, Hindi) leave almost no tokens compared with the raw text.
  const rawCount = text.trim() === "" ? 0 : text.trim().split(/\s+/).length;
  if (rawCount >= 10 && words.length < rawCount * 0.5) return "not_english";
  if (words.length < 10) return null; // too short to judge; length rules live elsewhere

  const functionShare = words.filter((w) => FUNCTION_WORDS.has(w)).length / words.length;
  if (functionShare < 0.15) return "not_english";

  if (words.length >= 30 && new Set(words).size / words.length < 0.25) return "repetitive";

  if (prompt) {
    const promptGrams = new Set(ngrams(wordTokens(prompt), 4));
    const grams = ngrams(words, 4);
    if (grams.length > 0 && grams.filter((g) => promptGrams.has(g)).length / grams.length > 0.6) return "copied_prompt";
  }
  return null;
}
