// The quick level check's objective part (onboarding): 5 Listening questions, then 5
// Reading. One question per screen: pick an answer, tap Check, get instant feedback (right
// answer + one-line reason) in a panel that replaces the button, then Continue. The server
// marks every answer and picks the next question (harder after a right answer, easier
// after a wrong one), and the skill tabs at the top fill as each section is answered.
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";

import { MascotSay } from "@/components/MascotSay";
import { Button, IconButton, Notice, Screen } from "@/components/ui";
import { speakText, stopSpeaking } from "@/features/exam/speech";
import {
  checkPlacementAnswer,
  feedbackLine,
  finishPlacement,
  nextPlacementItem,
  type PlacementCheck,
  type PlacementItem,
  type PlacementResult,
  checkTabFill,
  sectionOf,
  startPlacement,
} from "@/lib/placement";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

import { SkillTabs } from "./SkillTabs";


function buzz(correct: boolean) {
  if (Platform.OS === "web") return;
  void Haptics.notificationAsync(correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
}

export function QuickCheck({ onDone, onSkip }: { onDone: (result: PlacementResult) => void; onSkip: () => void }) {
  const [item, setItem] = useState<PlacementItem | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [check, setCheck] = useState<PlacementCheck | null>(null);
  const [streak, setStreak] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The next question is fetched while the student reads the feedback, so Continue is instant.
  const upcoming = useRef<Promise<PlacementItem | null> | null>(null);

  useEffect(() => {
    let alive = true;
    startPlacement()
      .then((first) => alive && setItem(first))
      .catch(() => alive && setError("Couldn't load the questions. Check your connection."));
    return () => {
      alive = false;
      stopSpeaking();
    };
  }, [attempt]);

  async function onCheck() {
    if (!item || !choice) return;
    stopSpeaking();
    setBusy(true);
    setError(null);
    try {
      const r = await checkPlacementAnswer(item.id, choice);
      setCheck(r);
      setStreak((s) => (r.correct ? s + 1 : 0));
      buzz(r.correct);
      upcoming.current = nextPlacementItem();
      upcoming.current.catch(() => undefined); // handled when Continue awaits it
    } catch {
      setError("Couldn't check that answer. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function onContinue() {
    setBusy(true);
    setError(null);
    try {
      const next = await (upcoming.current ?? nextPlacementItem());
      upcoming.current = null;
      if (next) {
        setItem(next);
        setChoice(null);
        setCheck(null);
        setBusy(false);
      } else {
        onDone(await finishPlacement());
      }
    } catch {
      upcoming.current = null;
      setError("Something went wrong. Tap Continue to try again.");
      setBusy(false);
    }
  }

  if (!item) {
    return (
      <Screen tone="paper" width="form">
        <View className="flex-1 justify-center gap-4">
          <MascotSay text={error ?? "Getting your first question..."} mood={error ? "oops" : "think"} size={56} />
          {error ? <Button variant="primary" label="Try again" onPress={() => { setError(null); setAttempt((a) => a + 1); }} /> : null}
        </View>
      </Screen>
    );
  }

  const section = sectionOf(item);
  const number = item.section_number ?? item.number;
  const total = item.section_total ?? item.total;

  return (
    <Screen tone="paper"
      width="form"
      footer={
        <View className="gap-3">
          {error ? <Notice text={error} /> : null}
          {check ? (
            <FeedbackPanel check={check} item={item} streak={streak} busy={busy} onContinue={onContinue} />
          ) : (
            <Button label="Check answer" onPress={onCheck} disabled={!choice} loading={busy} />
          )}
        </View>
      }
    >
      <View className="h-14 flex-row items-center">
        <IconButton icon="close" label="Skip the quick check" onPress={onSkip} />
      </View>
      <SkillTabs active={section} fill={checkTabFill(item, number - 1 + (check ? 1 : 0))} />
      <Text className="mt-5 font-medium text-sm text-muted">
        {section === "listening" ? "Listening" : "Reading"} · question {number} of {total}
      </Text>

      <View className="mt-2 gap-4">
        {item.kind === "listening" && item.audio_text ? <ListenButton key={item.id} text={item.audio_text} /> : null}
        {item.body ? (
          <View className="rounded-card bg-field p-4">
            <Text className="font-regular text-base leading-6 text-ink">{item.body}</Text>
          </View>
        ) : null}
        <Text className="font-bold text-xl text-ink" accessibilityRole="header">
          {item.prompt}
        </Text>
        <View className="gap-3" accessibilityRole="radiogroup">
          {item.options.map((o) => (
            <OptionCard
              key={o.key}
              label={o.text}
              state={
                check
                  ? o.key === check.answer
                    ? "right"
                    : o.key === choice
                      ? "wrong"
                      : "idle"
                  : o.key === choice
                    ? "picked"
                    : "idle"
              }
              disabled={!!check || busy}
              onPress={() => setChoice(o.key)}
            />
          ))}
        </View>
      </View>
    </Screen>
  );
}

/** Plays the clip once on arrival, like the real test. If it never started (sound blocked),
 * the student can start it once by hand. */
function ListenButton({ text }: { text: string }) {
  const { colors } = useAppTheme();
  const [state, setState] = useState<"waiting" | "playing" | "done">("waiting");

  function play() {
    setState("playing");
    void speakText(text).then(() => setState("done"));
  }

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      setState("playing");
      void speakText(text).then(() => !cancelled && setState("done"));
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(t);
      stopSpeaking();
    };
  }, [text]);

  return (
    <Pressable
      onPress={play}
      disabled={state !== "waiting"}
      accessibilityRole="button"
      accessibilityLabel={state === "playing" ? "Playing" : state === "done" ? "Clip played" : "Play the clip"}
      className="flex-row items-center gap-3 rounded-card bg-field px-3.5 py-3"
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-ink">
        <Ionicons name={state === "playing" ? "volume-high" : state === "done" ? "checkmark" : "play"} size={18} color={colors.surface} />
      </View>
      <View className="flex-1">
        <Text className="font-semibold text-[15px] text-ink">
          {state === "playing" ? "Listening..." : state === "done" ? "Clip played" : "Tap to play"}
        </Text>
        <Text className="font-regular text-[13px] text-muted">Plays once. Turn your sound on.</Text>
      </View>
    </Pressable>
  );
}

type OptionState = "idle" | "picked" | "right" | "wrong";

function OptionCard({ label, state, disabled, onPress }: { label: string; state: OptionState; disabled: boolean; onPress: () => void }) {
  const box = {
    idle: "border-line bg-card",
    picked: "border-ink bg-brand-soft",
    right: "border-success bg-success/10",
    wrong: "border-danger bg-danger-soft",
  }[state];
  const icon = state === "right" ? "checkmark-circle" : state === "wrong" ? "close-circle" : null;
  const iconColor = state === "right" ? brand.success : brand.danger;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: state === "picked", disabled }}
      accessibilityLabel={state === "right" ? `${label}, correct answer` : state === "wrong" ? `${label}, your answer, wrong` : label}
      className={cn(
        "min-h-14 flex-row items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-3 active:opacity-80",
        box,
        Platform.OS === "web" && !disabled && "cursor-pointer",
      )}
    >
      <Text className={cn("flex-1 text-[15px] text-ink", state === "idle" ? "font-medium" : "font-semibold")}>{label}</Text>
      {icon ? (
        <Ionicons name={icon} size={24} color={iconColor} />
      ) : (
        <View className={cn("h-5 w-5 rounded-full", state === "picked" ? "border-[6px] border-ink" : "border-[1.5px] border-muted")} />
      )}
    </Pressable>
  );
}

function FeedbackPanel({
  check,
  item,
  streak,
  busy,
  onContinue,
}: {
  check: PlacementCheck;
  item: PlacementItem;
  streak: number;
  busy: boolean;
  onContinue: () => void;
}) {
  const right = item.options.find((o) => o.key === check.answer)?.text ?? check.answer;
  return (
    <View
      accessibilityLiveRegion="polite"
      className={cn("gap-3 rounded-card border p-4", check.correct ? "border-success bg-success-soft" : "border-danger bg-danger-soft")}
    >
      <View className="flex-row items-center gap-2">
        <Ionicons
          name={check.correct ? "checkmark-circle" : "bulb"}
          size={24}
          color={check.correct ? brand.success : brand.danger}
        />
        <Text className={cn("font-bold text-lg", check.correct ? "text-success" : "text-danger")}>
          {check.correct ? feedbackLine(true, streak) : `Answer: ${right}`}
        </Text>
      </View>
      <Text className="font-regular text-sm leading-5 text-ink">{check.explanation}</Text>
      <Button label="Continue" onPress={onContinue} loading={busy} />
    </View>
  );
}
