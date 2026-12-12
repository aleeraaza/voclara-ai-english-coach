// Writing rewrite loop (PREMIUM_PLAN.md 5.1): what changed between two versions of an essay
// and how each criterion moved. Pure, so it is easy to test.

/** Rewrites allowed per essay; the server enforces it (supabase/functions/_shared/rewrite.ts). */
export const MAX_REWRITES = 5;

export type DiffPart = { kind: "same" | "added" | "removed"; text: string };

/** Words and the spaces between them, so joining the pieces gives the text back. */
function tokens(text: string): string[] {
  return text.match(/\s+|[^\s]+/g) ?? [];
}

/**
 * Word-level diff (longest common subsequence). Runs of the same kind are merged, so the
 * result reads as phrases. Essays are short (a few hundred words), so O(n·m) is fine.
 */
export function wordDiff(before: string, after: string): DiffPart[] {
  const a = tokens(before);
  const b = tokens(after);
  const n = a.length;
  const m = b.length;
  // lcs[i][j] = common length of a[i..] and b[j..]
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out: DiffPart[] = [];
  const push = (kind: DiffPart["kind"], text: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += text;
    else out.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push("same", a[i]);
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) push("removed", a[i++]);
    else push("added", b[j++]);
  }
  while (i < n) push("removed", a[i++]);
  while (j < m) push("added", b[j++]);
  return out;
}

/** How many words were added and removed (spaces don't count). */
export function diffStats(parts: DiffPart[]): { added: number; removed: number } {
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
  return {
    added: parts.filter((p) => p.kind === "added").reduce((n, p) => n + words(p.text), 0),
    removed: parts.filter((p) => p.kind === "removed").reduce((n, p) => n + words(p.text), 0),
  };
}

export interface CriterionChange {
  key: string;
  before: number;
  after: number;
  delta: number;
}

/** Each criterion before and after, in the given order (missing scores count as 0). */
export function criteriaChanges(keys: string[], before: Record<string, unknown>, after: Record<string, unknown>): CriterionChange[] {
  return keys.map((key) => {
    const b = Number(before[key] ?? 0);
    const a = Number(after[key] ?? 0);
    return { key, before: b, after: a, delta: Math.round((a - b) * 2) / 2 };
  });
}
