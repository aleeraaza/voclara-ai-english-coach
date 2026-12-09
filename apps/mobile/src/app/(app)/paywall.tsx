// Pro upgrade (Bento design, screen 22). A blue goal tile, what Pro adds, two plans and an
// access-key box for people who paid on the website. Prices come from the store in the
// buyer's own currency once Google Play billing is on (src/lib/purchases.ts), so the app
// shows no hard-coded currency.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Button, IconButton, LinkButton, Notice, Screen, SectionLabel, TextField } from "@/components/ui";
import { notify } from "@/lib/confirm";
import { useProfile } from "@/lib/profile";
import { accessKeyUrl, type PlanId, storeBillingEnabled } from "@/lib/purchases";
import { apiErrorMessage, useRedeemKey } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useIsGuest } from "@/store/useAuthStore";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

const BENEFITS = [
  "Unlimited AI essay marking",
  "20 AI speaking checks + pronunciation drills",
  "Every Listening and Reading set",
  "A full mock test every week",
];

function PlanRow({ id, title, sub, badge, plan, onSelect }: { id: PlanId; title: string; sub: string; badge?: string; plan: PlanId; onSelect: (p: PlanId) => void }) {
  const on = plan === id;
  return (
    <Pressable
      onPress={() => onSelect(id)}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${title}. ${sub}`}
      className={cn("flex-row items-center gap-3 rounded-option border-2 px-4 py-3.5", on ? "border-brand bg-brand-soft" : "border-transparent bg-field")}
    >
      <View className={cn("h-5 w-5 rounded-full", on ? "border-[6px] border-brand" : "border-2 border-muted")} />
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="font-semibold text-[16px] text-ink">{title}</Text>
          {badge ? (
            <View className="rounded-full bg-brand px-2 py-0.5">
              <Text className="font-semibold text-[11px] text-white">{badge}</Text>
            </View>
          ) : null}
        </View>
        <Text className="font-regular text-caption text-muted">{sub}</Text>
      </View>
    </Pressable>
  );
}

export default function Paywall() {
  const { data: profile } = useProfile();
  const redeem = useRedeemKey();
  const [plan, setPlan] = useState<PlanId>("pro_quarter");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<{ tone: "danger" | "success"; text: string } | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);
  const { colors } = useAppTheme();
  const pro = profile?.plan_status === "pro";
  const guest = useIsGuest();
  const close = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  async function onRedeem() {
    setMessage(null);
    if (guest) {
      router.push("/save-progress");
      return;
    }
    if (!code.trim()) {
      setMessage({ tone: "danger", text: "Enter the key from your payment receipt." });
      return;
    }
    try {
      const res = await redeem.mutateAsync(code.trim());
      if (res.ok) {
        setCode("");
        setMessage({
          tone: "success",
          text: res.product === "speaking_pack_10" ? "10 speaking credits added." : "Pro is active. Enjoy unlimited practice!",
        });
      } else {
        setMessage({ tone: "danger", text: res.error === "used" ? "This key has already been used." : "That key isn't valid. Check it and try again." });
      }
    } catch (e) {
      setMessage({ tone: "danger", text: (await apiErrorMessage(e)).message });
    }
  }

  function onStart() {
    // Pro must belong to a real account, or it would be lost with a guest session.
    if (guest) {
      router.push("/save-progress");
      return;
    }
    if (storeBillingEnabled) {
      notify("Google Play", "Purchases open in the store version of the app.");
      return;
    }
    if (accessKeyUrl) void Linking.openURL(accessKeyUrl);
    else notify("Coming soon", "Pro opens with in-app purchases soon. If you already have an access key, enter it below.");
  }

  const examLine = profile?.exam_date
    ? new Date(`${profile.exam_date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })
    : null;
  const target = (profile?.target_band ?? 7).toFixed(1);

  return (
    <Screen
      width="form"
      tone="paper"
      footer={
        pro ? (
          <Button label="Back to practice" onPress={close} />
        ) : (
          <View className="gap-1">
            {/* Lead with what they get; a guest is sent to save their progress after the
                tap (onStart), not told about it up front. */}
            <Button label={storeBillingEnabled ? "Start 3-day free trial" : "Get Pro"} onPress={onStart} />
            <Text className="pt-1 text-center font-regular text-xs text-muted">
              {storeBillingEnabled ? "Price in your currency at checkout. Cancel anytime." : "Price in your currency at checkout."}
            </Text>
            <View className="items-center">
              <LinkButton tone="muted" label="No thanks, continue free" onPress={close} />
            </View>
          </View>
        )
      }
    >
      <View className="h-14 flex-row items-center justify-end">
        <IconButton icon="close" label="Close" onPress={close} />
      </View>
      <View className="gap-5">
        <View className="gap-1.5 rounded-card bg-brand p-5">
          <Text className="font-medium text-caption text-white/80">{pro ? "Nine Bands Pro" : "Pro"}</Text>
          <Text className="font-bold text-title text-white">
            {pro ? "You're on Pro" : examLine ? `Reach ${target} by ${examLine}` : `Reach band ${target}`}
          </Text>
          <Text className="font-regular text-sm text-white/85">
            {pro && profile?.pro_until
              ? `Pro until ${new Date(profile.pro_until).toLocaleDateString()}`
              : "Everything you need to practise every day."}
          </Text>
        </View>

        <View className="gap-3 rounded-card bg-field p-4">
          {BENEFITS.map((b) => (
            <View key={b} className="flex-row items-center gap-3">
              <View className="h-6 w-6 items-center justify-center rounded-full bg-brand-soft">
                <Ionicons name="checkmark" size={15} color={brand.blueText} />
              </View>
              <Text className="flex-1 font-medium text-[15px] text-ink">{b}</Text>
            </View>
          ))}
        </View>

        {pro ? null : (
          <View className="gap-2.5">
            <SectionLabel label="Choose a plan" />
            <PlanRow plan={plan} onSelect={setPlan} id="pro_quarter" title="3-month exam pass" sub="One payment for 3 months" badge="Best value" />
            <PlanRow plan={plan} onSelect={setPlan} id="pro_month" title="Monthly" sub="1 month at a time" />
          </View>
        )}

        <View className="overflow-hidden rounded-card bg-field">
          <Pressable
            onPress={() => setKeyOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityState={{ expanded: keyOpen }}
            className="flex-row items-center gap-3 px-4 py-3.5"
          >
            <Ionicons name="key-outline" size={18} color={colors.ink} />
            <View className="flex-1">
              <Text className="font-semibold text-[15px] text-ink">Have an access key?</Text>
              <Text className="font-regular text-xs text-muted">From a payment on our website</Text>
            </View>
            <Ionicons name={keyOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
          </Pressable>
          {keyOpen ? (
            <View className="gap-3 px-4 pb-4">
              <TextField value={code} onChangeText={setCode} placeholder="IP-XXXX-XXXX-XXXX" autoCapitalize="characters" icon="key-outline" />
              {message ? <Notice tone={message.tone} text={message.text} /> : null}
              <Button variant="outline" label="Redeem key" onPress={() => void onRedeem()} loading={redeem.isPending} />
            </View>
          ) : null}
        </View>
        <Text className="text-center font-regular text-xs text-muted">
          IELTS-style practice. Not affiliated with IELTS, the British Council or IDP.
        </Text>
      </View>
    </Screen>
  );
}
