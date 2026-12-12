// Pieces shared by the exam screens (Stitch B2-B4): the top bar with the timer, question
// cards with pill options or a gap input, and the question jumper.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";

import { haptic } from "@/lib/motion";
import { Mascot, type MascotMood } from "@/components/Mascot";
import { IconButton, Tag } from "@/components/ui";
import { confirmAsync } from "@/lib/confirm";
import { formatClock, overWordLimit } from "@/lib/exam";
import type { AttemptContext, Question } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";
import { hitSlopFor } from "@/lib/a11y";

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
  haptic.success(); // the task is done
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
  const { colors } = useAppTheme();
  const low = secondsLeft !== null && secondsLeft !== undefined && secondsLeft <= 60;
  return (
    <View className="h-14 flex-row items-center gap-3">
      <IconButton icon="close" label="Exit test" onPress={onExit} />
      <Text className="flex-1 font-semibold text-base text-ink" numberOfLines={1}>
        {title}
      </Text>
      {right}
      {secondsLeft !== null && secondsLeft !== undefined ? (
        <View
          accessibilityLabel={`Time left ${formatClock(secondsLeft)}`}
          className={cn("flex-row items-center gap-1 rounded-full px-3 py-1.5", low ? "bg-danger" : "bg-field")}
        >
          <Ionicons name="time-outline" size={15} color={low ? brand.white : colors.ink} />
          <Text className={cn("font-semibold text-sm", low ? "text-white" : "text-ink")}>{formatClock(secondsLeft)}</Text>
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
        "min-h-[52px] flex-row items-center gap-3 rounded-option border-2 px-3.5 py-3 active:opacity-80",
        selected ? "border-brand bg-brand-soft" : "border-transparent bg-field",
        web(cn("cursor-pointer transition-colors", !selected && "hover:border-brand/60")),
      )}
    >
      <View
        className={cn(
          "h-7 min-w-7 items-center justify-center rounded-full px-1.5",
          selected ? "bg-brand" : "bg-card",
        )}
      >
        <Text className={cn("font-semibold text-xs", selected ? "text-white" : "text-ink")}>{label}</Text>
      </View>
      {sub ? <Text className="flex-1 font-regular text-[15px] text-ink">{sub}</Text> : null}
    </Pressable>
  );
}

/** The text box for a gap, with its word limit (spelling counts, so no keyboard hints). */
export function GapInput({ q, value, onChange }: { q: Question; value: string; onChange: (v: string) => void }) {
  const { colors } = useAppTheme();
  const tooLong = overWordLimit(value, q.word_limit);
  return (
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
        // Gboard ignores autoCorrect={false} for its suggestion strip; this keyboard
        // type is the only way to hide it. Spelling counts in the test, so no hints.
        keyboardType={Platform.OS === "android" ? "visible-password" : "default"}
        accessibilityLabel={`Answer for question ${q.number}`}
        className={cn(
          "h-[52px] rounded-field border-2 bg-field px-4 font-regular text-base text-ink focus:border-brand",
          tooLong ? "border-danger" : "border-transparent",
        )}
      />
      <Text className={cn("font-medium text-xs", tooLong ? "text-danger" : "text-muted")}>
        Write NO MORE THAN {q.word_limit === 1 ? "ONE WORD" : `${q.word_limit ?? 3} WORDS`} and/or a number
      </Text>
    </View>
  );
}

/** Letter buttons for a matching item (the list, map or word box is shown once above). */
export function LetterChips({ q, keys, value, onChange }: { q: Question; keys: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={`Question ${q.number}`}>
      {keys.map((k) => {
        const on = value === k;
        return (
          <Pressable
            key={k}
            onPress={() => onChange(on ? "" : k)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${k} for question ${q.number}`}
            className={cn(
              "h-10 min-w-10 items-center justify-center rounded-full px-3 active:opacity-80",
              on ? "bg-brand" : "bg-field",
              web(cn("cursor-pointer transition-colors", !on && "hover:bg-brand-soft")),
            )}
          >
            <Text className={cn("font-semibold text-sm", on ? "text-white" : "text-ink")}>{k}</Text>
          </Pressable>
        );
      })}
    </View>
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
  return (
    <View className="gap-3 pb-6">
      <View className="flex-row items-start gap-2.5">
        <Text className="pt-px font-bold text-base text-muted">{q.number}.</Text>
        <Text className="flex-1 font-semibold text-base leading-6 text-ink">{q.prompt}</Text>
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
                "rounded-full px-4 py-2.5 active:opacity-80",
                value === o.key ? "bg-ink" : "bg-field",
                web("cursor-pointer"),
              )}
            >
              <Text className={cn("font-semibold text-sm", value === o.key ? "text-on-inverse" : "text-ink")}>{o.text}</Text>
            </Pressable>
          ))}
        </View>
      ) : q.type === "gap" ? (
        <GapInput q={q} value={value} onChange={onChange} />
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
            hitSlop={hitSlopFor(36)}
            accessibilityRole="button"
            accessibilityState={{ selected: current === q.id }}
            accessibilityLabel={`Question ${q.number}${done ? ", answered" : ", not answered"}`}
            className={cn(
              "h-9 w-9 items-center justify-center rounded-full border-2",
              done ? "border-brand bg-brand" : current === q.id ? "border-ink bg-card" : "border-transparent bg-field",
              web("cursor-pointer"),
            )}
          >
            <Text className={cn("font-semibold text-[13px]", done ? "text-white" : "text-ink")}>{q.number}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ExamModePill({ label }: { label: string }) {
  return <Tag tone="brand" label={label} />;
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
