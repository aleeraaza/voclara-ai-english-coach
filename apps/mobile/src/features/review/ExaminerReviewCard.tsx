// Examiner Review on a Writing or Speaking report (PREMIUM_PLAN.md 5.8): ask a human marker,
// see it waiting or being marked, then read the marker's bands, summary and quoted notes.
// No mascot here: this card carries band scores.
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Button, Card, IconChip, LinkButton, Notice, SectionLabel, Tag } from "@/components/ui";
import {
  type ExaminerReview,
  REVIEW_CRITERIA,
  type RequestError,
  type ReviewModule,
  useCancelReview,
  useExaminerReview,
  useRequestReview,
} from "@/lib/examinerReview";
import { useProfile } from "@/lib/profile";
import { useIsGuest } from "@/store/useAuthStore";

function when(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function Returned({ review }: { review: ExaminerReview }) {
  const { t } = useTranslation();
  const keys = REVIEW_CRITERIA[review.module];
  const notes = review.comments_json?.notes ?? [];
  return (
    <Card className="gap-4">
      <View className="flex-row items-center justify-between">
        <SectionLabel label={t("examinerReview.title")} />
        <Tag label={t("examinerReview.returned")} tone="brand" />
      </View>
      <View className="flex-row items-end gap-3">
        <Text className="font-bold text-[40px] leading-[44px] text-ink">{review.overall_band?.toFixed(1)}</Text>
        <Text className="pb-1.5 font-regular text-sm text-muted">{t("examinerReview.bandFrom")}</Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {keys.map((k) => (
          <View key={k} className="min-w-[46%] flex-1 flex-row items-center justify-between rounded-2xl bg-field px-3.5 py-2.5">
            <Text className="font-medium text-sm text-muted">{t(`examinerReview.criteria.${k}`)}</Text>
            <Text className="font-bold text-base text-ink">{Number(review.criteria_json?.[k] ?? 0).toFixed(1)}</Text>
          </View>
        ))}
      </View>
      {review.comments_json?.summary ? (
        <Text selectable className="font-regular text-[15px] leading-6 text-ink">
          {review.comments_json.summary}
        </Text>
      ) : null}
      {notes.length ? (
        <View className="gap-3">
          {notes.map((n, i) => (
            <View key={i} className="gap-1.5 rounded-2xl bg-field p-3.5">
              <Tag label={t(`examinerReview.criteria.${n.criterion}`)} tone="brand" />
              <Text className="font-regular text-[15px] leading-6 text-ink">
                <Text className="bg-marker">{`“${n.quote}”`}</Text>
              </Text>
              <Text selectable className="font-regular text-[15px] leading-6 text-muted">
                {n.note}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text className="font-regular text-xs text-muted">{t("examinerReview.differs")}</Text>
    </Card>
  );
}

export function ExaminerReviewCard({ attemptId, module }: { attemptId: string; module: ReviewModule }) {
  const { t } = useTranslation();
  const guest = useIsGuest();
  const review = useExaminerReview(attemptId);
  const profile = useProfile();
  const request = useRequestReview(attemptId);
  const cancel = useCancelReview(attemptId);
  const [error, setError] = useState<RequestError | "network" | null>(null);

  if (guest || review.isPending || review.isError) return null;
  const r = review.data;
  if (r?.status === "returned") return <Returned review={r} />;

  const credits = profile.data?.review_credits ?? 0;

  async function ask() {
    setError(null);
    try {
      const res = await request.mutateAsync();
      if (!res.ok) setError(res.error);
    } catch {
      setError("network");
    }
  }

  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-3">
        <IconChip icon="person-outline" tone="brand" />
        <View className="flex-1">
          <Text className="font-semibold text-base text-ink">{t("examinerReview.title")}</Text>
          <Text className="font-regular text-sm text-muted">
            {r?.status === "waiting"
              ? t("examinerReview.waiting", { due: when(r.due_at) })
              : r?.status === "marking"
                ? t("examinerReview.marking", { due: when(r.due_at) })
                : t(module === "writing" ? "examinerReview.pitchWriting" : "examinerReview.pitchSpeaking")}
          </Text>
        </View>
      </View>
      {error ? <Notice text={t(`examinerReview.errors.${error}`)} /> : null}
      {!r ? (
        credits > 0 ? (
          <Button variant="outline" icon="send-outline" label={t("examinerReview.send", { count: credits })} onPress={() => void ask()} loading={request.isPending} />
        ) : (
          <LinkButton label={t("examinerReview.getKey")} onPress={() => router.push({ pathname: "/paywall", params: { from: "review" } })} />
        )
      ) : r.status === "waiting" ? (
        <LinkButton tone="muted" label={t("examinerReview.cancel")} onPress={() => void cancel.mutateAsync(r.id)} />
      ) : null}
    </Card>
  );
}
