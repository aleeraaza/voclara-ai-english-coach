// Stitch B5: Speaking feedback and pronunciation drill report. Criteria grid, speech
// metrics, words to practise (tap to hear them), the transcript with fillers highlighted,
// suggested upgrades and a Band 8 sample answer.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Button, Card, SectionLabel, StatTile } from "@/components/ui";
import { speakText, stopSpeaking } from "@/features/exam/speech";
import type { AttemptReview } from "@/lib/tests";
import { useAppTheme } from "@/theme/useAppTheme";

import { BandHero, CriteriaGrid, ReportShell } from "./parts";

const SHORT: Record<string, string> = {
  fluency_coherence: "Fluency",
  lexical_resource: "Vocabulary",
  grammar_accuracy: "Grammar",
  pronunciation: "Pronunciation",
};

const CRITERIA: [string, string][] = [
  ["fluency_coherence", "Fluency & Coherence"],
  ["lexical_resource", "Lexical Resource"],
  ["grammar_accuracy", "Grammar"],
  ["pronunciation", "Pronunciation"],
];

const FILLER = /\b(um+|uh+|er+|erm|like,|you know|actually|basically|\(pause\))/gi;

/** Transcript with filler words and pauses marked in orange. */
function Annotated({ text }: { text: string }) {
  const parts = text.split(FILLER);
  return (
    <Text selectable className="font-regular text-base leading-7 text-ink">
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <Text key={i} className="rounded bg-orange/30 font-medium text-ink">
            {p}
          </Text>
        ) : (
          <Text key={i}>{p}</Text>
        ),
      )}
    </Text>
  );
}

export function SpeakingFeedback({ review }: { review: AttemptReview }) {
  const { colors } = useAppTheme();
  const fb = review.feedback as {
    criteria_feedback?: Record<string, string>;
    filler_word_analysis?: { count: number; words_detected: string[] };
    grammar_and_vocab_fixes?: { spoken_phrase: string; natural_upgrade: string; reason: string }[];
    pronunciation_drill_words?: { word: string; phonetic_tip: string }[];
    band_8_sample_answer?: string;
    metrics?: { words_per_minute: number; pace: string; pronunciation_score: number; long_pauses: number };
    parts?: { part: number; questions: string[]; transcript: string }[];
  };
  const m = fb.metrics;
  const fillers = fb.filler_word_analysis;
  const hasPart3 = (review.extra.part3?.length ?? 0) > 0;

  return (
    <ReportShell
      title={review.test_title ?? "Speaking report"}
      footer={
        review.test_id ? (
          <Button
            label={hasPart3 ? "Practise again" : "Try another cue card"}
            onPress={() =>
              hasPart3 ? router.replace({ pathname: "/test/[id]", params: { id: review.test_id! } }) : router.replace({ pathname: "/sets/[module]", params: { module: "speaking" } })
            }
          />
        ) : undefined
      }
    >
      <BandHero band={review.band} label="Overall speaking band">
        <CriteriaGrid items={CRITERIA.map(([key, name]) => ({ name: SHORT[key] ?? name, score: Number(review.criteria[key] ?? 0) }))} />
      </BandHero>

      {CRITERIA.some(([key]) => fb.criteria_feedback?.[key]) ? (
        <View className="gap-3">
          {CRITERIA.map(([key, name]) =>
            fb.criteria_feedback?.[key] ? (
              <View key={key} className="gap-0.5">
                <Text className="font-semibold text-sm text-ink">{name}</Text>
                <Text className="font-regular text-sm text-muted">{fb.criteria_feedback[key]}</Text>
              </View>
            ) : null,
          )}
        </View>
      ) : null}

      {m ? (
        <View className="flex-row gap-3">
          <StatTile icon="speedometer-outline" tone="lime" value={`${m.words_per_minute} WPM`} label={m.pace} />
          <StatTile icon="chatbubble-ellipses-outline" tone="orange" value={`${fillers?.count ?? 0}`} label="Filler words" />
          <StatTile icon="ear-outline" tone="purple" value={`${m.pronunciation_score}%`} label="Clarity" />
        </View>
      ) : null}
      {fillers?.words_detected?.length ? (
        <Text className="font-regular text-sm text-muted">Fillers heard: {fillers.words_detected.map((w) => `"${w}"`).join(", ")}</Text>
      ) : null}

      {fb.pronunciation_drill_words?.length ? (
        <Card className="gap-3">
          <SectionLabel label="Tap to fix mispronounced words" />
          {fb.pronunciation_drill_words.map((w) => (
            <Pressable
              key={w.word}
              onPress={() => {
                stopSpeaking();
                void speakText(w.word);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Hear ${w.word}`}
              className="flex-row items-center gap-3 rounded-field bg-orange/15 p-3 active:opacity-70"
            >
              <Ionicons name="volume-high" size={20} color={colors.accentText} />
              <View className="flex-1">
                <Text className="font-bold text-base text-ink">{w.word}</Text>
                <Text className="font-regular text-sm text-muted">{w.phonetic_tip}</Text>
              </View>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {fb.parts?.map((p) => (
        <Card key={p.part} className="gap-2">
          <SectionLabel label={`Part ${p.part} transcript`} />
          <Annotated text={p.transcript || "(No speech detected)"} />
        </Card>
      ))}

      {fb.grammar_and_vocab_fixes?.length ? (
        <Card className="gap-3">
          <SectionLabel label="Say it like a Band 8 speaker" />
          {fb.grammar_and_vocab_fixes.map((f, i) => (
            <View key={i} className="gap-1">
              <Text className="font-regular text-sm text-danger">{f.spoken_phrase}</Text>
              <Text className="font-bold text-sm text-success">{f.natural_upgrade}</Text>
              <Text className="font-regular text-xs text-muted">{f.reason}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {fb.band_8_sample_answer ? (
        <Card className="gap-2">
          <SectionLabel label="Band 8 sample answer" />
          <Text selectable className="font-regular text-base leading-7 text-ink">
            {fb.band_8_sample_answer}
          </Text>
        </Card>
      ) : null}
    </ReportShell>
  );
}
