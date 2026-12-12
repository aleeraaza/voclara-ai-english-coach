// Human names for weakness tags (PRD 5.3), shared by Home, Progress and the reviews.
import type { Module } from "./practice";

const LABELS: Record<string, string> = {
  reading_tfng: "True / False / Not Given",
  reading_matching_headings: "Matching headings",
  reading_mcq: "Multiple choice (Reading)",
  reading_sentence_completion: "Sentence completion",
  reading_scanning_detail: "Scanning for detail",
  reading_matching_features: "Matching information and people",
  reading_summary_completion: "Summary and word-box completion",
  reading_diagram_flowchart: "Flow-charts and diagrams",
  listening_form_completion: "Form completion",
  listening_mcq: "Multiple choice (Listening)",
  listening_distractors: "Listening distractors",
  listening_numbers_spelling: "Numbers and spelling",
  listening_map_plan: "Maps and plans",
  vocab: "Vocabulary",
  vocab_collocations: "Collocations",
  writing_task_response: "Answering the task",
  writing_overview_missing: "Task 1 overview",
  writing_paragraphing: "Paragraphing",
  writing_cohesion: "Linking ideas",
  writing_vocabulary_precision: "Precise vocabulary",
  writing_spelling: "Spelling",
  writing_subject_verb_agreement: "Subject-verb agreement",
  writing_tense_errors: "Tense control",
  writing_articles_prepositions: "Articles and prepositions",
  writing_complex_sentences: "Complex sentences",
  speaking_fluency_hesitation: "Hesitation",
  speaking_filler_words: "Filler words",
  speaking_pronunciation: "Pronunciation",
  speaking_vocabulary_repetition: "Repeating words",
  speaking_grammar_tenses: "Spoken tenses",
  speaking_answer_development: "Developing answers",
};

/** "reading_tfng" -> "True / False / Not Given"; unknown tags get a readable fallback. */
export function tagLabel(tag: string | null | undefined): string {
  if (!tag) return "General practice";
  if (LABELS[tag]) return LABELS[tag];
  const words = tag.split("_").slice(1).join(" ") || tag;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function tagModule(tag: string): Module | "vocab" {
  const head = tag.split("_")[0];
  if (head === "reading" || head === "listening" || head === "writing" || head === "speaking") return head;
  return "vocab";
}

export const MODULE_LABEL: Record<Module, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
};
