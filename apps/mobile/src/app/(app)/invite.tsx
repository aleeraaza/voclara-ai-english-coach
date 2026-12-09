// Invite friends: the student's own code to share, and a box for a friend's code. Both
// people get one free speaking check (credit) when a friend with a saved account uses it.
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { Button, Card, Notice, PageTitle, Screen, TextField, TopBar } from "@/components/ui";
import { shareText } from "@/features/share/share";
import { useProfile } from "@/lib/profile";
import { isReferralCode, redeemReferral } from "@/lib/referral";
import { inviteText } from "@/lib/share";
import { useIsGuest } from "@/store/useAuthStore";
import { useQueryClient } from "@tanstack/react-query";

export default function Invite() {
  const { data: profile } = useProfile();
  const guest = useIsGuest();
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  if (!profile) return null;
  const mine = profile.referral_code;
  const used = profile.referred_by != null || done;

  async function onRedeem() {
    setError(null);
    setBusy(true);
    try {
      await redeemReferral(code);
      setDone(true);
      void qc.invalidateQueries({ queryKey: ["profile"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      width="form"
      footer={<Button variant="primary" icon="share-social" label="Share my code" onPress={() => void shareText(inviteText(mine))} />}
    >
      <TopBar onBack={back} />
      <View className="gap-4 pt-2">
        <View className="items-center gap-3">
          <Mascot mood="celebrate" size={88} glow />
          <PageTitle center title="Invite friends" subtitle="When a friend joins with your code, you both get a free speaking check." />
        </View>

        <View className="items-center gap-1 rounded-card bg-charcoal p-4">
          <Text className="font-bold text-xs uppercase tracking-wider text-white">Your code</Text>
          <Text selectable className="font-bold text-4xl tracking-widest text-brand-text" accessibilityLabel={`Your code ${mine.split("").join(" ")}`}>
            {mine}
          </Text>
        </View>

        <Card className="gap-3">
          <Text className="font-bold text-base text-ink">Have a friend&apos;s code?</Text>
          {used ? (
            <Notice tone="success" text={done ? "Done! You both got a free speaking check." : "You've already used a friend's code."} />
          ) : guest ? (
            <>
              <Text className="font-regular text-sm text-muted">Save your progress first, then enter it here.</Text>
              <Button variant="outline" label="Save my progress" onPress={() => router.push("/save-progress")} />
            </>
          ) : (
            <>
              <TextField
                placeholder="e.g. AB12CD34"
                value={code}
                onChangeText={setCode}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={12}
                accessibilityLabel="Friend's code"
              />
              {error ? <Notice text={error} /> : null}
              <Button variant="outline" label="Use code" loading={busy} disabled={!isReferralCode(code) || busy} onPress={() => void onRedeem()} />
            </>
          )}
        </Card>
      </View>
    </Screen>
  );
}
