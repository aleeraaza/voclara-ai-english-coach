// Quick check, Writing: a 3-5 sentence paragraph, typed with suggestions and pasting off.
// It is graded together with the spoken answers on the "analysing" step.
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { ExamTextInput, useNoPasteText } from "@/components/ExamTextInput";
import { Button, IconButton, LinkButton, Notice, Screen } from "@/components/ui";
import { countWords } from "@/lib/exam";
import { PLACEMENT_MAX_WORDS, PLACEMENT_MIN_WORDS, PLACEMENT_WRITING_TASK } from "@/lib/placement";
import { cn } from "@/lib/utils";

import { SkillTabs } from "./SkillTabs";

const SUGGESTED_SECONDS = 180;

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function MiniWriting({ onDone, onSkip }: { onDone: (essay: string) => void; onSkip: () => void }) {
  const text = useNoPasteText();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const words = countWords(text.value);
  const tooLong = words > PLACEMENT_MAX_WORDS;
  const ready = words >= PLACEMENT_MIN_WORDS && !tooLong;

  return (
    <Screen
      width="form"
      footer={
        <View className="gap-1">
          <Button label="Continue to Speaking" disabled={!ready} onPress={() => onDone(text.value.trim())} />
          <View className="items-center">
            <LinkButton label="Skip for now" tone="muted" onPress={onSkip} />
          </View>
        </View>
      }
    >
      <View className="h-14 flex-row items-center">
        <IconButton icon="close" label="Skip writing" onPress={onSkip} />
      </View>
      <View className="gap-5">
        <SkillTabs active="writing" fill={{ listening: 1, reading: 1, writing: Math.min(1, words / PLACEMENT_MIN_WORDS) }} />
        <View className="gap-1.5">
          <Text className="font-medium text-sm text-muted">Writing · one short paragraph</Text>
          <Text className="font-bold text-xl text-ink" accessibilityRole="header">
            {PLACEMENT_WRITING_TASK}
          </Text>
        </View>
        <View className="gap-2 rounded-card border border-line bg-card p-4">
          <ExamTextInput
            value={text.value}
            onChangeText={text.onChangeText}
            placeholder="Start typing your answer..."
            accessibilityLabel="Your paragraph"
            className="min-h-[180px]"
          />
          <View className="flex-row items-center justify-between border-t border-line pt-2">
            <Text className={cn("font-medium text-sm", ready ? "text-lime-text" : "text-muted")}>
              {words} words · aim for {PLACEMENT_MIN_WORDS}–{PLACEMENT_MAX_WORDS}
            </Text>
            <Text className={cn("font-medium text-sm", seconds > SUGGESTED_SECONDS ? "text-ink" : "text-muted")}>
              {clock(seconds)} / {clock(SUGGESTED_SECONDS)}
            </Text>
          </View>
        </View>
        <Text className="font-regular text-xs text-muted">Spelling counts, so autocorrect is off.</Text>
        {text.pasteBlocked ? <Notice text="Pasting is turned off. Type your answer." /> : null}
        {tooLong ? <Notice text={`That's more than ${PLACEMENT_MAX_WORDS} words. A few sentences is enough.`} /> : null}
      </View>
    </Screen>
  );
}
