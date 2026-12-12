// Stitch B5: Speaking feedback and pronunciation drill report. Criteria grid, speech
// metrics, words to practise (tap to hear them), each part's answer with the student's own
// recording to replay (PREMIUM_PLAN.md 5.2, kept 30 days), suggested upgrades and a Band 8
// sample answer.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { Button, Card, ListCard, ListRow, SectionLabel, StatTile } from "@/components/ui";
import { speakText, stopSpeaking } from "@/features/exam/speech";
import { audioDeletedOn } from "@/lib/speakingReplay";
import { type AttemptReview, useSpeakingRecordings } from "@/lib/tests";
import { useAppTheme } from "@/theme/useAppTheme";

import { BandHero, CriteriaGrid, ReportShell } from "./parts";
import { ExaminerReviewCard } from "./ExaminerReviewCard";
import { PartReplay } from "./PartReplay";

const CRITERIA = ["fluency_coherence", "lexical_resource", "grammar_accuracy", "pronunciation"] as const;

export function SpeakingFeedback({ review }: { review: AttemptReview }) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const fb = review.feedback as {
    criteria_feedback?: Record<string, string>;
    filler_word_analysis?: { count: number; words_detected: string[] };
    grammar_and_vocab_fixes?: { spoken_phrase: string; natural_upgrade: string; reason: string }[];
    pronunciation_drill_words?: { word: string; phonetic_tip: string }[];
    band_8_sample_answer?: string;
    metrics?: { words_per_minute: number; pace: string; pronunciation_score: number; long_pauses: number };
    parts?: { part: number; questions: string[]; transcript: string; duration_seconds?: number }[];
  };
  const m = fb.metrics;
  const fillers = fb.filler_word_analysis;
  const hasPart3 = (review.extra.part3?.length ?? 0) > 0;
  const deletedOn = audioDeletedOn(review.created_at);
  // Read the clock once when the report opens (render must stay pure).
  const [openedAt] = useState(() => Date.now());
  const expired = deletedOn.getTime() <= openedAt;
  const recordings = useSpeakingRecordings(review.attempt_id, !expired);
  const urls = recordings.data ?? [];
  const fixes = (fb.grammar_and_vocab_fixes ?? []).map((f) => f.spoken_phrase).filter(Boolean);
  const date = deletedOn.toLocaleDateString(i18n.language, { day: "numeric", month: "long" });

  return (
    <ReportShell
      title={review.test_title ?? t("speakingReport.title")}
      footer={
        review.test_id ? (
          <Button
            label={hasPart3 ? t("speakingReport.again") : t("speakingReport.anotherCue")}
            onPress={() =>
              hasPart3 ? router.replace({ pathname: "/test/[id]", params: { id: review.test_id! } }) : router.replace({ pathname: "/sets/[module]", params: { module: "speaking" } })
            }
          />
        ) : undefined
      }
    >
      <BandHero band={review.band} label={t("speakingReport.overall")}>
        <CriteriaGrid items={CRITERIA.map((key) => ({ name: t(`speakingReport.short.${key}`), score: Number(review.criteria[key] ?? 0) }))} />
      </BandHero>

      {CRITERIA.some((key) => fb.criteria_feedback?.[key]) ? (
        <View className="gap-3">
          {CRITERIA.map((key) =>
            fb.criteria_feedback?.[key] ? (
              <View key={key} className="gap-0.5">
                <Text className="font-semibold text-sm text-ink">{t(`speakingReport.criteriaNames.${key}`)}</Text>
                <Text className="font-regular text-sm text-muted">{fb.criteria_feedback[key]}</Text>
              </View>
            ) : null,
          )}
        </View>
      ) : null}

      <ExaminerReviewCard attemptId={review.attempt_id} module="speaking" />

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

      {m ? (
        <View className="flex-row gap-3">
          <StatTile icon="speedometer-outline" tone="brand" value={t("speakingReport.wpm", { count: m.words_per_minute })} label={m.pace} />
          <StatTile icon="chatbubble-ellipses-outline" tone="neutral" value={`${fillers?.count ?? 0}`} label={t("speakingReport.fillers")} />
          <StatTile icon="ear-outline" tone="neutral" value={`${m.pronunciation_score}%`} label={t("speakingReport.clarity")} />
        </View>
      ) : null}
      {fillers?.words_detected?.length ? (
        <Text className="font-regular text-sm text-muted">
          {t("speakingReport.fillersHeard", { list: fillers.words_detected.map((w) => `"${w}"`).join(", ") })}
        </Text>
      ) : null}

      {fb.pronunciation_drill_words?.length ? (
        <Card className="gap-3">
          <SectionLabel label={t("speakingReport.drillWords")} />
          {fb.pronunciation_drill_words.map((w) => (
            <Pressable
              key={w.word}
              onPress={() => {
                stopSpeaking();
                void speakText(w.word);
              }}
              accessibilityRole="button"
              accessibilityLabel={t("speakingReport.hear", { word: w.word })}
              className="flex-row items-center gap-3 rounded-field bg-field p-3 active:opacity-70"
            >
              <Ionicons name="volume-high" size={20} color={colors.accentText} />
              <View className="flex-1">
                <Text className="font-bold text-base text-ink">{w.word}</Text>
                <Text className="font-regular text-sm text-muted">{w.phonetic_tip}</Text>
              </View>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {fb.parts?.length ? (
        <Text className="font-regular text-[13px] text-muted">
          {recordings.isError ? t("speakingReport.loadError") : expired || (recordings.isSuccess && !urls.length) ? t("speakingReport.deleted") : t("speakingReport.keptUntil", { date })}
        </Text>
      ) : null}
      {fb.parts?.map((p, i) => (
        <PartReplay key={p.part} part={p.part} transcript={p.transcript} url={urls[i]?.url} seconds={p.duration_seconds ?? 0} fixes={fixes} />
      ))}

      {fb.grammar_and_vocab_fixes?.length ? (
        <Card className="gap-3">
          <SectionLabel label={t("speakingReport.upgrades")} />
          {fb.grammar_and_vocab_fixes.map((f, i) => (
            <View key={i} className="gap-1">
              <Text className="font-regular text-sm text-danger">{f.spoken_phrase}</Text>
              <Text className="font-bold text-sm text-success">{f.natural_upgrade}</Text>
              <Text className="font-regular text-xs text-muted">{f.reason}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {fb.band_8_sample_answer ? (
        <Card className="gap-2">
          <SectionLabel label={t("speakingReport.sample")} />
          <Text selectable className="font-regular text-base leading-7 text-ink">
            {fb.band_8_sample_answer}
          </Text>
        </Card>
      ) : null}
    </ReportShell>
  );
}
