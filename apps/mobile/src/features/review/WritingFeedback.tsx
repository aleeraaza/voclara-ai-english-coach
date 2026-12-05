// Stitch Screen 6: 4-criteria writing report. The essay is shown with faulty phrases
// underlined; tapping one opens the original, the fix and the reason. A tab shows the
// Band 8 rewrite, and the sticky button opens a drill for the top weakness.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Button, Card, SectionLabel, Tag } from "@/components/ui";
import { splitSegments } from "@/lib/exam";
import { tagLabel } from "@/lib/tags";
import type { AttemptReview } from "@/lib/tests";
import { cn } from "@/lib/utils";

import { BandHero, CriterionRow, ReportShell } from "./parts";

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
  const errors = fb.line_by_line_errors ?? [];
  const essay = review.user_input_text ?? "";
  const pieces = splitSegments(essay, errors.map((e) => e.original_segment));
  const tag = fb.top_weakness_tag;
  const isTask1 = fb.task_type?.startsWith("task1");

  return (
    <ReportShell
      title={review.test_title ?? "Writing report"}
      footer={
        tag ? (
          <Button variant="lime" label={`Fix ${tagLabel(tag)} (5-Min Drill)`} onPress={() => router.push({ pathname: "/drills", params: { tag } })} />
        ) : undefined
      }
    >
      <BandHero band={review.band} label="Overall writing band" mood="think" sub={`${fb.word_count ?? 0} words`} />

      <Card className="gap-4">
        <SectionLabel label="4-criteria breakdown" />
        {CRITERIA.map(([key, name]) => (
          <CriterionRow
            key={key}
            name={key === "task_response" && isTask1 ? "Task Achievement" : name}
            score={Number(review.criteria[key] ?? 0)}
            note={fb.criteria_feedback?.[key]}
          />
        ))}
      </Card>

      {fb.actionable_next_step ? (
        <View className="gap-1 rounded-card border-2 border-lime bg-lime/15 p-4">
          <Text className="font-bold text-xs uppercase tracking-wider text-lime-text">Your next step</Text>
          <Text className="font-medium text-base text-ink">{fb.actionable_next_step}</Text>
        </View>
      ) : null}

      <View className="flex-row rounded-full bg-charcoal p-1">
        {(
          [
            ["essay", "My Essay (Annotated)"],
            ["rewrite", "Band 8 Rewrite"],
          ] as const
        ).map(([v, l]) => (
          <Pressable
            key={v}
            onPress={() => setTab(v)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === v }}
            className={cn("h-10 flex-1 items-center justify-center rounded-full", tab === v && "bg-lime")}
          >
            <Text className={cn("font-bold text-sm", tab === v ? "text-charcoal" : "text-white")}>{l}</Text>
          </Pressable>
        ))}
      </View>

      {tab === "essay" ? (
        <Card className="gap-3">
          {errors.length ? (
            <Text className="font-medium text-xs text-muted">Tap an underlined phrase to see the fix.</Text>
          ) : (
            <Text className="font-medium text-xs text-muted">No line-by-line corrections for this essay.</Text>
          )}
          <Text selectable className="font-regular text-base leading-7 text-ink">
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
            <View className="gap-2 rounded-field border-2 border-line bg-surface p-4">
              <Tag tone="orange" label={errors[open].error_category} />
              <Text className="font-regular text-sm text-danger line-through">{errors[open].original_segment}</Text>
              <Text className="font-bold text-base text-success">{errors[open].corrected_segment}</Text>
              <Text className="font-regular text-sm text-ink">{errors[open].explanation}</Text>
            </View>
          ) : null}
        </Card>
      ) : (
        <Card className="gap-2">
          <Text selectable className="font-regular text-base leading-7 text-ink">
            {fb.band_8_rewrite || "No rewrite available."}
          </Text>
        </Card>
      )}

      {errors.length ? (
        <Card className="gap-3">
          <SectionLabel label={`All corrections (${errors.length})`} />
          {errors.map((e, i) => (
            <View key={i} className={cn("gap-1 pb-3", i < errors.length - 1 && "border-b-2 border-line")}>
              <Text className="font-regular text-sm text-danger">{e.original_segment}</Text>
              <Text className="font-bold text-sm text-success">{e.corrected_segment}</Text>
              <Text className="font-regular text-xs text-muted">{e.explanation}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </ReportShell>
  );
}
