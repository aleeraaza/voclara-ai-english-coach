// One Speaking part in the report (PREMIUM_PLAN.md 5.2): the student's own recording with
// play/pause and a seek bar, and the transcript sentence by sentence. The sentence being
// said is highlighted and tapping one plays from about there (estimated from its place in
// the transcript; there are no word timings). Fillers get the yellow marker, phrases with a
// suggested fix are underlined.
import Ionicons from "@expo/vector-icons/Ionicons";
import { type AudioPlayer, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { type LayoutChangeEvent, Pressable, Text, View } from "react-native";

import { Card, SectionLabel } from "@/components/ui";
import { haptic } from "@/lib/motion";
import { clockOf, markPhrases, seekFor, sentenceAt, sentencesOf } from "@/lib/speakingReplay";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";

const FILLER = /\b(um+|uh+|er+|erm|like,|you know|actually|basically|\(pause\))/gi;

// Only one recording plays at a time across the report.
let active: AudioPlayer | null = null;

/** A sentence with fillers marked and fixed phrases underlined. */
function Marked({ text, fixes }: { text: string; fixes: string[] }) {
  return (
    <>
      {markPhrases(text, fixes).map((piece, i) =>
        piece.mark !== null ? (
          <Text key={i} className="text-danger underline">
            {piece.text}
          </Text>
        ) : (
          piece.text.split(FILLER).map((p, j) =>
            j % 2 === 1 ? (
              <Text key={`${i}-${j}`} className="rounded bg-marker font-medium text-ink">
                {p}
              </Text>
            ) : (
              <Text key={`${i}-${j}`}>{p}</Text>
            ),
          )
        ),
      )}
    </>
  );
}

export function PartReplay({
  part,
  transcript,
  url,
  seconds,
  fixes,
}: {
  part: number;
  transcript: string;
  /** Signed link to the student's recording; absent once it has been deleted. */
  url?: string;
  /** Length saved with the attempt, for when the player can't tell (web recordings). */
  seconds: number;
  /** Spoken phrases that have a suggested upgrade. */
  fixes: string[];
}) {
  const { t } = useTranslation();
  const sentences = useMemo(() => sentencesOf(transcript), [transcript]);
  const player = useAudioPlayer(url ? { uri: url } : null);
  const status = useAudioPlayerStatus(player);
  const [barWidth, setBarWidth] = useState(1);
  const duration = Number.isFinite(status.duration) && status.duration > 0 ? status.duration : seconds;
  const position = Math.min(status.currentTime ?? 0, duration);
  const current = status.playing || position > 0 ? sentenceAt(sentences, position, duration) : -1;

  async function play(from?: number) {
    if (!url) return;
    if (active && active !== player) active.pause();
    active = player;
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
    if (from !== undefined) await player.seekTo(from);
    else if (duration > 0 && position >= duration - 0.2) await player.seekTo(0);
    player.play();
  }

  function toggle() {
    haptic.tap();
    if (status.playing) player.pause();
    else void play();
  }

  function seekBar(x: number) {
    if (!url || duration <= 0) return;
    const at = Math.max(0, Math.min(1, x / barWidth)) * duration;
    void play(at);
  }

  return (
    <Card className="gap-3">
      <SectionLabel label={t("speakingReport.partTranscript", { part })} />
      {url ? (
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={status.playing ? t("speakingReport.pause", { part }) : t("speakingReport.play", { part })}
            className="h-11 w-11 items-center justify-center rounded-full bg-ink active:opacity-80"
          >
            <Ionicons name={status.playing ? "pause" : "play"} size={20} color={brand.white} />
          </Pressable>
          <View className="flex-1 gap-1.5">
            <Pressable
              onLayout={(e: LayoutChangeEvent) => setBarWidth(Math.max(1, e.nativeEvent.layout.width))}
              onPress={(e) => seekBar(e.nativeEvent.locationX)}
              accessibilityRole="adjustable"
              accessibilityLabel={t("speakingReport.position", { at: clockOf(position), total: clockOf(duration) })}
              className="h-5 justify-center"
            >
              <View className="h-1.5 overflow-hidden rounded-full bg-field">
                <View className="h-full rounded-full bg-brand" style={{ width: `${duration > 0 ? (position / duration) * 100 : 0}%` }} />
              </View>
            </Pressable>
            <Text className="font-medium text-xs text-muted">
              {clockOf(position)} / {clockOf(duration)}
            </Text>
          </View>
        </View>
      ) : null}
      {sentences.length ? (
        <View className="gap-1">
          {url ? <Text className="font-regular text-xs text-muted">{t("speakingReport.tapSentence")}</Text> : null}
          <Text selectable={!url} className="font-regular text-base leading-7 text-ink">
            {sentences.map((s, i) => (
              <Text
                key={i}
                onPress={url ? () => void play(seekFor(s, duration)) : undefined}
                className={cn(i === current && "bg-brand-soft")}
              >
                <Marked text={s.text} fixes={fixes} />{" "}
              </Text>
            ))}
          </Text>
        </View>
      ) : (
        <Text className="font-regular text-base text-muted">{t("speakingReport.noSpeech")}</Text>
      )}
    </Card>
  );
}
