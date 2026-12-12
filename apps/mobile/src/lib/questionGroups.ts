// Question layouts that share something drawn once (PREMIUM_PLAN.md 4.2): a list of
// options, a summary with a word box, a flow-chart, a map or plan, a labelled diagram, a
// table to complete.
// Each question in a group is still an ordinary question (a letter to pick or words to
// type) marked on the server like any other; the group only changes how it is shown.
import type { Question, QuestionOption } from "./tests";

export type GroupLayout = "matching" | "wordbox" | "flowchart" | "plan" | "diagram" | "table";

/** A block of a map, plan or diagram, in drawing units. */
export interface PlanShape {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  kind?: "room" | "path" | "green" | "water";
}

/** A labelled point: a letter to choose (plan) or a question number (diagram). */
export interface PlanMarker {
  key: string;
  x: number;
  y: number;
}

export interface Plan {
  width: number;
  height: number;
  shapes: PlanShape[];
  markers: PlanMarker[];
  /** Show a north arrow (maps). */
  north?: boolean;
  /** "You are here", or the entrance, drawn as a dot with this label. */
  start?: { x: number; y: number; label: string };
}

export interface QuestionGroup {
  id: string;
  layout: GroupLayout;
  instructions: string;
  title?: string;
  /** matching and wordbox: the shared list, keyed A, B, C ... */
  options?: QuestionOption[];
  /** wordbox: the summary, with ___ for each blank in question order. */
  text?: string;
  /** flowchart: one box per step, with ___ for each blank in question order. */
  steps?: string[];
  /** plan and diagram: the drawing. */
  plan?: Plan;
  /** table: the column headings. */
  columns?: string[];
  /** table: one array of cells per row; a cell may hold one ___ blank, read row by row. */
  rows?: string[][];
}

export type Block = { kind: "one"; q: Question } | { kind: "group"; group: QuestionGroup; qs: Question[] };

/**
 * Questions in the order they are shown: a group appears where its first question is, with
 * all its questions. A question whose group is unknown is shown on its own.
 */
export function blocksOf(questions: Question[], groups: QuestionGroup[] = []): Block[] {
  const byId = new Map(groups.map((g) => [g.id, g]));
  const blocks: Block[] = [];
  const placed = new Set<string>();
  for (const q of questions) {
    const group = q.group ? byId.get(q.group) : undefined;
    if (!group) {
      blocks.push({ kind: "one", q });
      continue;
    }
    if (placed.has(group.id)) continue;
    placed.add(group.id);
    blocks.push({ kind: "group", group, qs: questions.filter((x) => x.group === group.id) });
  }
  return blocks;
}

export const BLANK = /_{3,}/;

/** Splits text at each blank (___): n blanks give n + 1 pieces. */
export function splitBlanks(text: string): string[] {
  return text.split(BLANK);
}

/** How many blanks (___) the text holds. */
export function countBlanks(text: string): number {
  return splitBlanks(text).length - 1;
}

/** Reads the groups from a test's extra_json (absent for most tests). */
export function groupsOf(extra: unknown): QuestionGroup[] {
  const groups = (extra as { groups?: unknown } | null | undefined)?.groups;
  return Array.isArray(groups) ? (groups as QuestionGroup[]) : [];
}

/** A table cell: the text around its blank (one piece when there is none) and the question. */
export interface TableCell {
  pieces: string[];
  q?: Question;
}

/** The table's cells with each blank's question, numbered row by row, left to right. */
export function tableCells(rows: string[][], qs: Question[]): TableCell[][] {
  let next = 0;
  return rows.map((row) =>
    row.map((cell) => {
      const pieces = splitBlanks(cell);
      return pieces.length > 1 ? { pieces, q: qs[next++] } : { pieces };
    }),
  );
}
