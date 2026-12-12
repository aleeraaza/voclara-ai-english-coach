// Vocabulary review (Bento design, screen 7). One card at a time: the word first, then its
// meaning, an example and (for words from your own Writing report) what you wrote instead.
// "Not yet" brings it back tomorrow; "I knew it" waits longer (spacing is on the server).
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { SkeletonPage } from "@/components/Skeleton";
import { Button, Notice, ProgressBar, Screen, Tag, TopBar } from "@/components/ui";
import { haptic } from "@/lib/motion";
import { reviewCard, useFinishReview, useVocabReview, type VocabCard } from "@/lib/session";

/** The example with the word in bold, when it appears in it. */
function Example({ card }: { card: VocabCard }) {
  if (!card.example) return null;
  const at = card.example.toLowerCase().indexOf(card.front.toLowerCase());
  if (at < 0) return <Text className="font-regular text-body italic text-ink">{card.example}</Text>;
  return (
    <Text className="font-regular text-body italic text-ink">
      {card.example.slice(0, at)}
      <Text className="font-bold not-italic">{card.example.slice(at, at + card.front.length)}</Text>
      {card.example.slice(at + card.front.length)}
    </Text>
  );
}

export default function VocabReview() {
  const { t } = useTranslation();
  const review = useVocabReview();
  const finish = useFinishReview();
  // The cards are fixed when the screen opens, so a reviewed card doesn't jump back in.
  const [deck, setDeck] = useState<VocabCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/session"));

  if (review.data && deck === null) setDeck(review.data.cards);

  if (!deck) {
    return (
      <Screen width="form" tone="paper">
        <TopBar onBack={back} />
        {review.isError ? <Notice text={t("session.loadError")} /> : <SkeletonPage tiles={2} />}
      </Screen>
    );
  }

  const card = deck[index];
  const finished = !card;
  const limit = review.data?.card_limit;

  async function answer(knew: boolean) {
    setBusy(true);
    setError(null);
    try {
      await reviewCard(card.id, knew);
      haptic.result(knew);
      setReviewed((n) => n + 1);
      if (index === deck!.length - 1) await finish.mutateAsync().catch(() => undefined);
      setIndex(index + 1);
      setShown(false);
    } catch {
      setError(t("vocab.error"));
    } finally {
      setBusy(false);
    }
  }

  if (finished) {
    return (
      <Screen width="form" tone="paper" footer={<Button label={t("vocab.back")} onPress={back} />}>
        <TopBar onBack={back} />
        <View className="items-center gap-4 pt-8">
          <Mascot mood={reviewed > 0 ? "celebrate" : "idle"} size={120} />
          <Text className="font-bold text-title text-ink">{reviewed > 0 ? t("vocab.doneTitle") : t("vocab.emptyTitle")}</Text>
          <Text className="text-center font-regular text-body text-muted">
            {reviewed > 0 ? t("vocab.doneBody", { count: reviewed }) : t("vocab.emptyBody")}
          </Text>
          {limit != null && review.data && review.data.card_count >= limit ? (
            <Text className="text-center font-regular text-caption text-muted">{t("vocab.limit", { count: review.data.card_count, limit })}</Text>
          ) : null}
        </View>
      </Screen>
    );
  }

  const footer = shown ? (
    <View className="gap-2">
      <Text className="pb-1 text-center font-medium text-caption text-muted">{t("vocab.question")}</Text>
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button variant="outline" label={t("vocab.notYet")} onPress={() => void answer(false)} disabled={busy} />
        </View>
        <View className="flex-1">
          <Button label={t("vocab.knewIt")} onPress={() => void answer(true)} loading={busy} />
        </View>
      </View>
      <Text className="pt-1 text-center font-regular text-xs text-muted">{t("vocab.hint")}</Text>
    </View>
  ) : (
    <Button label={t("vocab.show")} onPress={() => setShown(true)} />
  );

  return (
    <Screen width="form" tone="paper" footer={footer}>
      <TopBar onBack={back} right={<Text className="font-semibold text-caption text-muted">{t("vocab.progress", { n: index + 1, total: deck.length })}</Text>} />
      <View className="gap-2 pb-6">
        <ProgressBar value={index / deck.length} />
      </View>
      <View className="gap-4 rounded-card bg-field p-5">
        <View className="flex-row">
          <Tag
            label={
              card.source === "writing"
                ? t("vocab.fromWriting")
                : card.source === "speaking"
                  ? t("vocab.fromSpeaking")
                  : t("vocab.fromBank", { pos: card.part_of_speech ?? "" })
            }
            tone={card.source === "bank" ? "neutral" : "brand"}
          />
        </View>
        <Text className="font-bold text-display text-ink" accessibilityRole="header">
          {card.front}
        </Text>
        {shown ? (
          <View className="gap-3">
            <Text className="font-regular text-body text-ink">{card.meaning}</Text>
            <Example card={card} />
            {card.note ? (
              <View className="rounded-field bg-marker/60 p-3">
                <Text className="font-regular text-caption text-ink">{card.note}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      {error ? (
        <View className="pt-3">
          <Notice text={error} />
        </View>
      ) : null}
    </Screen>
  );
}
