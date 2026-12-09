// Quick check: grades the paragraph and the spoken answers (one call), then hands back the
// Writing/Speaking bands. A checklist ticks off each skill while it runs. If grading fails
// the result still shows Listening and Reading.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { ListCard, Screen } from "@/components/ui";
import { evaluatePlacement, type PlacementAiResult } from "@/lib/placement";
import { apiErrorMessage } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

import type { MiniRecording } from "./MiniSpeaking";

type RowState = "done" | "working" | "skipped" | "waiting";

function Row({ label, state, last }: { label: string; state: RowState; last?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View className={cn("min-h-14 flex-row items-center gap-3 px-3.5 py-3", !last && "border-b border-line")}>
      <View
        className={cn(
          "h-6 w-6 items-center justify-center rounded-full",
          state === "done" ? "bg-brand-soft" : state === "working" ? "" : "border-[1.5px] border-line",
        )}
      >
        {state === "done" ? <Ionicons name="checkmark" size={15} color={brand.charcoal} /> : null}
        {state === "working" ? <ActivityIndicator size="small" color={colors.ink} /> : null}
      </View>
      <Text className={cn("flex-1 text-[15px] text-ink", state === "working" ? "font-semibold" : "font-medium")}>{label}</Text>
      <Text className="font-regular text-[13px] text-muted">
        {{ done: "Done", working: "Marking...", skipped: "Skipped", waiting: "" }[state]}
      </Text>
    </View>
  );
}

export function Analysing({
  essay,
  recordings,
  onDone,
}: {
  essay: string | null;
  recordings: MiniRecording[] | null;
  onDone: (ai: PlacementAiResult | null, note: string | null) => void;
}) {
  const userId = useAuthStore((s) => s.session?.user.id);
  const started = useRef(false);
  const [finished, setFinished] = useState(false);
  const hasSpeech = !!recordings?.length;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // A short pause on the ticked list before the result, so the student sees it finish.
    const finish = (ai: PlacementAiResult | null, note: string | null) => {
      setFinished(true);
      setTimeout(() => onDone(ai, note), 700);
    };
    if (!userId || (!essay && !hasSpeech)) {
      finish(null, null);
      return;
    }
    evaluatePlacement({ userId, essay: essay ?? undefined, recordings: recordings ?? undefined })
      .then((ai) => finish(ai, ai.speaking_issue))
      .catch(async (e) => {
        // Development only: the student sees the friendly message on the result.
        if (__DEV__) console.warn("placement grading failed", e);
        const { message } = await apiErrorMessage(e);
        finish(null, `${message} Your full band check on today's plan will measure Writing and Speaking.`);
      });
  }, [essay, recordings, hasSpeech, onDone, userId]);

  const ai = (given: boolean): RowState => (!given ? "skipped" : finished ? "done" : "working");
  return (
    <Screen tone="paper" width="form">
      <View className="flex-1 justify-center gap-7 py-10">
        <View className="items-center gap-2">
          <Mascot mood="think" size={96} />
          <Text className="mt-2 text-center font-bold text-title text-ink">Checking your 4 skills</Text>
          <Text className="text-center font-regular text-sm text-muted">Takes about 20 seconds</Text>
        </View>
        <ListCard>
          <Row label="Listening" state="done" />
          <Row label="Reading" state="done" />
          <Row label="Writing" state={ai(!!essay)} />
          <Row label="Speaking" state={ai(hasSpeech)} last />
        </ListCard>
      </View>
    </Screen>
  );
}
