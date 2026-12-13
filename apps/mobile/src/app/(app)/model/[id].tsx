// A model answer (PREMIUM_PLAN.md 4.3): the question, one strong answer with its key phrases
// marked in yellow, and numbered notes on why each works. Free to read. Opened from the
// Writing and Speaking reports and from the set lists. No mascot here: this is about bands.
import { router, useLocalSearchParams } from "expo-router";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { BarChart } from "@/components/BarChart";
import { SkeletonPage } from "@/components/Skeleton";
import { Button, Card, Notice, PageTitle, Screen, Tag, TopBar } from "@/components/ui";
import { type ModelNote, useModelAnswer } from "@/lib/modelAnswer";
import { markQuotes, paragraphs } from "@/lib/modelMarks";

/** Text with each quoted note marked and numbered. */
function MarkedText({ text, notes }: { text: string; notes: ModelNote[] }) {
  return (
    <Text selectable className="font-regular text-[15.5px] leading-[26px] text-ink">
      {markQuotes(text, notes).map((p, i) =>
        p.note === undefined ? (
          <Fragment key={i}>{p.text}</Fragment>
        ) : (
          <Fragment key={i}>
            <Text className="bg-marker">{p.text}</Text>
            <Text className="font-bold text-[12px] text-brand-text">{` ${p.note + 1}`}</Text>
          </Fragment>
        ),
      )}
    </Text>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text className="font-semibold text-[17px] text-ink" accessibilityRole="header">
      {children}
    </Text>
  );
}

function QA({ q, a, notes }: { q: string; a: string; notes: ModelNote[] }) {
  return (
    <View className="gap-1.5">
      <Text className="font-semibold text-[15px] leading-6 text-muted">{q}</Text>
      <MarkedText text={a} notes={notes} />
    </View>
  );
}

export default function ModelAnswerScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: model, isLoading, error } = useModelAnswer(id);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/practice"));

  if (isLoading) return <SkeletonPage />;

  const body = model?.body;
  const notes = body?.notes ?? [];
  const cue = model?.extra.cue;

  return (
    <Screen width="form" tone="paper" footer={<Button label={t("modelAnswer.done")} onPress={back} />}>
      <TopBar onBack={back} />
      <View className="gap-5 pt-2">
        <PageTitle title={t("modelAnswer.title")} subtitle={model?.title} />
        {error ? <Notice text={t("modelAnswer.error")} /> : null}
        {!error && !model ? <Notice text={t("modelAnswer.none")} /> : null}

        {model && body ? (
          <>
            <Text className="font-regular text-body text-muted">{t("modelAnswer.intro")}</Text>

            {model.module === "writing" ? (
              <>
                <Card tone="soft" className="gap-3">
                  <Text className="font-semibold text-sm uppercase tracking-wide text-muted">{t("modelAnswer.question")}</Text>
                  <Text className="font-regular text-[15px] leading-6 text-ink">{model.prompt}</Text>
                  {model.extra.chart ? <BarChart data={model.extra.chart} /> : null}
                </Card>
                <View className="gap-3">
                  <View className="flex-row items-center justify-between">
                    <Heading>{t("modelAnswer.answer")}</Heading>
                    {body.words ? <Text className="font-medium text-sm text-muted">{t("modelAnswer.words", { count: body.words })}</Text> : null}
                  </View>
                  {paragraphs(body.answer ?? "").map((p, i) => (
                    <MarkedText key={i} text={p} notes={notes} />
                  ))}
                </View>
              </>
            ) : (
              <>
                {body.part1?.length ? (
                  <View className="gap-4">
                    <Heading>{t("modelAnswer.part1")}</Heading>
                    {body.part1.map((a, i) => (
                      <QA key={i} q={model.extra.part1?.[i] ?? ""} a={a} notes={notes} />
                    ))}
                  </View>
                ) : null}
                <View className="gap-3">
                  <Heading>{t("modelAnswer.part2")}</Heading>
                  {cue ? (
                    <Card tone="soft" className="gap-2">
                      <Text className="font-semibold text-[15px] text-ink">{cue.topic}</Text>
                      {cue.bullets.map((b) => (
                        <Text key={b} className="font-regular text-[15px] text-ink">{`• ${b}`}</Text>
                      ))}
                      <Text className="font-regular text-[15px] text-ink">{cue.explain}</Text>
                    </Card>
                  ) : null}
                  {paragraphs(body.part2 ?? "").map((p, i) => (
                    <MarkedText key={i} text={p} notes={notes} />
                  ))}
                </View>
                {body.part3?.length ? (
                  <View className="gap-4">
                    <Heading>{t("modelAnswer.part3")}</Heading>
                    {body.part3.map((a, i) => (
                      <QA key={i} q={model.extra.part3?.[i] ?? ""} a={a} notes={notes} />
                    ))}
                  </View>
                ) : null}
              </>
            )}

            <View className="gap-3">
              <Heading>{t("modelAnswer.notes")}</Heading>
              <Text className="font-regular text-sm text-muted">{t("modelAnswer.notesHint")}</Text>
              <View className="gap-3">
                {notes.map((n, i) => (
                  <Card key={i} tone="soft" className="gap-2">
                    <View className="flex-row items-center gap-2.5">
                      <View className="h-6 w-6 items-center justify-center rounded-full bg-brand-soft">
                        <Text className="font-bold text-xs text-brand-text">{i + 1}</Text>
                      </View>
                      <Tag label={t(`modelAnswer.criteria.${n.criterion}`)} tone="brand" />
                    </View>
                    <Text className="font-regular text-[15px] leading-6 text-ink">
                      <Text className="bg-marker">{`“${n.quote}”`}</Text>
                    </Text>
                    <Text className="font-regular text-[15px] leading-6 text-muted">{n.note}</Text>
                  </Card>
                ))}
              </View>
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}
