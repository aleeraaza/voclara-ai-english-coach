// Marking one answer (Examiner Review, PREMIUM_PLAN.md 5.8). Opening it claims the review for
// 12 hours. The marker sees the task and the answer (and hears the recordings), never who
// wrote it or the AI's marks; they choose a half band per criterion, write a summary and add
// notes that quote the answer. The server checks all of it and works out the overall band.
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { BarChart } from "@/components/BarChart";
import { SkeletonPage } from "@/components/Skeleton";
import { Button, Card, Chip, LinkButton, Notice, PageTitle, Screen, SectionLabel, Tag, TopBar } from "@/components/ui";
import { PartReplay } from "@/features/review/PartReplay";
import {
  HALF_BANDS,
  quoteFound,
  REVIEW_CRITERIA,
  type ReturnError,
  type ReviewCriterion,
  type ReviewNote,
  useMarkingTask,
  useReturnReview,
} from "@/lib/examinerReview";
import { useAppTheme } from "@/theme/useAppTheme";

function Field({ value, onChange, placeholder, lines = 3 }: { value: string; onChange: (v: string) => void; placeholder: string; lines?: number }) {
  const { colors } = useAppTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      multiline
      textAlignVertical="top"
      style={{ minHeight: 24 * lines + 24 }}
      className="rounded-field bg-card px-4 py-3 font-regular text-base text-ink"
    />
  );
}

export default function MarkAnswer() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loaded = useMarkingTask(id);
  const send = useReturnReview(id ?? "");
  const [scores, setScores] = useState<Partial<Record<ReviewCriterion, number>>>({});
  const [summary, setSummary] = useState("");
  const [notes, setNotes] = useState<ReviewNote[]>([]);
  const [quote, setQuote] = useState("");
  const [comment, setComment] = useState("");
  const [criterion, setCriterion] = useState<ReviewCriterion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/examiner"));

  const task = loaded.data?.task;
  const answerText = useMemo(
    () => (task ? (task.answer ?? (task.parts ?? []).map((p) => p.transcript).join(" ")) : ""),
    [task],
  );

  if (loaded.isPending) return <SkeletonPage />;
  if (!task) {
    return (
      <Screen width="form">
        <TopBar onBack={back} />
        <Notice text={loaded.isError ? t("examiner.error") : t("examiner.taken")} />
      </Screen>
    );
  }

  const keys = REVIEW_CRITERIA[task.module];
  const complete = keys.every((k) => scores[k] !== undefined) && summary.trim().length >= 20;
  const quoteOk = quoteFound(quote, answerText);

  function addNote() {
    if (!criterion || !quoteOk || !comment.trim()) return;
    setNotes([...notes, { quote: quote.trim(), note: comment.trim(), criterion }]);
    setQuote("");
    setComment("");
  }

  async function submit() {
    setError(null);
    try {
      const res = await send.mutateAsync({ criteria: scores as Record<string, number>, summary: summary.trim(), notes });
      if (res.ok) setDone(Number(res.overall_band));
      else setError(t(`examiner.errors.${res.error as ReturnError}`));
    } catch {
      setError(t("examiner.error"));
    }
  }

  if (done !== null) {
    return (
      <Screen width="form" footer={<Button label={t("examiner.backToQueue")} onPress={() => router.replace("/examiner")} />}>
        <View className="gap-4 pt-10">
          <PageTitle title={t("examiner.sentTitle")} subtitle={t("examiner.sentSub", { band: done.toFixed(1) })} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      width="form"
      footer={<Button label={t("examiner.send")} onPress={() => void submit()} loading={send.isPending} disabled={!complete} />}
    >
      <TopBar onBack={back} />
      <View className="gap-5 pt-2">
        <PageTitle
          title={t("examiner.markTitle")}
          subtitle={t("examiner.markSub", { due: new Date(task.due_at).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }) })}
        />

        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <SectionLabel label={t("examiner.task")} />
            {task.test_type ? <Tag label={t(`examiner.testType.${task.test_type === "general" ? "general" : "academic"}`)} /> : null}
          </View>
          {task.title ? <Text className="font-semibold text-base text-ink">{task.title}</Text> : null}
          {task.prompt ? <Text className="font-regular text-[15px] leading-6 text-ink">{task.prompt}</Text> : null}
          {task.extra.chart ? <BarChart data={task.extra.chart} /> : null}
          {task.extra.cue ? (
            <View className="gap-1 rounded-2xl bg-field p-3.5">
              <Text className="font-semibold text-[15px] text-ink">{task.extra.cue.topic}</Text>
              {task.extra.cue.bullets.map((b) => (
                <Text key={b} className="font-regular text-[15px] text-ink">{`• ${b}`}</Text>
              ))}
            </View>
          ) : null}
        </Card>

        {task.module === "writing" ? (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <SectionLabel label={t("examiner.answer")} />
              <Text className="font-medium text-sm text-muted">
                {t("examiner.words", { count: (task.answer ?? "").trim().split(/\s+/).filter(Boolean).length })}
              </Text>
            </View>
            <Text selectable className="font-regular text-[15.5px] leading-[26px] text-ink">
              {task.answer}
            </Text>
          </Card>
        ) : (
          (task.parts ?? []).map((p, i) => (
            <View key={p.part} className="gap-2">
              <Text className="font-regular text-sm text-muted">{p.questions.join(" · ")}</Text>
              <PartReplay part={p.part} transcript={p.transcript} url={loaded.data?.urls[i] || undefined} seconds={p.duration_seconds} fixes={[]} />
            </View>
          ))
        )}

        <View className="gap-4">
          <SectionLabel label={t("examiner.bands")} />
          {keys.map((k) => (
            <View key={k} className="gap-2">
              <Text className="font-semibold text-[15px] text-ink">{t(`examinerReview.criteria.${k}`)}</Text>
              <View className="flex-row flex-wrap gap-2">
                {HALF_BANDS.map((b) => (
                  <Chip key={b} label={b.toFixed(1)} selected={scores[k] === b} onPress={() => setScores({ ...scores, [k]: b })} />
                ))}
              </View>
            </View>
          ))}
        </View>

        <View className="gap-2">
          <SectionLabel label={t("examiner.summary")} />
          <Field value={summary} onChange={setSummary} placeholder={t("examiner.summaryHint")} lines={4} />
        </View>

        <View className="gap-3">
          <SectionLabel label={t("examiner.notes", { count: notes.length })} />
          <Text className="font-regular text-sm text-muted">{t("examiner.notesHint")}</Text>
          {notes.map((n, i) => (
            <View key={i} className="gap-1 rounded-2xl bg-card p-3.5">
              <Tag label={t(`examinerReview.criteria.${n.criterion}`)} tone="brand" />
              <Text className="font-regular text-[15px] text-ink">
                <Text className="bg-marker">{`“${n.quote}”`}</Text>
              </Text>
              <Text className="font-regular text-sm text-muted">{n.note}</Text>
              <LinkButton tone="muted" label={t("examiner.removeNote")} onPress={() => setNotes(notes.filter((_, j) => j !== i))} />
            </View>
          ))}
          {notes.length < 12 ? (
            <>
              <Field value={quote} onChange={setQuote} placeholder={t("examiner.quoteHint")} lines={1} />
              {quote.trim() && !quoteOk ? <Text className="font-regular text-sm text-danger">{t("examiner.quoteMissing")}</Text> : null}
              <Field value={comment} onChange={setComment} placeholder={t("examiner.noteHint")} lines={2} />
              <View className="flex-row flex-wrap gap-2">
                {keys.map((k) => (
                  <Chip key={k} label={t(`examinerReview.criteria.${k}`)} selected={criterion === k} onPress={() => setCriterion(k)} />
                ))}
              </View>
              <Button variant="outline" label={t("examiner.addNote")} onPress={addNote} disabled={!criterion || !quoteOk || !comment.trim()} />
            </>
          ) : null}
        </View>

        {error ? <Notice text={error} /> : null}
        {!complete ? <Text className="font-regular text-sm text-muted">{t("examiner.needs")}</Text> : null}
      </View>
    </Screen>
  );
}
