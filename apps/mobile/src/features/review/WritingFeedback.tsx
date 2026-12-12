// Stitch Screen 6 / redesign r-23: writing report. The band in a ring beside the 4
// criteria, the next step, the top fixes, then each criterion's note. Below, the essay
// with faulty phrases underlined (tap for the fix) or the Band 8 version. The sticky
// button opens a drill for the top weakness.
// Rewrite loop (PREMIUM_PLAN.md 5.1): Pro students edit the essay and send it again. A
// rewrite's report opens with the band change per criterion and a Changes tab (word diff
// against the version before). Rewrites never count towards bands.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { Button, IconChip, LinkButton, ListCard, ListRow } from "@/components/ui";
import { splitSegments } from "@/lib/exam";
import { useProfile } from "@/lib/profile";
import { criteriaChanges, diffStats, MAX_REWRITES, wordDiff } from "@/lib/rewrite";
import { tagLabel } from "@/lib/tags";
import type { AttemptReview } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

import { ExaminerReviewCard } from "./ExaminerReviewCard";
import { BandHero, CriteriaGrid, CriterionRow, ReportShell } from "./parts";

interface LineError {
  original_segment: string;
  corrected_segment: string;
  error_category: string;
  explanation: string;
}

const CRITERIA = ["task_response", "coherence_cohesion", "lexical_resource", "grammar_accuracy"] as const;
type Criterion = (typeof CRITERIA)[number];
type Tab = "essay" | "changes" | "rewrite";

const formatBand = (b: number) => b.toFixed(1);

export function WritingFeedback({ review }: { review: AttemptReview }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { data: profile } = useProfile();
  const fb = review.feedback as {
    criteria_feedback?: Record<string, string>;
    line_by_line_errors?: LineError[];
    top_weakness_tag?: string;
    actionable_next_step?: string;
    band_8_rewrite?: string;
    word_count?: number;
    task_type?: string;
  };
  const previous = review.previous ?? null;
  const [tab, setTab] = useState<Tab>(previous ? "changes" : "essay");
  const [open, setOpen] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const errors = fb.line_by_line_errors ?? [];
  const essay = review.user_input_text ?? "";
  const pieces = splitSegments(essay, errors.map((e) => e.original_segment));
  const tag = fb.top_weakness_tag;
  const isTask1 = fb.task_type?.startsWith("task1");

  const name = (key: Criterion) =>
    t(`writingReport.criteriaNames.${key === "task_response" && isTask1 ? "task_achievement" : key}`);
  const criteria = CRITERIA.map((key) => ({ key, name: name(key), score: Number(review.criteria[key] ?? 0) }));
  const shownFixes = showAll ? errors : errors.slice(0, 3);

  // The rewrite chain: which version this is, and whether a later one exists.
  const chain = review.chain ?? [];
  const position = chain.findIndex((c) => c.id === review.attempt_id);
  const latest = chain[chain.length - 1];
  const isLatest = !latest || latest.id === review.attempt_id;
  const rewritesUsed = Math.max(0, chain.length - 1);

  const changes = useMemo(() => (previous ? criteriaChanges([...CRITERIA], previous.criteria ?? {}, review.criteria) : []), [previous, review.criteria]);
  const diff = useMemo(() => (previous ? wordDiff(previous.essay ?? "", essay) : []), [previous, essay]);
  const stats = diffStats(diff);

  function startRewrite() {
    if (profile?.plan_status !== "pro") {
      router.push({ pathname: "/paywall", params: { from: "rewrite" } });
      return;
    }
    if (review.test_id) router.push({ pathname: "/test/[id]", params: { id: review.test_id, rewrite: review.attempt_id } });
  }

  const tabs: [Tab, string][] = [
    ["essay", t("writingReport.myEssay")],
    ...(previous ? ([["changes", t("writingReport.changes")]] as [Tab, string][]) : []),
    ["rewrite", t("writingReport.band8")],
  ];

  return (
    <ReportShell
      title={review.test_title ?? t("writingReport.title")}
      footer={tag ? <Button label={t("writingReport.drill", { tag: tagLabel(tag) })} onPress={() => router.push({ pathname: "/drills", params: { tag } })} /> : undefined}
    >
      {chain.length > 1 ? (
        <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
          <Text className="font-semibold text-xs uppercase tracking-wide text-muted">
            {t("writingReport.version", { n: position + 1, total: chain.length })}
          </Text>
          {!isLatest ? (
            <LinkButton label={t("writingReport.latest")} onPress={() => router.replace({ pathname: "/review/[id]", params: { id: latest.id } })} />
          ) : position > 0 ? (
            <LinkButton label={t("writingReport.original")} tone="muted" onPress={() => router.replace({ pathname: "/review/[id]", params: { id: chain[0].id } })} />
          ) : null}
        </View>
      ) : null}

      <BandHero band={review.band} label={t("writingReport.overall")} sub={t("writingReport.words", { count: fb.word_count ?? 0 })}>
        <CriteriaGrid items={criteria.map((c) => ({ name: t(`writingReport.short.${c.key}`), score: c.score }))} />
      </BandHero>

      {previous ? (
        <View className="gap-3 rounded-card bg-field p-4">
          <View className="gap-0.5">
            <Text className="font-semibold text-[15px] text-ink">{t("writingReport.changeTitle")}</Text>
            <Text className="font-regular text-[13px] text-muted">
              {t("writingReport.changeSub", { added: stats.added, removed: stats.removed })}
            </Text>
          </View>
          {[{ key: "overall", label: t("writingReport.overall"), before: Number(previous.band), after: review.band }, ...changes.map((c) => ({ key: c.key, label: name(c.key as Criterion), before: c.before, after: c.after }))].map(
            (row) => {
              const delta = Math.round((row.after - row.before) * 2) / 2;
              return (
                <View key={row.key} className="flex-row items-center gap-3">
                  <Text className={cn("flex-1 text-sm text-ink", row.key === "overall" ? "font-semibold" : "font-regular")}>{row.label}</Text>
                  <Text className="font-medium text-sm text-muted">
                    {t("writingReport.bandChange", { before: formatBand(row.before), after: formatBand(row.after) })}
                  </Text>
                  <View className={cn("min-w-[52px] flex-row items-center justify-center gap-0.5 rounded-full px-2 py-1", delta > 0 ? "bg-success-soft" : delta < 0 ? "bg-danger-soft" : "bg-card")}>
                    {delta !== 0 ? <Ionicons name={delta > 0 ? "arrow-up" : "arrow-down"} size={12} color={delta > 0 ? brand.success : brand.danger} /> : null}
                    <Text className={cn("font-semibold text-xs", delta > 0 ? "text-success" : delta < 0 ? "text-danger" : "text-muted")}>
                      {delta === 0 ? t("writingReport.noChange") : formatBand(Math.abs(delta))}
                    </Text>
                  </View>
                </View>
              );
            },
          )}
        </View>
      ) : null}

      {fb.actionable_next_step ? (
        <View className="flex-row items-start gap-3 rounded-card bg-brand-soft p-3.5">
          <IconChip icon="arrow-forward-circle-outline" tone="brand" size={32} />
          <View className="flex-1">
            <Text className="font-semibold text-sm text-ink">{t("writingReport.nextStep")}</Text>
            <Text className="font-regular text-sm text-ink">{fb.actionable_next_step}</Text>
          </View>
        </View>
      ) : null}

      {isLatest && review.test_id ? (
        <ListCard>
          {rewritesUsed >= MAX_REWRITES ? (
            <ListRow icon="create-outline" title={t("writingReport.rewrite")} subtitle={t("writingReport.rewriteLimit", { count: rewritesUsed })} last />
          ) : (
            <ListRow
              icon="create-outline"
              tone="brand"
              title={t("writingReport.rewrite")}
              subtitle={profile?.plan_status === "pro" ? t("writingReport.rewriteSub") : t("writingReport.rewritePro")}
              right={<Ionicons name={profile?.plan_status === "pro" ? "chevron-forward" : "lock-closed-outline"} size={18} color={colors.muted} />}
              onPress={startRewrite}
              last
            />
          )}
        </ListCard>
      ) : null}

      <ExaminerReviewCard attemptId={review.attempt_id} module="writing" />

      {review.test_id ? (
        <ListCard>
          <ListRow
            icon="document-text-outline"
            tone="brand"
            title={t("modelAnswer.open")}
            subtitle={t("modelAnswer.openSub")}
            right={<Ionicons name="chevron-forward" size={18} color={colors.muted} />}
            onPress={() => router.push({ pathname: "/model/[id]", params: { id: review.test_id! } })}
            last
          />
        </ListCard>
      ) : null}

      {errors.length ? (
        <View className="gap-2.5">
          <Text className="font-semibold text-[17px] text-ink">{t("writingReport.topFixes")}</Text>
          <ListCard>
            {shownFixes.map((e, i) => (
              <View key={i} className={cn("flex-row items-start gap-3 px-3.5 py-3", i < shownFixes.length - 1 && "border-b border-line")}>
                <IconChip icon="create-outline" tone="neutral" size={32} />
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
            <LinkButton
              label={showAll ? t("writingReport.showFewer") : t("writingReport.showAll", { count: errors.length })}
              tone="muted"
              onPress={() => setShowAll((v) => !v)}
            />
          ) : null}
        </View>
      ) : null}

      <View className="gap-2.5">
        <Text className="font-semibold text-[17px] text-ink">{t("writingReport.criteria")}</Text>
        <View className="gap-4">
          {criteria.map((c) => (
            <CriterionRow key={c.key} name={c.name} score={c.score} note={fb.criteria_feedback?.[c.key]} />
          ))}
        </View>
      </View>

      <View className="flex-row rounded-full bg-field p-1" accessibilityRole="tablist">
        {tabs.map(([v, l]) => (
          <Pressable
            key={v}
            onPress={() => setTab(v)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === v }}
            className={cn("h-9 flex-1 items-center justify-center rounded-full", tab === v && "bg-card")}
          >
            <Text className={cn("text-[13px]", tab === v ? "font-semibold text-ink" : "font-medium text-muted")}>{l}</Text>
          </Pressable>
        ))}
      </View>

      {tab === "essay" ? (
        <View className="gap-3">
          <Text className="font-regular text-xs text-muted">{errors.length ? t("writingReport.tapHint") : t("writingReport.noFixes")}</Text>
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
            <View className="gap-1.5 rounded-card bg-field p-4">
              <Text className="font-semibold text-sm text-ink">{errors[open].error_category}</Text>
              <Text className="font-regular text-sm text-muted line-through">{errors[open].original_segment}</Text>
              <Text className="font-semibold text-[15px] text-ink">{errors[open].corrected_segment}</Text>
              <Text className="font-regular text-sm text-muted">{errors[open].explanation}</Text>
            </View>
          ) : null}
        </View>
      ) : tab === "changes" ? (
        <View className="gap-3">
          <View className="flex-row gap-4">
            <Text className="rounded bg-success-soft px-1.5 font-medium text-xs text-success">{t("writingReport.legendAdded")}</Text>
            <Text className="font-medium text-xs text-danger line-through">{t("writingReport.legendRemoved")}</Text>
          </View>
          <Text selectable className="font-regular text-[15.5px] leading-[26px] text-ink">
            {diff.map((d, i) =>
              d.kind === "same" ? (
                <Text key={i}>{d.text}</Text>
              ) : d.kind === "added" ? (
                <Text key={i} className="bg-success-soft text-success">
                  {d.text}
                </Text>
              ) : (
                <Text key={i} className="text-danger line-through">
                  {d.text}
                </Text>
              ),
            )}
          </Text>
        </View>
      ) : (
        <Text selectable className="font-regular text-[15.5px] leading-[26px] text-ink">
          {fb.band_8_rewrite || t("writingReport.noRewrite")}
        </Text>
      )}
    </ReportShell>
  );
}
