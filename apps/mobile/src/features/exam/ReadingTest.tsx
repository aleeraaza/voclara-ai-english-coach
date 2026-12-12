// Stitch B3 / redesign r-20: Active Reading Test (Exam Mode). Passage and questions switch
// with a segmented toggle on phones and sit side by side on desktop. Numbered chips above
// Submit show what's answered and jump to a question. The highlighter marks sentences the
// student taps, like a pen on paper.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScroll, type KeyboardScrollRef } from "@/components/KeyboardScroll";
import { Container, useBreakpoint } from "@/components/layout";
import { Button, Notice } from "@/components/ui";
import { answeredCount, useCountdown, useElapsed } from "@/lib/exam";
import { apiErrorMessage, type AttemptContext, type TestDetail, useSubmitObjective } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

import { confirmExit, ExamTopBar, goAfterAttempt, QuestionJumper } from "./common";
import { QuestionList } from "./QuestionList";

/** Paragraphs split into sentences, so each can be highlighted on its own. */
export function sentencesOf(passage: string): string[][] {
  return passage.split(/\n\s*\n/).map((p) => p.match(/[^.!?]+[.!?]+["')]*\s*|[^.!?]+$/g) ?? [p]);
}

function Passage({ text, marks, pen, onToggle }: { text: string; marks: Set<string>; pen: boolean; onToggle: (k: string) => void }) {
  const paras = useMemo(() => sentencesOf(text), [text]);
  return (
    <View className="gap-4">
      {paras.map((sentences, p) => (
        <Text key={p} selectable={!pen} className="font-regular text-[15.5px] leading-[26px] text-ink">
          {sentences.map((s, i) => {
            const key = `${p}:${i}`;
            return (
              <Text
                key={key}
                onPress={pen ? () => onToggle(key) : undefined}
                className={marks.has(key) ? "bg-marker text-ink" : undefined}
              >
                {s}
              </Text>
            );
          })}
        </Text>
      ))}
    </View>
  );
}

export function ReadingTest({ test, context, mockId }: { test: TestDetail; context: AttemptContext; mockId?: string | null }) {
  const insets = useSafeAreaInsets();
  const { isTablet, isDesktop } = useBreakpoint();
  const { colors } = useAppTheme();
  const [view, setView] = useState<"passage" | "questions">("passage");
  const [pen, setPen] = useState(false);
  const [marks, setMarks] = useState<Set<string>>(new Set());
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const submit = useSubmitObjective();
  const elapsed = useElapsed();
  const qScroll = useRef<KeyboardScrollRef>(null);
  const positions = useRef<Record<string, number>>({});
  // A chip tapped on the passage view: switch to the questions, then scroll once laid out.
  const [jumpTo, setJumpTo] = useState<string | null>(null);
  useEffect(() => {
    if (!jumpTo || view !== "questions") return;
    const t = setTimeout(() => {
      qScroll.current?.scrollTo({ y: positions.current[jumpTo] ?? 0, animated: true });
      setJumpTo(null);
    }, 80);
    return () => clearTimeout(t);
  }, [jumpTo, view]);

  async function send() {
    if (submit.isPending) return;
    setError(null);
    try {
      const res = await submit.mutateAsync({ testId: test.id, title: test.title, answers, context, mockId, timeSpent: elapsed() });
      if (res.queued) router.replace({ pathname: "/offline", params: { queued: "1" } });
      else goAfterAttempt(res.attempt_id, context, mockId);
    } catch (e) {
      setError((await apiErrorMessage(e)).message);
    }
  }
  const timer = useCountdown(test.time_limit_seconds ?? 1200, true, () => void send());
  const answered = answeredCount(answers);
  const qs = test.questions;
  // Vocabulary and grammar drills have a one-line instruction instead of a passage.
  const instructionsOnly = (test.passage_or_prompt ?? "").length < 160;
  const split = isDesktop && !instructionsOnly;
  const toggle = (k: string) =>
    setMarks((m) => {
      const n = new Set(m);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const penButton = (
    <Pressable
      onPress={() => setPen((p) => !p)}
      accessibilityRole="switch"
      accessibilityState={{ checked: pen }}
      accessibilityLabel="Highlighter"
      className={cn("h-9 w-9 items-center justify-center rounded-full border-2", pen ? "border-brand bg-brand-soft" : "border-transparent bg-field")}
    >
      <Ionicons name="color-wand-outline" size={17} color={pen ? brand.charcoal : colors.ink} />
    </Pressable>
  );

  const passage = (
    <View className="gap-3 pt-1">
      {pen ? <Text className="font-medium text-xs text-muted">Tap a sentence to highlight it.</Text> : null}
      <Passage text={test.passage_or_prompt ?? ""} marks={marks} pen={pen} onToggle={toggle} />
    </View>
  );
  const questions = (
    <View className="gap-5 pt-1">
      {split ? (
        <QuestionJumper
          questions={qs}
          answers={answers}
          onJump={(id) => qScroll.current?.scrollTo({ y: positions.current[id] ?? 0, animated: true })}
        />
      ) : null}
      <QuestionList
        questions={qs}
        groups={test.extra.groups}
        answers={answers}
        onChange={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))}
        onPlaced={(ids, y) => ids.forEach((id) => (positions.current[id] = y))}
      />
    </View>
  );

  const pad = isTablet ? "px-8" : "px-4";
  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <View className={pad}>
        <Container width="wide">
          <ExamTopBar
            title={test.title}
            secondsLeft={timer.left}
            onExit={() => void confirmExit(answered > 0)}
            right={instructionsOnly ? undefined : penButton}
          />
          {split || instructionsOnly ? null : (
            <View className="mb-3 flex-row rounded-full bg-field p-1" accessibilityRole="tablist">
              {(["passage", "questions"] as const).map((v) => (
                <Pressable
                  key={v}
                  onPress={() => setView(v)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: view === v }}
                  className={cn("h-9 flex-1 items-center justify-center rounded-full", view === v && "bg-card")}
                >
                  <Text className={cn("text-[13px]", view === v ? "font-semibold text-ink" : "font-medium text-muted")}>
                    {v === "passage" ? "Passage" : `Questions 1–${qs.length}`}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </Container>
      </View>
      {split ? (
        <View className={cn("flex-1", pad)}>
          <Container width="wide" className="flex-1 flex-row gap-6">
            <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
              {passage}
            </ScrollView>
            <KeyboardScroll ref={qScroll} className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
              {questions}
            </KeyboardScroll>
          </Container>
        </View>
      ) : (
        <KeyboardScroll
          ref={qScroll}
          key={view}
          className="flex-1"
          contentContainerClassName={pad}
          contentContainerStyle={{ paddingBottom: 24 }}
        >
          <Container width="form" className="gap-4">
            {instructionsOnly ? <Text className="font-medium text-base text-muted">{test.passage_or_prompt}</Text> : null}
            {instructionsOnly || view === "questions" ? questions : passage}
          </Container>
        </KeyboardScroll>
      )}
      <View className="border-t border-line bg-paper pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <Container width="form" className="gap-3">
          {split ? null : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName={cn("gap-1.5", pad)}>
              <QuestionJumper
                questions={qs}
                answers={answers}
                onJump={(id) => {
                  setView("questions");
                  setJumpTo(id);
                }}
              />
            </ScrollView>
          )}
          <View className={cn("gap-2", pad)}>
            {error ? <Notice text={error} /> : null}
            <Button label={`Submit answers (${answered} of ${qs.length})`} onPress={() => void send()} loading={submit.isPending} />
          </View>
        </Container>
      </View>
    </View>
  );
}
