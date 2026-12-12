// Pro upgrade (Bento design, screen 22; honest paywall, PREMIUM_PLAN.md 2.1). A blue goal
// tile whose first line matches where the student came from, only benefits that exist, a
// sample Writing report, two plans and an access-key box for people who paid on the web. Prices come from the store in the
// buyer's own currency once Google Play billing is on (src/lib/purchases.ts), so the app
// shows no hard-coded currency.
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { Button, IconButton, LinkButton, Notice, Screen, SectionLabel, TextField } from "@/components/ui";
import { SampleReport } from "@/features/review/SampleReport";
import { notify } from "@/lib/confirm";
import { useProfile } from "@/lib/profile";
import { haptic } from "@/lib/motion";
import { accessKeyUrl, buy, loadStorePlans, type PlanId, restore, storeBillingEnabled } from "@/lib/purchases";
import { supabase } from "@/lib/supabase";
import { apiErrorMessage, refreshMyPlan, useRedeemKey } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useIsGuest } from "@/store/useAuthStore";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

// Only what Pro really does (checked against the grading and grant_product code):
// Pro writing never uses a check; speaking checks are topped up to 20 when Pro starts or
// renews; every set unlocks; mock tests need Pro.
type Benefit = "writing" | "rewrite" | "speaking" | "sets" | "learn" | "mock" | "plan";
const BENEFITS: Record<Benefit, string> = {
  writing: "Unlimited AI essay marking",
  rewrite: "Rewrite a marked essay and see each criterion change",
  speaking: "Speaking checks topped up to 20 when Pro starts or renews",
  sets: "Every Listening and Reading set",
  learn: "Every lesson in full: worked examples, traps and Try 3",
  mock: "Full mock tests: all 4 skills, real timing",
  plan: "A week-by-week plan to your exam date",
};
/** The first line of the blue tile and the benefit listed first, by where they came from. */
const FROM: Record<Benefit, string> = {
  writing: "Get every essay marked, as often as you like",
  rewrite: "Rewrite your essay and see what improved",
  speaking: "Keep practising Speaking with the AI examiner",
  sets: "Unlock every Listening and Reading set",
  learn: "Open every lesson, step by step",
  mock: "Take full mock tests in real exam timing",
  plan: "Follow your full plan, week by week",
};
const isBenefit = (v: unknown): v is Benefit => typeof v === "string" && v in BENEFITS;

function PlanRow({
  id,
  title,
  sub,
  badge,
  price,
  plan,
  onSelect,
}: {
  id: PlanId;
  title: string;
  sub: string;
  badge?: string;
  price?: string;
  plan: PlanId;
  onSelect: (p: PlanId) => void;
}) {
  const on = plan === id;
  return (
    <Pressable
      onPress={() => onSelect(id)}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${title}${price ? `, ${price}` : ""}. ${sub}`}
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
      {price ? <Text className="font-bold text-[16px] text-ink">{price}</Text> : null}
    </Pressable>
  );
}

export default function Paywall() {
  const { t } = useTranslation();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const lead: Benefit | null = isBenefit(from) ? from : null;
  const benefits = (Object.keys(BENEFITS) as Benefit[]).sort((a, b) => Number(b === lead) - Number(a === lead));
  const { data: profile } = useProfile();
  const redeem = useRedeemKey();
  const [plan, setPlan] = useState<PlanId>("pro_quarter");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<{ tone: "danger" | "success"; text: string } | null>(null);
  // Coming from an Examiner Review card: show the review section and open the key box.
  const forReview = from === "review";
  const [keyOpen, setKeyOpen] = useState(forReview);
  const { colors } = useAppTheme();
  const pro = profile?.plan_status === "pro";
  // Funnel (PREMIUM_PLAN.md Phase 6): one row per student, reason and day; no text.
  const profileLoaded = !!profile;
  useEffect(() => {
    if (profileLoaded && !pro) void supabase.rpc("log_paywall_view", { p_from: typeof from === "string" ? from : "" }).then(() => undefined);
  }, [profileLoaded, pro, from]);
  const guest = useIsGuest();
  const close = () => (router.canGoBack() ? router.back() : router.replace("/home"));
  const qc = useQueryClient();
  const [buying, setBuying] = useState(false);
  // Plans and prices from Google Play, in the buyer's currency (lib/purchases.ts).
  const storePlans = useQuery({ queryKey: ["storePlans"], queryFn: loadStorePlans, enabled: storeBillingEnabled && !guest });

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
          text:
            res.product === "speaking_pack_10"
              ? "10 speaking credits added."
              : res.product === "examiner_review"
                ? "One Examiner Review added. Send an essay or speaking test from its report."
                : "Pro is active. Enjoy unlimited practice!",
        });
      } else {
        setMessage({ tone: "danger", text: res.error === "used" ? "This key has already been used." : "That key isn't valid. Check it and try again." });
      }
    } catch (e) {
      setMessage({ tone: "danger", text: (await apiErrorMessage(e)).message });
    }
  }

  async function onStart() {
    // Pro must belong to a real account, or it would be lost with a guest session.
    if (guest) {
      router.push("/save-progress");
      return;
    }
    if (storeBillingEnabled) {
      const chosen = storePlans.data?.[plan];
      if (!chosen) {
        notify("Google Play", "Plans couldn't load. Check your connection and try again.");
        return;
      }
      setBuying(true);
      try {
        if ((await buy(chosen)) === "bought") await waitForPro();
      } catch (e) {
        notify("Purchase failed", e instanceof Error ? e.message : "Google Play couldn't finish the purchase. You were not charged.");
      } finally {
        setBuying(false);
      }
      return;
    }
    if (accessKeyUrl) void Linking.openURL(accessKeyUrl);
    else notify("Coming soon", "Pro opens with in-app purchases soon. If you already have an access key, enter it below.");
  }

  /** Google Play has taken the payment; the webhook turns the account Pro a moment later. */
  async function waitForPro() {
    for (let i = 0; i < 10; i++) {
      await refreshMyPlan();
      const { data } = await supabase.from("users").select("plan_status").eq("id", profile?.id ?? "").maybeSingle();
      if (data?.plan_status === "pro") break;
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    await qc.invalidateQueries({ queryKey: ["profile"] });
    haptic.success();
    setMessage({ tone: "success", text: "Pro is active. Enjoy unlimited practice!" });
  }

  async function onRestore() {
    try {
      await restore();
      await refreshMyPlan();
      await qc.invalidateQueries({ queryKey: ["profile"] });
      notify("Purchases restored", "If you had Pro on Google Play, it is back on this account.");
    } catch {
      notify("Restore failed", "Google Play couldn't be reached. Try again in a moment.");
    }
  }

  const chosen = storePlans.data?.[plan];
  const cta = !storeBillingEnabled ? "Get Pro" : chosen?.trial ? "Start 3-day free trial" : chosen ? `Get Pro · ${chosen.price}` : "Get Pro";
  const fine = !storeBillingEnabled
    ? "Price in your currency at checkout."
    : chosen?.trial
      ? `Free for 3 days, then ${chosen.price}. Cancel anytime in Google Play.`
      : "Renews until you cancel. Cancel anytime in Google Play.";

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
            <Button label={cta} onPress={() => void onStart()} loading={buying} />
            <Text className="pt-1 text-center font-regular text-xs text-muted">{fine}</Text>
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
              : lead
                ? FROM[lead]
                : "Everything you need to practise every day."}
          </Text>
        </View>

        <View className="gap-3 rounded-card bg-field p-4">
          {benefits.map((k) => (
            <View key={k} className="flex-row items-center gap-3">
              <View className="h-6 w-6 items-center justify-center rounded-full bg-brand-soft">
                <Ionicons name="checkmark" size={15} color={brand.blueText} />
              </View>
              <Text className="flex-1 font-medium text-[15px] text-ink">{BENEFITS[k]}</Text>
            </View>
          ))}
        </View>

        {pro ? null : <SampleReport />}

        {pro ? null : (
          <View className="gap-2.5">
            <SectionLabel label="Choose a plan" />
            <PlanRow
              plan={plan}
              onSelect={setPlan}
              id="pro_quarter"
              title="3-month exam pass"
              sub={storeBillingEnabled ? "Renews every 3 months" : "One payment for 3 months"}
              badge="Best value"
              price={storePlans.data?.pro_quarter?.price}
            />
            <PlanRow
              plan={plan}
              onSelect={setPlan}
              id="pro_month"
              title="Monthly"
              sub={storeBillingEnabled ? "Renews every month" : "1 month at a time"}
              price={storePlans.data?.pro_month?.price}
            />
            {message && storeBillingEnabled ? <Notice tone={message.tone} text={message.text} /> : null}
            {storeBillingEnabled ? (
              <View className="items-center">
                <LinkButton tone="muted" label="Restore purchases" onPress={() => void onRestore()} />
              </View>
            ) : null}
          </View>
        )}

        <View className="gap-2 rounded-card bg-field px-4 py-3.5">
          <View className="flex-row items-center gap-3">
            <Ionicons name="person-outline" size={18} color={colors.ink} />
            <Text className="flex-1 font-semibold text-[15px] text-ink">{t("examinerReview.paywallTitle")}</Text>
          </View>
          <Text className="font-regular text-sm text-muted">{t("examinerReview.paywallBody")}</Text>
          {accessKeyUrl ? (
            <View className="items-start">
              <LinkButton label={t("examinerReview.paywallBuy")} onPress={() => void Linking.openURL(accessKeyUrl)} />
            </View>
          ) : null}
        </View>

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
