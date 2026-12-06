// Stitch B4: Active Writing Editor (Exam Mode). Auto-correct and paste are off, the word
// count turns lime at the target, and the draft is kept on the device until submitted.
import AsyncStorage from "@react-native-async-storage/async-storage";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardScroll } from "@/components/KeyboardScroll";
import { BarChart } from "@/components/BarChart";
import { Container, useBreakpoint } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import { Button, LinkButton, Notice } from "@/components/ui";
import { countWords, useCountdown, useElapsed } from "@/lib/exam";
import { apiErrorMessage, type AttemptContext, type TestDetail, useEvaluateWriting } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

import { confirmExit, ExamBuddy, ExamModePill, ExamTopBar, goAfterAttempt } from "./common";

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
      <View className="flex-1 items-center justify-center gap-4 bg-surface px-8">
        <Mascot mood="think" size={110} glow />
        <Text className="text-center font-bold text-xl text-ink">The examiner is reading your essay</Text>
        <Text className="text-center font-regular text-base text-muted">This usually takes 10 to 30 seconds.</Text>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  const pad = isTablet ? "px-8" : "px-5";
  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className={pad}>
        <Container width="form">
          <ExamTopBar
            title={test.title}
            secondsLeft={timer.left}
            onExit={() => void confirmExit(words > 0)}
            right={
              <View className={cn("rounded-full px-3 py-1.5", words >= target ? "bg-lime" : "bg-field")}>
                <Text className={cn("font-bold text-sm", words >= target ? "text-charcoal" : "text-ink")}>
                  {words} / {target}
                </Text>
              </View>
            }
          />
        </Container>
      </View>
      <KeyboardScroll className="flex-1" contentContainerClassName={pad} contentContainerStyle={{ paddingBottom: 24 }}>
        <Container width="form" className="gap-4">
          <View className="gap-3 rounded-card border-2 border-line bg-card p-4">
            <Pressable
              onPress={() => setOpen((o) => !o)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              className="flex-row items-center justify-between"
            >
              <Text className="font-bold text-xs uppercase tracking-wider text-muted">The task</Text>
              <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
            </Pressable>
            {open ? (
              <>
                <Text selectable className="font-regular text-base leading-6 text-ink">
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
          <View className="gap-3 rounded-card border-2 border-line bg-card p-4">
            <ExamModePill label="Exam Mode: Auto-correct Off" />
            <TextInput
              value={essay}
              onChangeText={onChange}
              multiline
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="sentences"
              contextMenuHidden
              textAlignVertical="top"
              placeholder="Start writing your answer here..."
              placeholderTextColor={colors.muted}
              accessibilityLabel="Essay"
              className="min-h-[320px] font-regular text-base leading-7 text-ink"
            />
          </View>
          {pasteBlocked ? <Notice text="Pasting is turned off in exam mode. Type your answer." /> : null}
        </Container>
      </KeyboardScroll>
      <View className="border-t-2 border-line bg-surface px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <Container width="form" className="gap-2">
          {error ? (
            <View className="gap-2">
              <Notice text={error.message} />
              {error.code === "no_credits" || error.code === "pro_required" ? (
                <LinkButton label="See Pro plans" onPress={() => router.push("/paywall")} />
              ) : null}
            </View>
          ) : null}
          <View className="flex-row items-center gap-2">
            {/* Hops every 50 words, cheers at the word target. */}
            <ExamBuddy progress={Math.floor(words / 50)} total={Math.ceil(target / 50)} secondsLeft={timer.left} />
            <View className="flex-1">
              <Button variant="lime" icon="sparkles" label="Submit for AI Examiner Grading" onPress={() => void send()} />
            </View>
          </View>
        </Container>
      </View>
    </View>
  );
}
