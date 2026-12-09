// Stitch B4: Active Writing Editor (Exam Mode). Auto-correct and paste are off, the word
// count turns green at the target, and the draft is kept on the device until submitted.
import AsyncStorage from "@react-native-async-storage/async-storage";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScroll } from "@/components/KeyboardScroll";
import { ExamTextInput } from "@/components/ExamTextInput";
import { BarChart } from "@/components/BarChart";
import { Container, useBreakpoint } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { Button, LinkButton, Notice } from "@/components/ui";
import { countWords, useCountdown, useElapsed } from "@/lib/exam";
import { apiErrorMessage, type AttemptContext, type TestDetail, useEvaluateWriting } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

import { confirmExit, ExamTopBar, goAfterAttempt } from "./common";

/** A jump of more than this many characters in one change is treated as a paste. */
const PASTE_JUMP = 25;

export function WritingTest({ test, context, mockId }: { test: TestDetail; context: AttemptContext; mockId?: string | null }) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useBreakpoint();
  const { colors } = useAppTheme();
  const draftKey = `draft:${test.id}`;
  const [essay, setEssay] = useState("");
  const [open, setOpen] = useState(true);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const evaluate = useEvaluateWriting();
  const elapsed = useElapsed();
  // Latest text for the timer's auto-submit, which runs outside render.
  const essayRef = useRef("");

  const target = test.extra.min_words ?? 250;
  const required = context === "diagnostic" ? target : 20;
  const words = countWords(essay);

  useEffect(() => {
    void AsyncStorage.getItem(draftKey).then((d) => {
      if (!d) return;
      essayRef.current = d;
      setEssay(d);
    });
  }, [draftKey]);
  useEffect(() => {
    const t = setTimeout(() => void AsyncStorage.setItem(draftKey, essay), 600);
    return () => clearTimeout(t);
  }, [draftKey, essay]);

  async function send(auto = false) {
    if (evaluate.isPending) return;
    const text = essayRef.current;
    if (!auto && countWords(text) < required) {
      setError({ code: "short", message: `Write at least ${required} words before submitting.` });
      return;
    }
    if (countWords(text) < 20) {
      setError({ code: "short", message: "Time is up, but there is not enough writing to grade." });
      return;
    }
    setError(null);
    try {
      const res = await evaluate.mutateAsync({ testId: test.id, essay: text, context, mockId, timeSpent: elapsed() });
      await AsyncStorage.removeItem(draftKey);
      goAfterAttempt(res.attempt_id, context, mockId);
    } catch (e) {
      setError(await apiErrorMessage(e));
    }
  }

  const timer = useCountdown(test.time_limit_seconds ?? 2400, !evaluate.isPending, () => void send(true));

  function onChange(next: string) {
    if (next.length - essayRef.current.length > PASTE_JUMP) {
      setPasteBlocked(true);
      return;
    }
    setPasteBlocked(false);
    essayRef.current = next;
    setEssay(next);
  }

  if (evaluate.isPending) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-paper px-8">
        <Mascot mood="think" size={96} />
        <Text className="text-center font-bold text-xl text-ink">The examiner is reading your essay</Text>
        <Text className="text-center font-regular text-base text-muted">This usually takes 10 to 30 seconds.</Text>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  const pad = isTablet ? "px-8" : "px-4";
  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <View className={pad}>
        <Container width="form">
          <ExamTopBar
            title={test.title}
            secondsLeft={timer.left}
            onExit={() => void confirmExit(words > 0)}
          />
        </Container>
      </View>
      <KeyboardScroll className="flex-1" contentContainerClassName={pad} contentContainerStyle={{ paddingBottom: 24 }}>
        <Container width="form" className="gap-4">
          <View className="gap-2 rounded-card bg-field px-4 py-3.5">
            <Pressable
              onPress={() => setOpen((o) => !o)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              className="flex-row items-center justify-between"
            >
              <Text className="font-semibold text-[13px] text-ink">Task</Text>
              <View className="flex-row items-center gap-1">
                <Text className="font-regular text-xs text-muted">{open ? "Hide" : "Show"}</Text>
                <Ionicons name={open ? "chevron-up" : "chevron-down"} size={14} color={colors.muted} />
              </View>
            </Pressable>
            {open ? (
              <>
                <Text selectable className="font-regular text-sm leading-[21px] text-muted">
                  {test.passage_or_prompt}
                </Text>
                {test.extra.chart ? <BarChart data={test.extra.chart} /> : null}
              </>
            ) : (
              <Text className="font-regular text-sm text-muted" numberOfLines={1}>
                {test.passage_or_prompt}
              </Text>
            )}
          </View>
          <View>
            <ExamTextInput
              value={essay}
              onChangeText={onChange}
              placeholder="Start writing your answer here..."
              accessibilityLabel="Essay"
              className="min-h-[320px]"
            />
          </View>
          {pasteBlocked ? <Notice text="Pasting is turned off in exam mode. Type your answer." /> : null}
        </Container>
      </KeyboardScroll>
      <View className="border-t border-line bg-paper px-4 pt-2.5" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <Container width="form" className="gap-2.5">
          <View className="flex-row items-center">
            <Text className="flex-1 font-regular text-sm text-muted" accessibilityLiveRegion="polite">
              <Text className={cn("font-bold", words >= target ? "text-success" : "text-ink")}>{words}</Text> / {target} words
            </Text>
            <Text className="font-regular text-xs text-muted">Autocorrect off, like the real test</Text>
          </View>
          {error ? (
            <View className="gap-2">
              <Notice text={error.message} />
              {error.code === "no_credits" || error.code === "pro_required" ? (
                <LinkButton label="See Pro plans" onPress={() => router.push({ pathname: "/paywall", params: { from: "writing" } })} />
              ) : null}
            </View>
          ) : null}
          <Button label="Submit for AI marking" onPress={() => void send()} />
        </Container>
      </View>
    </View>
  );
}
