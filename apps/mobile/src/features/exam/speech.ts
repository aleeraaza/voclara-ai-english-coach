// Reads listening scripts and examiner questions aloud with the device voice until recorded
// audio exists; speakRecorded plays a recorded examiner line through the same bubble state.
import * as Speech from "expo-speech";

import type { AudioLine, TranscriptLine } from "@/lib/tests";

import { playLine } from "./recording";

/** Each speaker gets a slightly different pitch so conversations are easy to follow. */
export function pitchFor(speaker: string, speakers: string[]): number {
  const i = Math.max(0, speakers.indexOf(speaker));
  return [1.0, 0.8, 1.2, 0.9][i % 4];
}

export function speakersOf(lines: TranscriptLine[]): string[] {
  return [...new Set(lines.map((l) => l.speaker))];
}

/** Speaks one line; resolves when it ends or is stopped. */
export function speakLine(line: TranscriptLine, speakers: string[], rate = 0.95): Promise<void> {
  return new Promise((resolve) => {
    Speech.speak(line.text, {
      language: "en-GB",
      pitch: pitchFor(line.speaker, speakers),
      rate,
      onDone: () => resolve(),
      onStopped: () => resolve(),
      onError: () => resolve(),
    });
  });
}

/** Stops the device voice and any recorded line that is playing. */
export function stopSpeaking() {
  void Speech.stop();
  stopRecorded?.();
  stopRecorded = null;
}

/**
 * What the device voice is saying right now, so the mascot's bubble can show each word as
 * it is spoken. Android (and web) report the start of every word (onBoundary); where a
 * voice doesn't, the bubble falls back to a timer that starts when the voice starts.
 */
export type Spoken = {
  text: string;
  /** Words said so far (counting the one being said), from the voice's word events. */
  words: number;
  /** True once at least one word event arrived for this text. */
  tracked: boolean;
  /** When the voice started (ms), or null while it is still getting ready. */
  startedAt: number | null;
  done: boolean;
  /** For a recorded line: its length spread over its words, so the bubble keeps pace. */
  msPerWord?: number;
};

let spoken: Spoken = { text: "", words: 0, tracked: false, startedAt: null, done: true };
const listeners = new Set<() => void>();

function setSpoken(next: Spoken) {
  spoken = next;
  listeners.forEach((l) => l());
}

export function subscribeSpoken(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const getSpoken = () => spoken;

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

let stopRecorded: (() => void) | null = null;

/** Plays a recorded examiner line (signed link) and shows its words as it plays. */
export function speakRecorded(text: string, line: AudioLine, url: string): Promise<void> {
  stopSpeaking();
  const words = wordCount(text);
  setSpoken({ text, words: 0, tracked: false, startedAt: Date.now(), done: false, msPerWord: line.ms / Math.max(1, words) });
  const play = playLine(line, url);
  stopRecorded = play.stop;
  return play.done.then(() => {
    if (stopRecorded === play.stop) stopRecorded = null;
    if (spoken.text === text) setSpoken({ ...spoken, done: true, words });
  });
}

/** Reads a short prompt aloud (examiner questions in Speaking). */
export function speakText(text: string): Promise<void> {
  setSpoken({ text, words: 0, tracked: false, startedAt: null, done: false });
  // Only update the shared state while this text is still the one being spoken.
  const update = (patch: Partial<Spoken>) => {
    if (spoken.text === text) setSpoken({ ...spoken, ...patch });
  };
  return new Promise((resolve) => {
    const finish = () => {
      update({ done: true, words: wordCount(text) });
      resolve();
    };
    Speech.speak(text, {
      language: "en-GB",
      rate: 0.95,
      onStart: () => update({ startedAt: Date.now() }),
      // charIndex is where the word now being spoken starts.
      onBoundary: (e: { charIndex?: number }) => {
        if (typeof e?.charIndex !== "number") return;
        update({ tracked: true, words: wordCount(text.slice(0, e.charIndex)) + 1 });
      },
      onDone: finish,
      onStopped: finish,
      onError: finish,
    });
  });
}
