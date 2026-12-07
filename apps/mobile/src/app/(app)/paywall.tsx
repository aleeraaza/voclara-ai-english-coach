// Stitch Screen 9: Pro upgrade. Local prices (PKR / INR), benefits, and access-key
// redemption for JazzCash, Easypaisa and UPI payments. Google Play billing switches on
// with RevenueCat in the store build (src/lib/purchases.ts).
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Mascot } from "@/components/Mascot";
import { Button, IconButton, LinkButton, Notice, Screen, TextField } from "@/components/ui";
import { notify } from "@/lib/confirm";
import { useProfile } from "@/lib/profile";
import { useIsGuest } from "@/store/useAuthStore";
import { accessKeyUrl, type Currency, type PlanId, PRICES, storeBillingEnabled } from "@/lib/purchases";
import { apiErrorMessage, useRedeemKey } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAppTheme } from "@/theme/useAppTheme";

const BENEFITS = [
  "Unlimited AI essay grading",
  "20 AI speaking checks + pronunciation drills",
  "Every Listening and Reading set",
  "A full mock test every week",
];

function PlanRow({
  id,
  title,
  sub,
  price,
  badge,
  plan,
  onSelect,
}: {
  id: PlanId;
  title: string;
  sub: string;
  price: string;
  badge?: string;
  plan: PlanId;
  onSelect: (p: PlanId) => void;
}) {
  const on = plan === id;
  return (
    <Pressable
      onPress={() => onSelect(id)}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${title}, ${price}. ${sub}`}
      className={cn("flex-row items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-3", on ? "border-ink bg-lime/15" : "border-line bg-card")}
    >
      <View className={cn("h-5 w-5 rounded-full", on ? "border-[6px] border-ink" : "border-[1.5px] border-muted")} />
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="font-semibold text-[15px] text-ink">{title}</Text>
          {badge ? (
            <View className="rounded-full bg-lime px-2 py-0.5">
              <Text className="font-semibold text-[11px] text-charcoal">{badge}</Text>
            </View>
          ) : null}
        </View>
        <Text className="font-regular text-xs text-muted">{sub}</Text>
      </View>
      <Text className="font-bold text-[15px] text-ink">{price}</Text>
    </Pressable>
  );
}

export default function Paywall() {
  const { data: profile } = useProfile();
  const redeem = useRedeemKey();
  const [plan, setPlan] = useState<PlanId>("pro_quarter");
  const [currency, setCurrency] = useState<Currency>("PKR");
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
    else notify("Pay with JazzCash, Easypaisa or UPI", "Buy an access key from our payment page, then enter it below. Google Play billing is coming soon.");
  }

  const examLine = profile?.exam_date
    ? new Date(`${profile.exam_date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })
    : null;
  const target = (profile?.target_band ?? 7).toFixed(1);

  return (
    <Screen
      width="form"
      footer={
        pro ? (
          <Button label="Back to practice" onPress={close} />
        ) : (
          <View className="gap-1">
            {/* Lead with what they get and what it costs; a guest is sent to save their
                progress after the tap (onStart), not told about it up front. */}
            <Button
              label={
                storeBillingEnabled ? "Start 3-day free trial" : `Get Pro · ${PRICES[currency][plan]}${plan === "pro_month" ? " a month" : ""}`
              }
              onPress={onStart}
            />
            <Text className="pt-1 text-center font-regular text-xs text-muted">
              {storeBillingEnabled
                ? "Cancel anytime in Google Play."
                : plan === "pro_quarter"
                  ? "One payment for 3 months. No auto-renewal."
                  : "One payment for 1 month. No auto-renewal."}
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
      <View className="gap-6">
        <View className="items-center gap-1.5">
          <Mascot mood="celebrate" size={72} />
          <Text className="mt-1 text-center font-bold text-2xl text-ink">
            {pro ? "You're on Pro" : examLine ? `Reach ${target} by ${examLine}` : `Reach Band ${target} with Pro`}
          </Text>
          <Text className="text-center font-regular text-sm text-muted">
            {pro && profile?.pro_until
              ? `Pro until ${new Date(profile.pro_until).toLocaleDateString()}`
              : "Everything you need to practise every day."}
          </Text>
        </View>

        <View className="overflow-hidden rounded-card border border-line">
          {BENEFITS.map((b, i) => (
            <View key={b} className={cn("flex-row items-center gap-3 px-3.5 py-3", i < BENEFITS.length - 1 && "border-b border-line")}>
              <Ionicons name="checkmark" size={18} color={colors.limeText} />
              <Text className="flex-1 font-medium text-[15px] text-ink">{b}</Text>
            </View>
          ))}
        </View>

        {pro ? null : (
          <View className="gap-2.5">
            <View className="flex-row items-center justify-between">
              <Text className="font-semibold text-[17px] text-ink">Choose a plan</Text>
              <View className="flex-row rounded-full bg-field p-[3px]">
                {(["PKR", "INR"] as const).map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setCurrency(c)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: currency === c }}
                    className={cn("rounded-full px-3 py-1", currency === c && "bg-surface")}
                  >
                    <Text className={cn("text-xs", currency === c ? "font-semibold text-ink" : "font-medium text-muted")}>{c}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <PlanRow plan={plan} onSelect={setPlan} id="pro_quarter" title="3-month exam pass" sub="Best value · save 35%" price={PRICES[currency].pro_quarter} />
            <PlanRow plan={plan} onSelect={setPlan} id="pro_month" title="Monthly" sub="1 month at a time" price={PRICES[currency].pro_month} />
          </View>
        )}

        <View className="overflow-hidden rounded-card border border-line">
          <Pressable
            onPress={() => setKeyOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityState={{ expanded: keyOpen }}
            className="flex-row items-center gap-3 px-3.5 py-3"
          >
            <Ionicons name="key-outline" size={18} color={colors.ink} />
            <View className="flex-1">
              <Text className="font-semibold text-[15px] text-ink">Have an access key?</Text>
              <Text className="font-regular text-xs text-muted">Paid with JazzCash, Easypaisa or UPI</Text>
            </View>
            <Ionicons name={keyOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
          </Pressable>
          {keyOpen ? (
            <View className="gap-3 border-t border-line p-3.5">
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
