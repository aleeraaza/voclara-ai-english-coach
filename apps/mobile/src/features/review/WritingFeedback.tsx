// Stitch Screen 6 / redesign r-23: writing report. The band in a ring beside the 4
// criteria, the next step, the top fixes, then each criterion's note. Below, the essay
// with faulty phrases underlined (tap for the fix) or the Band 8 version. The sticky
// button opens a drill for the top weakness.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Button, IconChip, LinkButton, ListCard } from "@/components/ui";
import { splitSegments } from "@/lib/exam";
import { tagLabel } from "@/lib/tags";
import type { AttemptReview } from "@/lib/tests";
import { cn } from "@/lib/utils";

import { BandHero, CriteriaGrid, CriterionRow, ReportShell } from "./parts";

interface LineError {
  original_segment: string;
  corrected_segment: string;
  error_category: string;
  explanation: string;
}

const CRITERIA: [string, string][] = [
  ["task_response", "Task Response"],
  ["coherence_cohesion", "Coherence & Cohesion"],
  ["lexical_resource", "Lexical Resource"],
  ["grammar_accuracy", "Grammar & Accuracy"],
];

/** Short names for the grid beside the band ring. */
const SHORT: Record<string, string> = {
  task_response: "Task response",
  coherence_cohesion: "Coherence",
  lexical_resource: "Vocabulary",
  grammar_accuracy: "Grammar",
};

export function WritingFeedback({ review }: { review: AttemptReview }) {
  const fb = review.feedback as {
    criteria_feedback?: Record<string, string>;
    line_by_line_errors?: LineError[];
    top_weakness_tag?: string;
    actionable_next_step?: string;
    band_8_rewrite?: string;
    word_count?: number;
    task_type?: string;
  };
  const [tab, setTab] = useState<"essay" | "rewrite">("essay");
  const [open, setOpen] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const errors = fb.line_by_line_errors ?? [];
  const essay = review.user_input_text ?? "";
  const pieces = splitSegments(essay, errors.map((e) => e.original_segment));
  const tag = fb.top_weakness_tag;
  const isTask1 = fb.task_type?.startsWith("task1");

  const criteria = CRITERIA.map(([key, name]) => ({
    key,
    name: key === "task_response" && isTask1 ? "Task Achievement" : name,
    score: Number(review.criteria[key] ?? 0),
  }));
  const shownFixes = showAll ? errors : errors.slice(0, 3);

  return (
    <ReportShell
      title={review.test_title ?? "Writing report"}
      footer={
        tag ? <Button label={`Fix ${tagLabel(tag)} · 5-minute drill`} onPress={() => router.push({ pathname: "/drills", params: { tag } })} /> : undefined
      }
    >
      <BandHero band={review.band} label="Overall writing band" sub={`${fb.word_count ?? 0} words`}>
        <CriteriaGrid items={criteria.map((c) => ({ name: SHORT[c.key] ?? c.name, score: c.score }))} />
      </BandHero>

      {fb.actionable_next_step ? (
        <View className="flex-row items-start gap-3 rounded-card bg-lime/15 p-3.5">
          <IconChip icon="arrow-forward-circle-outline" tone="lime" size={32} />
          <View className="flex-1">
            <Text className="font-semibold text-sm text-ink">Your next step</Text>
            <Text className="font-regular text-sm text-ink">{fb.actionable_next_step}</Text>
          </View>
        </View>
      ) : null}

      {errors.length ? (
        <View className="gap-2.5">
          <Text className="font-semibold text-[17px] text-ink">Top fixes</Text>
          <ListCard>
            {shownFixes.map((e, i) => (
              <View key={i} className={cn("flex-row items-start gap-3 px-3.5 py-3", i < shownFixes.length - 1 && "border-b border-line")}>
                <IconChip icon="create-outline" tone="orange" size={32} />
                <View className="flex-1 gap-0.5">
                  <Text className="font-semibold text-[15px] text-ink">{e.error_category}</Text>
                  <Text className="font-regular text-sm text-muted">
                    <Text className="line-through">{e.original_segment}</Text> → <Text className="font-semibold text-ink">{e.corrected_segment}</Text>
                  </Text>
                  <Text className="font-regular text-[13px] text-muted">{e.explanation}</Text>
                </View>
              </View>
            ))}
          </ListCard>
          {errors.length > 3 ? (
            <LinkButton label={showAll ? "Show fewer" : `Show all ${errors.length} fixes`} tone="muted" onPress={() => setShowAll((v) => !v)} />
          ) : null}
        </View>
      ) : null}

      <View className="gap-2.5">
        <Text className="font-semibold text-[17px] text-ink">Criteria</Text>
        <View className="gap-4">
          {criteria.map((c) => (
            <CriterionRow key={c.key} name={c.name} score={c.score} note={fb.criteria_feedback?.[c.key]} />
          ))}
        </View>
      </View>

      <View className="flex-row rounded-xl bg-field p-[3px]" accessibilityRole="tablist">
        {(
          [
            ["essay", "My essay"],
            ["rewrite", "Band 8 version"],
          ] as const
        ).map(([v, l]) => (
          <Pressable
            key={v}
            onPress={() => setTab(v)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === v }}
            className={cn("h-9 flex-1 items-center justify-center rounded-[10px]", tab === v && "bg-surface")}
          >
            <Text className={cn("text-[13px]", tab === v ? "font-semibold text-ink" : "font-medium text-muted")}>{l}</Text>
          </Pressable>
        ))}
      </View>

      {tab === "essay" ? (
        <View className="gap-3">
          <Text className="font-regular text-xs text-muted">
            {errors.length ? "Tap an underlined phrase to see the fix." : "No line-by-line corrections for this essay."}
          </Text>
          <Text selectable className="font-regular text-[15.5px] leading-[26px] text-ink">
            {pieces.map((p, i) =>
              p.index === null ? (
                <Text key={i}>{p.text}</Text>
              ) : (
                <Text
                  key={i}
                  onPress={() => setOpen(open === p.index ? null : p.index)}
                  className={cn("text-danger underline", open === p.index && "bg-danger/10")}
                >
                  {p.text}
                </Text>
              ),
            )}
          </Text>
          {open !== null && errors[open] ? (
            <View className="gap-1.5 rounded-card border border-line p-3.5">
              <Text className="font-semibold text-sm text-ink">{errors[open].error_category}</Text>
              <Text className="font-regular text-sm text-muted line-through">{errors[open].original_segment}</Text>
              <Text className="font-semibold text-[15px] text-ink">{errors[open].corrected_segment}</Text>
              <Text className="font-regular text-sm text-muted">{errors[open].explanation}</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <Text selectable className="font-regular text-[15.5px] leading-[26px] text-ink">
          {fb.band_8_rewrite || "No rewrite available."}
        </Text>
      )}
    </ReportShell>
  );
}
