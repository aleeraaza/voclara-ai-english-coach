// Result of one attempt: diagnosis for Listening/Reading/drills, reports for Writing and Speaking.
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, View } from "react-native";

import { Button, Screen } from "@/components/ui";
import { ExamMessage } from "@/features/exam/common";
import { ObjectiveReview } from "@/features/review/ObjectiveReview";
import { SpeakingFeedback } from "@/features/review/SpeakingFeedback";
import { WritingFeedback } from "@/features/review/WritingFeedback";
import { useAttemptReview } from "@/lib/tests";
import { useAppTheme } from "@/theme/useAppTheme";

export default function ReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const review = useAttemptReview(id);

  if (review.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-surface">
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }
  const r = review.data;
  if (!r) {
    return (
      <Screen width="form">
        <ExamMessage
          title="Result not found"
          body="This attempt may have been removed."
          action={<Button variant="outline" label="Go home" onPress={() => router.replace("/home")} />}
        />
      </Screen>
    );
  }
  if (r.results) return <ObjectiveReview review={r} />;
  if (r.module === "writing") return <WritingFeedback review={r} />;
  return <SpeakingFeedback review={r} />;
}
