// Small pure helpers for the exam screens (tested in exam.test.ts).
import { useEffect, useRef, useState } from "react";

/** 754 -> "12:34"; 3725 -> "1:02:05" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function countWords(text: string): number {
  const t = text.trim();
  return t === "" ? 0 : t.split(/\s+/).length;
}

/** Gap answers: the IELTS "NO MORE THAN N WORDS" rule. Numbers count as one word. */
export function overWordLimit(answer: string, limit: number | undefined): boolean {
  if (!limit) return false;
  return countWords(answer) > limit;
}

/** Number of questions with a non-empty answer. */
export function answeredCount(answers: Record<string, string>): number {
  return Object.values(answers).filter((a) => a.trim() !== "").length;
}

/**
 * Splits a passage into plain and highlighted pieces, so a review can mark the proof
 * sentence. Returns [{text, mark}] in order; mark is true for the proof.
 */
export function splitHighlight(passage: string, proof: string | null | undefined): { text: string; mark: boolean }[] {
  if (!proof) return [{ text: passage, mark: false }];
  const at = passage.indexOf(proof);
  if (at < 0) return [{ text: passage, mark: false }];
  return [
    { text: passage.slice(0, at), mark: false },
    { text: proof, mark: true },
    { text: passage.slice(at + proof.length), mark: false },
  ].filter((p) => p.text !== "");
}

/**
 * Splits an essay so faulty segments can be underlined. Segments are matched once each,
 * in order of first appearance; overlapping ones are skipped.
 */
export function splitSegments(text: string, segments: string[]): { text: string; index: number | null }[] {
  const hits = segments
    .map((s, index) => ({ index, at: s ? text.indexOf(s) : -1, len: s.length }))
    .filter((h) => h.at >= 0)
    .sort((a, b) => a.at - b.at);
  const out: { text: string; index: number | null }[] = [];
  let pos = 0;
  for (const h of hits) {
    if (h.at < pos) continue;
    if (h.at > pos) out.push({ text: text.slice(pos, h.at), index: null });
    out.push({ text: text.slice(h.at, h.at + h.len), index: h.index });
    pos = h.at + h.len;
  }
  if (pos < text.length) out.push({ text: text.slice(pos), index: null });
  return out;
}

/** Band readiness: how close the latest bands are to the target, 0-1. */
export function readiness(bands: number[], target: number): number {
  if (bands.length === 0 || target <= 0) return 0;
  const avg = bands.reduce((s, b) => s + b, 0) / bands.length;
  return Math.max(0, Math.min(1, avg / target));
}

/** Seconds left on a countdown; calls onExpire once when it reaches zero. */
export function useCountdown(totalSeconds: number, running: boolean, onExpire?: () => void) {
  const [left, setLeft] = useState(totalSeconds);
  const expired = useRef(false);
  const cb = useRef(onExpire);
  useEffect(() => {
    cb.current = onExpire;
  }, [onExpire]);
  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const startLeft = left;
    const t = setInterval(() => {
      const next = Math.max(0, startLeft - Math.floor((Date.now() - started) / 1000));
      setLeft(next);
      if (next === 0 && !expired.current) {
        expired.current = true;
        clearInterval(t);
        cb.current?.();
      }
    }, 250);
    return () => clearInterval(t);
    // Restart only when running toggles; `left` is read once as the starting point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  return { left, reset: (s: number) => setLeft(s) };
}

/** Seconds since the screen opened (time_spent_seconds on attempts). */
export function useElapsed() {
  const [started] = useState(() => Date.now());
  return () => Math.round((Date.now() - started) / 1000);
}

/** Same rule as supabase/functions/_shared/band.ts (PRD 10.3), for showing the band check result. */
export function officialBand(scores: number[]): number {
  if (scores.length === 0) return 0;
  const avg = scores.reduce((s, b) => s + b, 0) / scores.length;
  const whole = Math.floor(avg);
  const d = avg - whole;
  return d < 0.25 ? whole : d < 0.75 ? whole + 0.5 : whole + 1;
}
