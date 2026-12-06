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
import { accessKeyUrl, type Currency, type PlanId, PRICES, storeBillingEnabled } from "@/lib/purchases";
import { apiErrorMessage, useRedeemKey } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";

const BENEFITS = [
  "Unlimited AI Essay Grading & Band 8 Rewrites",
  "20 AI Speaking Credits + Pronunciation Drills",
  "Every Listening and Reading set",
  "Weekly full-length mock exam",
];

function PlanCard({
  id,
  title,
  price,
  per,
  badge,
  plan,
  onSelect,
}: {
  id: PlanId;
  title: string;
  price: string;
  per: string;
  badge?: string;
  plan: PlanId;
  onSelect: (p: PlanId) => void;
}) {
  return (
    <Pressable
      onPress={() => onSelect(id)}
      accessibilityRole="radio"
      accessibilityState={{ checked: plan === id }}
      accessibilityLabel={`${title}, ${price} ${per}`}
      className={cn("gap-1 rounded-card border-2 p-4", plan === id ? "border-lime bg-lime/10" : "border-white/15 bg-white/5")}
    >
      {badge ? (
        <View className="absolute -top-3 right-4 rounded-full bg-orange px-3 py-1">
          <Text className="font-bold text-xs text-charcoal">{badge}</Text>
        </View>
      ) : null}
      <Text className="font-bold text-base text-white">{title}</Text>
      <Text className="font-bold text-2xl text-white">
        {price}
        <Text className="font-regular text-sm text-white/70"> {per}</Text>
      </Text>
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
  const pro = profile?.plan_status === "pro";
  const close = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  async function onRedeem() {
    setMessage(null);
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
    if (storeBillingEnabled) {
      notify("Google Play", "Purchases open in the store version of the app.");
      return;
    }
    if (accessKeyUrl) void Linking.openURL(accessKeyUrl);
    else notify("Pay with JazzCash, Easypaisa or UPI", "Buy an access key from our payment page, then enter it below. Google Play billing is coming soon.");
  }

  return (
    <Screen
        width="form"
        footer={
          pro ? (
            <Button variant="lime" label="Back to practice" onPress={close} />
          ) : (
            <View className="gap-1">
              <Button variant="lime" label={storeBillingEnabled ? "Start 3-Day Free Trial" : "Get Pro"} onPress={onStart} />
              <View className="items-center pt-1">
                <LinkButton tone="muted" label="No thanks, continue free" onPress={close} />
              </View>
            </View>
          )
        }
      >
        <View className="h-16 flex-row items-center justify-end">
          <IconButton icon="close" label="Close" onPress={close} />
        </View>
        <View className="gap-6">
          <View className="items-center gap-3">
            <Mascot mood="celebrate" size={90} glow />
            <Text className="text-center font-bold text-3xl text-ink">
              {pro ? "You're a Pro Member" : `Reach Band ${(profile?.target_band ?? 7.5).toFixed(1)}+ Faster with Pro`}
            </Text>
          </View>

          <View className="gap-3 rounded-card bg-charcoal p-5">
            {BENEFITS.map((b) => (
              <View key={b} className="flex-row items-center gap-3">
                <Ionicons name="checkmark-circle" size={22} color={brand.lime} />
                <Text className="flex-1 font-medium text-base text-white">{b}</Text>
              </View>
            ))}
          </View>

          {pro ? null : (
            <View className="gap-4 rounded-card bg-charcoal p-5">
              <View className="flex-row self-center rounded-full bg-white/10 p-1">
                {(["PKR", "INR"] as const).map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setCurrency(c)}
                    className={cn("rounded-full px-4 py-1.5", currency === c && "bg-lime")}
                  >
                    <Text className={cn("font-bold text-xs", currency === c ? "text-charcoal" : "text-white")}>{c}</Text>
                  </Pressable>
                ))}
              </View>
              <PlanCard plan={plan} onSelect={setPlan} id="pro_quarter" title="3-Month Exam Pass" price={PRICES[currency].pro_quarter} per="once" badge="Best Value - Save 35%" />
              <PlanCard plan={plan} onSelect={setPlan} id="pro_month" title="Monthly Plan" price={PRICES[currency].pro_month} per="/ month" />
            </View>
          )}

          <View className="gap-3 rounded-card border-2 border-line bg-card p-5">
            <Text className="font-bold text-base text-ink">Have an access key?</Text>
            <Text className="font-regular text-sm text-muted">
              Paid with JazzCash, Easypaisa or UPI? Enter the key from your receipt.
            </Text>
            <TextField value={code} onChangeText={setCode} placeholder="IP-XXXX-XXXX-XXXX" autoCapitalize="characters" icon="key-outline" />
            {message ? <Notice tone={message.tone} text={message.text} /> : null}
            <Button variant="outline" label="Redeem key" onPress={() => void onRedeem()} loading={redeem.isPending} />
          </View>
          <Text className="text-center font-regular text-xs text-muted">
            IELTS-style practice. Not affiliated with IELTS, the British Council or IDP.
          </Text>
        </View>
    </Screen>
  );
}
