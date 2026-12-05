// Pieces shared by the exam screens (Stitch B2-B4): the top bar with the timer, question
// cards with pill options or a gap input, and the question jumper.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";

import { Mascot, type MascotMood } from "@/components/Mascot";
import { IconButton, Tag } from "@/components/ui";
import { confirmAsync } from "@/lib/confirm";
import { formatClock, overWordLimit } from "@/lib/exam";
import type { AttemptContext, Question } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

const web = (c: string) => (Platform.OS === "web" ? c : "");

/**
 * Small mascot beside Submit that reacts to effort, never to correctness (marking is
 * server-side, so it must not hint): a happy hop when progress goes up, a cheer when
 * everything is done, worry in the last minute.
 */
export function ExamBuddy({ progress, total, secondsLeft }: { progress: number; total: number; secondsLeft: number }) {
  const [hop, setHop] = useState(false);
  const last = useRef(progress);
  useEffect(() => {
    const grew = progress > last.current;
    last.current = progress;
    if (!grew) return;
    setHop(true);
    const t = setTimeout(() => setHop(false), 900);
    return () => clearTimeout(t);
  }, [progress]);
  const mood: MascotMood =
    secondsLeft <= 60 ? "worried" : total > 0 && progress >= total ? "celebrate" : hop ? "wave" : "curious";
  return <Mascot mood={mood} size={30} />;
}

/** Where to go once an attempt is saved. */
export function goAfterAttempt(attemptId: string, context: AttemptContext, mockId?: string | null) {
  if (mockId) router.replace({ pathname: "/mock/[id]", params: { id: mockId } });
  else if (context === "diagnostic") router.replace("/band-check");
  else router.replace({ pathname: "/review/[id]", params: { id: attemptId } });
}

export async function confirmExit(dirty: boolean) {
  if (!dirty || (await confirmAsync("Leave this test?", "Your answers will not be saved."))) {
    if (router.canGoBack()) router.back();
    else router.replace("/home");
  }
}

export function ExamTopBar({
  title,
  secondsLeft,
  onExit,
  right,
}: {
  title: string;
  secondsLeft?: number | null;
  onExit: () => void;
  right?: ReactNode;
}) {
  const low = secondsLeft !== null && secondsLeft !== undefined && secondsLeft <= 60;
  return (
    <View className="h-16 flex-row items-center gap-3">
      <IconButton icon="close" label="Exit test" onPress={onExit} />
      <Text className="flex-1 font-bold text-lg text-ink" numberOfLines={1}>
        {title}
      </Text>
      {right}
      {secondsLeft !== null && secondsLeft !== undefined ? (
        <View
          accessibilityLabel={`Time left ${formatClock(secondsLeft)}`}
          className={cn("flex-row items-center gap-1 rounded-full px-3 py-1.5", low ? "bg-danger" : "bg-orange")}
        >
          <Ionicons name="timer-outline" size={16} color={low ? brand.white : brand.charcoal} />
          <Text className={cn("font-bold text-sm", low ? "text-white" : "text-charcoal")}>{formatClock(secondsLeft)}</Text>
        </View>
      ) : null}
    </View>
  );
}

function OptionPill({
  label,
  sub,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  sub?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={sub ? `${label}. ${sub}` : label}
      className={cn(
        "min-h-12 flex-row items-center gap-3 rounded-field border-2 px-4 py-2.5 active:opacity-80",
        selected ? "border-lime bg-lime/20" : "border-line bg-card",
        web(cn("cursor-pointer transition-colors", !selected && "hover:border-lime/60")),
      )}
    >
      <View
        className={cn(
          "h-7 min-w-7 items-center justify-center rounded-full px-1.5",
          selected ? "bg-lime" : "bg-field",
        )}
      >
        <Text className={cn("font-bold text-xs", selected ? "text-charcoal" : "text-ink")}>{label}</Text>
      </View>
      {sub ? <Text className="flex-1 font-regular text-base text-ink">{sub}</Text> : null}
    </Pressable>
  );
}

/** One question: pill options (MCQ, headings, T/F/NG) or a short text gap. */
export function QuestionCard({
  q,
  value,
  onChange,
}: {
  q: Question;
  value: string;
  onChange: (v: string) => void;
}) {
  const { colors } = useAppTheme();
  const tooLong = q.type === "gap" && overWordLimit(value, q.word_limit);
  return (
    <View className="gap-3 rounded-card border-2 border-line bg-card p-4">
      <View className="flex-row items-start gap-3">
        <View className="h-8 w-8 items-center justify-center rounded-full bg-charcoal">
          <Text className="font-bold text-sm text-white">{q.number}</Text>
        </View>
        <Text className="flex-1 pt-1 font-medium text-base text-ink">{q.prompt}</Text>
      </View>
      {q.type === "tfng" ? (
        <View className="flex-row flex-wrap gap-2">
          {q.options?.map((o) => (
            <Pressable
              key={o.key}
              onPress={() => onChange(value === o.key ? "" : o.key)}
              accessibilityRole="radio"
              accessibilityState={{ checked: value === o.key }}
              accessibilityLabel={o.text}
              className={cn(
                "rounded-full border-2 px-4 py-2 active:opacity-80",
                value === o.key ? "border-lime bg-lime" : "border-line bg-card",
                web("cursor-pointer"),
              )}
            >
              <Text className={cn("font-bold text-sm", value === o.key ? "text-charcoal" : "text-ink")}>{o.text}</Text>
            </Pressable>
          ))}
        </View>
      ) : q.type === "gap" ? (
        <View className="gap-1.5">
          <TextInput
            value={value}
            onChangeText={onChange}
            placeholder="Your answer"
            placeholderTextColor={colors.muted}
            autoCorrect={false}
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="off"
            accessibilityLabel={`Answer for question ${q.number}`}
            className={cn(
              "h-12 rounded-field border-2 bg-surface px-4 font-regular text-base text-ink",
              tooLong ? "border-danger" : "border-line",
            )}
          />
          <Text className={cn("font-medium text-xs", tooLong ? "text-danger" : "text-muted")}>
            Write NO MORE THAN {q.word_limit === 1 ? "ONE WORD" : `${q.word_limit ?? 3} WORDS`} and/or a number
          </Text>
        </View>
      ) : (
        <View className="gap-2">
          {q.options?.map((o) => (
            <OptionPill
              key={o.key}
              label={o.key}
              sub={o.text}
              selected={value === o.key}
              onPress={() => onChange(value === o.key ? "" : o.key)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

/** Numbered pills to jump between questions; answered ones are filled. */
export function QuestionJumper({
  questions,
  answers,
  current,
  onJump,
}: {
  questions: Question[];
  answers: Record<string, string>;
  current?: string;
  onJump: (id: string) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {questions.map((q) => {
        const done = (answers[q.id] ?? "").trim() !== "";
        return (
          <Pressable
            key={q.id}
            onPress={() => onJump(q.id)}
            accessibilityRole="button"
            accessibilityLabel={`Question ${q.number}${done ? ", answered" : ""}`}
            className={cn(
              "h-9 w-9 items-center justify-center rounded-full border-2",
              current === q.id ? "border-ink" : "border-line",
              done ? "bg-lime" : "bg-card",
              web("cursor-pointer"),
            )}
          >
            <Text className={cn("font-bold text-sm", done ? "text-charcoal" : "text-ink")}>{q.number}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ExamModePill({ label }: { label: string }) {
  return <Tag tone="purple" label={label} />;
}

/** Full-width message used while a test loads or when it can't be opened. */
export function ExamMessage({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 px-6 py-16">
      <Text className="text-center font-bold text-xl text-ink">{title}</Text>
      <Text className="text-center font-regular text-base text-muted">{body}</Text>
      {action}
    </View>
  );
}
