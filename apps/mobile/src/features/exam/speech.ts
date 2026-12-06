// Reads listening scripts aloud with the device voice until recorded audio exists.
import * as Speech from "expo-speech";

import type { TranscriptLine } from "@/lib/tests";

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

export function stopSpeaking() {
  void Speech.stop();
}

/** Reads a short prompt aloud (examiner questions in Speaking). */
export function speakText(text: string): Promise<void> {
  return new Promise((resolve) => {
    Speech.speak(text, { language: "en-GB", rate: 0.95, onDone: () => resolve(), onStopped: () => resolve(), onError: () => resolve() });
  });
}
