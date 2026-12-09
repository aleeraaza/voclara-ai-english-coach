// Grader calibration runner (PREMIUM_PLAN.md 2.4).
// Runs the real grader prompts on examiner-marked answers in ./samples and prints the mean
// absolute error per criterion and how often the grader lands within half a band.
//
//   Free dry run (fake grader, proves the pipeline):
//     npx deno run -A supabase/tests/calibration/run.ts
//   Real run (calls the model; costs money, so it needs --paid):
//     npx deno run -A --env-file=supabase/.env supabase/tests/calibration/run.ts --paid
//
// Never commit essays or transcripts that a student hasn't agreed to share.
import { countWords, snapToHalfBand } from "../../functions/_shared/band.ts";
import { type CalibrationPair, calibrationReport, formatReport } from "../../functions/_shared/calibration.ts";
import { getGrader } from "../../functions/_shared/grader.ts";
import { SPEAKING_SYSTEM_PROMPT, SPEAKING_PROMPT_VERSION, speakingUserMessage } from "../../functions/_shared/prompts/speaking.ts";
import { WRITING_PROMPT_VERSION, WRITING_SYSTEM_PROMPT, type WritingTaskType, writingUserMessage } from "../../functions/_shared/prompts/writing.ts";

const WRITING = ["task_response", "coherence_cohesion", "lexical_resource", "grammar_accuracy"] as const;
const SPEAKING = ["fluency_coherence", "lexical_resource", "grammar_accuracy", "pronunciation"] as const;

interface WritingSample {
  id: string;
  task_type: WritingTaskType;
  prompt: string;
  essay: string;
  examiner: Record<(typeof WRITING)[number], number>;
}
interface SpeakingSample {
  id: string;
  parts: { part: 1 | 2 | 3; questions: string[]; transcript: string; duration_seconds: number }[];
  /** From the listening step (Azure or Gemini), as the live function would have them. */
  metrics: Record<string, unknown>;
  examiner: Record<(typeof SPEAKING)[number], number>;
}

const paid = Deno.args.includes("--paid");
if (!paid) Deno.env.set("GRADER_PROVIDER", "fake");

async function load<T>(dir: string): Promise<T[]> {
  const out: T[] = [];
  const base = new URL(`./samples/${dir}/`, import.meta.url);
  for await (const f of Deno.readDir(base)) {
    // Files starting with _ are templates, never samples.
    if (!f.isFile || !f.name.endsWith(".json") || f.name.startsWith("_")) continue;
    out.push(JSON.parse(await Deno.readTextFile(new URL(f.name, base))));
  }
  return out;
}

const snap = (raw: Record<string, unknown> | undefined, keys: readonly string[]) =>
  Object.fromEntries(keys.map((k) => [k, snapToHalfBand(Number(raw?.[k]))]));

const grader = getGrader();

const writingPairs: CalibrationPair[] = [];
for (const s of await load<WritingSample>("writing")) {
  const raw = (await grader.gradeJson("writing", WRITING_SYSTEM_PROMPT, [
    { text: writingUserMessage({ taskType: s.task_type, promptText: s.prompt, essay: s.essay, wordCount: countWords(s.essay) }) },
  ])) as Record<string, any>;
  writingPairs.push({ id: s.id, examiner: s.examiner, grader: snap(raw?.criteria_scores, WRITING) });
}

const speakingPairs: CalibrationPair[] = [];
for (const s of await load<SpeakingSample>("speaking")) {
  const raw = (await grader.gradeJson("speaking", SPEAKING_SYSTEM_PROMPT, [
    { text: speakingUserMessage({ parts: s.parts, metrics: s.metrics }) },
  ])) as Record<string, any>;
  speakingPairs.push({ id: s.id, examiner: s.examiner, grader: snap(raw?.criteria_scores, SPEAKING) });
}

console.log(paid ? "Real grader run" : "DRY RUN with the fake grader: these numbers mean nothing. Add --paid for a real run.");
console.log(`Prompts: ${WRITING_PROMPT_VERSION}, ${SPEAKING_PROMPT_VERSION}\n`);
console.log(formatReport("Writing", calibrationReport(WRITING, writingPairs)));
console.log("");
console.log(formatReport("Speaking", calibrationReport(SPEAKING, speakingPairs)));
