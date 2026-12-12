// Pure helpers for the model answer screen (kept apart from lib/modelAnswer.ts so tests need no Supabase).

export type Marked = { text: string; note?: number };

/**
 * Splits text so each quoted note is its own piece, tagged with the note's index (first
 * place it appears; a quote that overlaps an earlier one is left unmarked).
 */
export function markQuotes(text: string, notes: { quote: string }[]): Marked[] {
  const spans = notes
    .map((n, i) => ({ i, at: n.quote ? text.indexOf(n.quote) : -1, len: n.quote.length }))
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at);
  const out: Marked[] = [];
  let pos = 0;
  for (const s of spans) {
    if (s.at < pos) continue;
    if (s.at > pos) out.push({ text: text.slice(pos, s.at) });
    out.push({ text: text.slice(s.at, s.at + s.len), note: s.i });
    pos = s.at + s.len;
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}

/** An answer's paragraphs (blank lines between them). */
export function paragraphs(text: string): string[] {
  return text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}
