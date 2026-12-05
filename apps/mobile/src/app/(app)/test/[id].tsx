// Opens any test by id and hands it to the right exam screen.
//   /test/<id>?context=practice|diagnostic|mock|drill&mock=<mock id>&parts=2
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { Button, Screen } from "@/components/ui";
import { ExamMessage } from "@/features/exam/common";
import { ListeningTest } from "@/features/exam/ListeningTest";
import { ReadingTest } from "@/features/exam/ReadingTest";
import { SpeakingTest } from "@/features/exam/SpeakingTest";
import { WritingTest } from "@/features/exam/WritingTest";
import type { AttemptContext } from "@/lib/tests";
import { useTest } from "@/lib/tests";
import { useAppTheme } from "@/theme/useAppTheme";

const CONTEXTS: AttemptContext[] = ["practice", "diagnostic", "mock", "drill"];

export default function TestScreen() {
  const params = useLocalSearchParams<{ id: string; context?: string; mock?: string; parts?: string }>();
  const { colors } = useAppTheme();
  const test = useTest(params.id);
  const context = (CONTEXTS as string[]).includes(params.context ?? "") ? (params.context as AttemptContext) : "practice";
  const mockId = params.mock || null;

  if (test.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-surface">
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }
  const data = test.data;
  if (test.isError || !data) {
    return (
      <Screen width="form">
        <ExamMessage
          title="Couldn't open this test"
          body="Check your connection and try again."
          action={<Button label="Go back" variant="outline" onPress={() => router.back()} />}
        />
      </Screen>
    );
  }
  if (data.locked) {
    return (
      <Screen width="form">
        <View className="flex-1 items-center justify-center gap-2">
          <Mascot mood="puzzled" size={90} />
          <ExamMessage
            title={`${data.title} is part of Pro`}
            body="Free plans include 2 Listening and 2 Reading sets. Upgrade to unlock every set and the full mock exam."
            action={
              <View className="w-full gap-3">
                <Button variant="lime" label="See Pro plans" onPress={() => router.replace("/paywall")} />
                <Button variant="ghost" label="Not now" onPress={() => router.back()} />
              </View>
            }
          />
        </View>
      </Screen>
    );
  }

  const effective: AttemptContext = data.purpose === "drill" ? "drill" : context;
  switch (data.module) {
    case "listening":
      return <ListeningTest test={data} context={effective} mockId={mockId} />;
    case "reading":
      return <ReadingTest test={data} context={effective} mockId={mockId} />;
    case "writing":
      return data.purpose === "drill" ? (
        // Grammar drills are multiple choice: same screen as Reading questions.
        <ReadingTest test={data} context="drill" />
      ) : (
        <WritingTest test={data} context={effective} mockId={mockId} />
      );
    case "speaking":
      return <SpeakingTest test={data} context={effective} mockId={mockId} partsParam={params.parts} />;
  }
}
