// Stitch Screen 5: Listening & Reading Diagnosis. One question at a time: the passage with
// the proof sentence highlighted (Reading) or the transcript line with a replay button
// (Listening), the student's answer against the correct one, and the trap explanation.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Container, useBreakpoint } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { Button, IconButton, Pill, Tag } from "@/components/ui";
import { playLine, signLines } from "@/features/exam/recording";
import { speakLine, speakersOf, stopSpeaking } from "@/features/exam/speech";
import { splitHighlight } from "@/lib/exam";
import { useOpenFix } from "@/lib/lessons";
import { MODULE_LABEL, tagLabel } from "@/lib/tags";
import { type AttemptReview, type Question, type QuestionResult, useTestAudio } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

function optionText(q: Question | undefined, key: string): string {
  if (!key) return "(no answer)";
  const o = q?.options?.find((x) => x.key === key);
  if (!o) return key;
  // Map letters have no text: the letter is the answer.
  return q?.type === "tfng" ? o.text : o.text ? `${o.key}. ${o.text}` : o.key;
}

/** Weakest tag among the mistakes, for the "drill this" button. */
export function weakestTag(results: QuestionResult[]): string | null {
  const counts: Record<string, number> = {};
  for (const r of results) if (!r.correct) counts[r.skill_tag] = (counts[r.skill_tag] ?? 0) + 1;
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return sorted[0]?.[0] ?? null;
}

export function ObjectiveReview({ review }: { review: AttemptReview }) {
  const openFix = useOpenFix();
  const insets = useSafeAreaInsets();
  const { isTablet, isDesktop } = useBreakpoint();
  const { colors } = useAppTheme();
  const results = useMemo(() => review.results ?? [], [review.results]);
  const mistakes = results.filter((r) => !r.correct);
  const [onlyMistakes, setOnlyMistakes] = useState(mistakes.length > 0);
  const list = onlyMistakes ? mistakes : results;
  const [index, setIndex] = useState(0);
  const current = list[Math.min(index, Math.max(0, list.length - 1))];
  const question = review.questions.find((q) => q.id === current?.id);
  const isListening = review.module === "listening";
  const speakers = speakersOf(review.transcript);
  // Recorded audio when the test has it; otherwise the device voice reads the line.
  const audio = useTestAudio(review.test_id, isListening);
  const playing = useRef<{ stop: () => void } | null>(null);
  useEffect(
    () => () => {
      playing.current?.stop();
      stopSpeaking();
    },
    [],
  );
  async function replay(lineId: string) {
    playing.current?.stop();
    stopSpeaking();
    const line = audio.data?.find((a) => a.id === lineId);
    const text = review.transcript.find((l) => l.id === lineId);
    if (line) {
      try {
        const urls = await signLines([line]);
        playing.current = playLine(line, urls[line.id]);
        return;
      } catch {
        // Fall back to the device voice below.
      }
    }
    if (text) void speakLine(text, speakers);
  }
  const drillTag = weakestTag(results);
  const title = review.test_title ?? MODULE_LABEL[review.module];

  const context = isListening ? (
    <View className="gap-3 rounded-card border-2 border-line bg-card p-4">
      <Text className="font-bold text-xs uppercase tracking-wider text-muted">Transcript</Text>
      {review.transcript.map((l) => {
        const hit = l.id === current?.segment;
        return (
          <View key={l.id} className={cn("gap-1 rounded-field p-2", hit && "bg-marker/60")}>
            <Text className="font-bold text-xs text-muted">{l.speaker}</Text>
            <Text className="font-regular text-base leading-6 text-ink">
              {hit && current?.proof
                ? splitHighlight(l.text, current.proof).map((p, i) => (
                    <Text key={i} className={p.mark ? "font-bold text-ink underline" : undefined}>
                      {p.text}
                    </Text>
                  ))
                : l.text}
            </Text>
            {hit ? (
              <Pressable
                onPress={() => void replay(l.id)}
                accessibilityRole="button"
                className="mt-1 flex-row items-center gap-1.5 self-start rounded-full bg-charcoal px-3 py-1.5"
              >
                <Ionicons name="play" size={14} color={brand.white} />
                <Text className="font-bold text-xs text-white">Replay this part</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  ) : (
    <View className="gap-3 rounded-card border-2 border-line bg-card p-4">
      <Text className="font-bold text-xs uppercase tracking-wider text-muted">Passage</Text>
      {(review.passage ?? "").split(/\n\s*\n/).map((para, i) => (
        <Text key={i} selectable className="font-regular text-base leading-7 text-ink">
          {splitHighlight(para, current?.proof).map((p, j) => (
            <Text key={j} className={p.mark ? "bg-marker font-medium text-ink" : undefined}>
              {p.text}
            </Text>
          ))}
        </Text>
      ))}
    </View>
  );

  const diagnosis = current ? (
    <View className="gap-4 rounded-card border-2 border-line bg-card p-4">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-bold text-base text-ink">Question {question?.number ?? ""}</Text>
        <Tag tone="brand" label={tagLabel(current.skill_tag)} />
      </View>
      <Text className="font-regular text-base text-ink">{question?.prompt}</Text>
      <View className="gap-2">
        <View className="flex-row items-center gap-2">
          <Text className="w-28 font-medium text-sm text-muted">Your answer</Text>
          <Pill tone={current.correct ? "success" : "danger"} label={optionText(question, current.given)} />
        </View>
        {!current.correct ? (
          <View className="flex-row items-center gap-2">
            <Text className="w-28 font-medium text-sm text-muted">Correct answer</Text>
            <Pill tone="success" label={optionText(question, current.answer)} />
          </View>
        ) : null}
      </View>
      <View className="flex-row items-start gap-3 rounded-field bg-field p-3">
        <Mascot mood={current.correct ? "celebrate" : "oops"} size={32} />
        <View className="flex-1 gap-1">
          {current.trap && !current.correct ? (
            <Text className="font-bold text-sm text-accent-text">Trap alert: {current.trap}</Text>
          ) : null}
          <Text className="font-regular text-sm text-ink">{current.explanation}</Text>
        </View>
      </View>
    </View>
  ) : (
    <View className="items-center gap-2 rounded-card bg-field p-6">
      <Mascot mood="celebrate" size={70} />
      <Text className="font-bold text-lg text-ink">No mistakes!</Text>
    </View>
  );

  const pad = isTablet ? "px-8" : "px-4";
  const scoreLabel = `Score: ${review.correct ?? 0}/${review.total ?? 0} (Band ${review.band.toFixed(1)})`;
  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <View className={pad}>
        <Container width="wide">
          <View className="h-16 flex-row items-center gap-3">
            <IconButton icon="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} />
            <Text className="flex-1 font-bold text-lg text-ink" numberOfLines={1}>
              {MODULE_LABEL[review.module]} diagnosis
            </Text>
            <Pill tone="brand" label={scoreLabel} />
          </View>
          <Text className="pb-2 font-medium text-sm text-muted" numberOfLines={1}>
            {title}
          </Text>
          <View className="flex-row items-center justify-between gap-2 pb-3">
            <View className="flex-row rounded-full bg-field p-1">
              {[
                { v: true, l: `Mistakes (${mistakes.length})` },
                { v: false, l: `All (${results.length})` },
              ].map((o) => (
                <Pressable
                  key={o.l}
                  onPress={() => {
                    setOnlyMistakes(o.v);
                    setIndex(0);
                  }}
                  className={cn("rounded-full px-4 py-2", onlyMistakes === o.v && "bg-charcoal")}
                >
                  <Text className={cn("font-bold text-xs", onlyMistakes === o.v ? "text-white" : "text-ink")}>{o.l}</Text>
                </Pressable>
              ))}
            </View>
            {list.length > 0 ? (
              <Text className="font-medium text-sm text-muted">
                {Math.min(index, list.length - 1) + 1} / {list.length}
              </Text>
            ) : null}
          </View>
        </Container>
      </View>
      {isDesktop ? (
        <View className={cn("flex-1", pad)}>
          <Container width="wide" className="flex-1 flex-row gap-6">
            <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
              {context}
            </ScrollView>
            <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
              {diagnosis}
            </ScrollView>
          </Container>
        </View>
      ) : (
        <ScrollView className="flex-1" contentContainerClassName={pad} contentContainerStyle={{ paddingBottom: 24 }}>
          <Container width="form" className="gap-4">
            {diagnosis}
            {context}
          </Container>
        </ScrollView>
      )}
      <View className="border-t-2 border-line bg-paper px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <Container width="form" className="gap-2">
          {list.length > 1 ? (
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button variant="outline" label="Previous" icon="chevron-back" onPress={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} />
              </View>
              <View className="flex-1">
                <Button
                  variant="outline"
                  label={onlyMistakes ? "Next mistake" : "Next"}
                  icon="chevron-forward"
                  onPress={() => setIndex((i) => Math.min(list.length - 1, i + 1))}
                  disabled={index >= list.length - 1}
                />
              </View>
            </View>
          ) : null}
          {drillTag ? (
            <Button
              variant="primary"
              label={`Fix ${tagLabel(drillTag)}`}
              onPress={() => openFix(drillTag)}
            />
          ) : (
            <Button variant="primary" label="Back to practice" onPress={() => router.replace("/practice")} />
          )}
          <Text className="text-center font-regular text-xs text-muted" style={{ color: colors.muted }}>
            Mistakes are added to your weakness tracker automatically.
          </Text>
        </Container>
      </View>
    </View>
  );
}
