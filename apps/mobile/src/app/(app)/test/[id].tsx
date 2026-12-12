// Opens any test by id and hands it to the right exam screen.
//   /test/<id>?context=practice|diagnostic|mock|drill&mock=<mock id>&parts=2
//   /test/<id>?rewrite=<attempt id>   (Writing: edit a marked essay and send it again, Pro)
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { Button, Card, Screen } from "@/components/ui";
import { ExamMessage } from "@/features/exam/common";
import { ListeningTest } from "@/features/exam/ListeningTest";
import { ReadingTest } from "@/features/exam/ReadingTest";
import { SpeakingTest } from "@/features/exam/SpeakingTest";
import { WritingTest } from "@/features/exam/WritingTest";
import type { AttemptContext } from "@/lib/tests";
import { useTest } from "@/lib/tests";
import { useIsGuest } from "@/store/useAuthStore";
import { useAppTheme } from "@/theme/useAppTheme";

const CONTEXTS: AttemptContext[] = ["practice", "diagnostic", "mock", "drill"];

export default function TestScreen() {
  const params = useLocalSearchParams<{ id: string; context?: string; mock?: string; parts?: string; rewrite?: string }>();
  const { colors } = useAppTheme();
  const test = useTest(params.id);
  const guest = useIsGuest();
  const context = (CONTEXTS as string[]).includes(params.context ?? "") ? (params.context as AttemptContext) : "practice";
  const mockId = params.mock || null;

  if (test.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-paper">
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
          <Mascot mood="think" size={90} />
          <ExamMessage
            title={`${data.title} is part of Pro`}
            body="Free plans include 2 Listening and 2 Reading sets. Upgrade to unlock every set and the full mock exam."
            action={
              <View className="w-full gap-3">
                <Button variant="primary" label="See Pro plans" onPress={() => router.replace({ pathname: "/paywall", params: { from: "sets" } })} />
                <Button variant="ghost" label="Not now" onPress={() => router.back()} />
              </View>
            }
          />
        </View>
      </Screen>
    );
  }

  // AI grading costs money, so guests save their progress (free) before Writing/Speaking.
  if (guest && (data.module === "speaking" || data.module === "writing") && data.purpose !== "drill") {
    const skill = data.module === "speaking" ? "Speaking" : "Writing";
    return (
      <Screen
        width="form"
        footer={
          <View className="gap-2">
            <Button label="Save my progress" onPress={() => router.replace("/save-progress")} />
            <Button variant="ghost" label="Not now" onPress={() => router.back()} />
          </View>
        }
      >
        <View className="flex-1 justify-center gap-5 py-6">
          <View className="items-center gap-3">
            <Mascot mood="shy" size={96} />
            <Text className="text-center font-bold text-title text-ink">Save your progress to get AI feedback</Text>
            <Text className="text-center font-regular text-base text-muted">
              {skill} is graded by our AI examiner. A free account unlocks it and keeps everything you&apos;ve done.
            </Text>
          </View>
          <Card className="gap-3">
            {[
              `A band score for ${skill} on all four criteria`,
              data.module === "speaking" ? "Your transcript, fillers and pronunciation tips" : "Line-by-line fixes and a Band 8 rewrite",
              "Your band, daily plan and streak, saved to your account",
            ].map((line) => (
              <View key={line} className="flex-row items-start gap-3">
                <Ionicons name="checkmark" size={18} color={colors.accentText} />
                <Text className="flex-1 font-regular text-[15px] text-ink">{line}</Text>
              </View>
            ))}
          </Card>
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
        // Grammar drills are multiple choice: same screen as Reading questions (Speaking too).
        <ReadingTest test={data} context="drill" />
      ) : (
        <WritingTest test={data} context={effective} mockId={mockId} rewriteOf={params.rewrite || null} />
      );
    case "speaking":
      // Speaking drills are multiple choice too.
      if (data.purpose === "drill") return <ReadingTest test={data} context="drill" />;
      return <SpeakingTest test={data} context={effective} mockId={mockId} partsParam={params.parts} />;
  }
}
