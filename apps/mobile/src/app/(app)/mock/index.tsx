// Stitch B6: Weekly Full-Length Mock Exam Lobby. Shows the exam order and rules; starting
// creates a mock session, then each module opens in exam mode in turn.
import { router } from "expo-router";
import { Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { Button, Card, IconButton, ListCard, ListRow, Notice, Pill, Screen, SectionLabel, Tag } from "@/components/ui";
import { useProfile } from "@/lib/profile";
import { MODULE_LABEL } from "@/lib/tags";
import { apiErrorMessage, MOCK_ORDER, useMocks, useStartMock } from "@/lib/tests";
import { useState } from "react";

const RULES = ["No pausing during Listening", "Auto-correct disabled in Writing", "Use headphones for Speaking"];

export default function MockLobby() {
  const { data: profile } = useProfile();
  const mocks = useMocks();
  const start = useStartMock();
  const [error, setError] = useState<string | null>(null);
  const pro = profile?.plan_status === "pro";
  const open = mocks.data?.find((m) => !m.completed_at);
  const total = MOCK_ORDER.reduce((s, m) => s + m.minutes, 0);
  const past = (mocks.data ?? []).filter((m) => m.completed_at);

  async function begin() {
    setError(null);
    if (!pro) {
      router.push({ pathname: "/paywall", params: { from: "mock" } });
      return;
    }
    try {
      const id = open?.id ?? (await start.mutateAsync());
      router.push({ pathname: "/mock/[id]", params: { id } });
    } catch (e) {
      setError((await apiErrorMessage(e)).message);
    }
  }

  return (
    <Screen
      width="form"
      footer={
        <View className="gap-2">
          {error ? <Notice text={error} /> : null}
          <Button
            variant="primary"
            label={!pro ? "Unlock with Pro" : open ? "Continue Mock Exam" : "Begin Full Mock Exam"}
            onPress={() => void begin()}
            loading={start.isPending}
          />
        </View>
      }
    >
      <View className="h-16 flex-row items-center gap-3">
        <IconButton icon="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/practice"))} />
        <Text className="font-bold text-lg text-ink">Full Mock Test #{past.length + 1}</Text>
      </View>
      <View className="gap-5">
        <View className="flex-row items-center gap-4 rounded-card bg-charcoal p-4">
          <Mascot mood="fire" size={64} glow />
          <View className="flex-1 gap-2">
            <Text className="font-bold text-xl text-white">Exam Simulation</Text>
            <Pill tone="brand" label={`About ${total} min`} />
          </View>
        </View>
        <Card className="gap-3">
          <SectionLabel label="Exam order" />
          {MOCK_ORDER.map((m, i) => (
            <View key={m.module} className="flex-row items-center gap-3">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-brand-soft">
                <Text className="font-bold text-sm text-charcoal">{i + 1}</Text>
              </View>
              <View className="flex-1">
                <Text className="font-bold text-base text-ink">{MODULE_LABEL[m.module]}</Text>
                <Text className="font-regular text-sm text-muted">
                  {m.minutes} mins - {m.detail}
                </Text>
              </View>
            </View>
          ))}
        </Card>
        <Card className="gap-2">
          <SectionLabel label="Exam rules" />
          {RULES.map((r) => (
            <Text key={r} className="font-regular text-sm text-ink">
              - {r}
            </Text>
          ))}
          <Text className="pt-1 font-regular text-xs text-muted">
            This practice mock takes about {total} minutes, shorter than the real exam (about 2 hours 45 minutes), and uses one speaking credit.
          </Text>
        </Card>
        {past.length ? (
          <View className="gap-2">
            <SectionLabel label="Past mocks" />
            <ListCard>
              {past.map((m, i) => (
                <ListRow
                  key={m.id}
                  icon="ribbon"
                  tone="neutral"
                  title={`Mock ${past.length - i}`}
                  subtitle={new Date(m.started_at).toLocaleDateString()}
                  right={<Tag tone="brand" label={`Band ${m.overall_band?.toFixed(1) ?? "-"}`} />}
                  onPress={() => router.push({ pathname: "/mock/[id]", params: { id: m.id } })}
                  last={i === past.length - 1}
                />
              ))}
            </ListCard>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
