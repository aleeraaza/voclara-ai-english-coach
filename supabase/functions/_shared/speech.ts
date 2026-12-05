// Speech metrics computed in code from the transcript, so they are the same every time.
import { countWords } from "./band.ts";

const FILLERS = ["um", "uh", "er", "erm", "hmm", "like", "you know", "actually", "basically", "i mean"];

/** Filler words in a transcript ("like" only counts when it is followed by a comma or pause). */
export function findFillers(transcript: string): string[] {
  const text = ` ${transcript.toLowerCase().replace(/[.!?;]/g, " ")} `;
  const found: string[] = [];
  for (const f of FILLERS) {
    const pattern =
      f === "like" ? /(?:^|[\s,])like(?=,|\s+\(pause\))/g : new RegExp(`(?:^|[\\s,])${f.replace(" ", "\\s+")}(?=[\\s,])`, "g");
    const matches = text.match(pattern);
    if (matches) for (let i = 0; i < matches.length; i++) found.push(f);
  }
  return found;
}

/** Number of "(pause)" markers (silences over ~2 seconds). */
export function countPauses(transcript: string): number {
  return (transcript.match(/\(pause\)/gi) ?? []).length;
}

/** Spoken words per minute, ignoring pause markers. */
export function wordsPerMinute(transcript: string, seconds: number): number {
  if (seconds <= 0) return 0;
  const words = countWords(transcript.replace(/\(pause\)/gi, " "));
  return Math.round((words / seconds) * 60);
}

/** Plain-language pace label for the report strip. */
export function paceLabel(wpm: number): string {
  if (wpm === 0) return "No speech";
  if (wpm < 90) return "Slow";
  if (wpm <= 160) return "Good pace";
  return "Fast";
}
