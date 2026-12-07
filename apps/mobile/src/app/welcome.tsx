// Screen A1: Welcome. Three short intro slides (what the app does), then one sign-in step:
// Google, email, or "Try it first, sign up later" as a guest (the Duolingo pattern: the
// student sees value before any form). Clean white pages, one dark primary button each.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { Mascot, type MascotMood } from "@/components/Mascot";
import {
  AgreeNote,
  Button,
  GoogleButton,
  Notice,
  Screen,
} from "@/components/ui";
import { authErrorMessage, signInWithGoogle, startAsGuest } from "@/lib/auth";
import { APP_NAME, TAGLINE } from "@/lib/brand";
import { notify } from "@/lib/confirm";
import { cn } from "@/lib/utils";

const SLIDES: {
  badge: string;
  title: string;
  body: string;
  mood: MascotMood;
}[] = [
  {
    badge: TAGLINE,
    title: "Practise all 4 skills",
    body: "Listening, Reading, Writing and Speaking, in the same format as the real test.",
    mood: "wave",
  },
  {
    badge: "Feedback in seconds",
    title: "An AI examiner that explains",
    body: "Every Writing and Speaking answer gets a band on all 4 criteria and the exact lines to fix.",
    mood: "listen",
  },
  {
    badge: "About 20 minutes a day",
    title: "Three tasks a day",
    body: "A short daily plan built from your weak spots, with a streak to keep you going.",
    mood: "celebrate",
  },
];

function Dots({ index }: { index: number }) {
  return (
    <View
      className="flex-row justify-center gap-1.5"
      accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}
    >
      {SLIDES.map((s, i) => (
        <View
          key={s.title}
          className={cn(
            "h-1.5 rounded-full",
            i === index ? "w-5 bg-ink" : "w-1.5 bg-line",
          )}
        />
      ))}
    </View>
  );
}

function Intro({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;
  return (
    <Screen
      width="auth"
      footer={
        <View className="gap-4">
          <Dots index={index} />
          <Button
            label={last ? "Get started" : "Next"}
            onPress={() => (last ? onDone() : setIndex(index + 1))}
          />
        </View>
      }
    >
      <View className="h-14 flex-row items-center justify-between">
        <Text className="font-regular text-sm text-muted">
          {index + 1} of {SLIDES.length}
        </Text>
        {!last ? (
          <Pressable accessibilityRole="button" onPress={onDone} hitSlop={12}>
            <Text className="font-semibold text-sm text-ink">Skip</Text>
          </Pressable>
        ) : null}
      </View>
      {/* key: each slide fades in fresh, so the mascot and text change together. Reanimated's
          Animated.View ignores NativeWind classes, so a plain View does the layout. */}
      <View className="flex-1 justify-center py-6">
        <Animated.View
          key={index}
          entering={FadeIn.duration(250)}
          exiting={FadeOut.duration(150)}
          style={{ alignItems: "center", gap: 24 }}
        >
          <View className="h-52 w-52 items-center justify-center rounded-full bg-lime/15">
            <Mascot mood={slide.mood} size={130} />
          </View>
          <View className="items-center gap-2.5">
            <View className="rounded-full border border-line px-3 py-1">
              <Text className="font-medium text-xs text-muted">
                {slide.badge}
              </Text>
            </View>
            <Text className="text-center font-bold text-3xl text-ink">
              {slide.title}
            </Text>
            <Text className="max-w-xs text-center font-regular text-base text-muted">
              {slide.body}
            </Text>
          </View>
        </Animated.View>
      </View>
    </Screen>
  );
}

function SignIn() {
  const [busy, setBusy] = useState<"guest" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onGoogle() {
    setError(null);
    setBusy("google");
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  // A guest signs in anonymously; the root layout then opens onboarding. If guest sign-in
  // is unavailable, the student goes to the normal sign-up form instead.
  async function onGuest() {
    setError(null);
    setBusy("guest");
    try {
      await startAsGuest();
    } catch (err) {
      setBusy(null);
      router.push("/register");
      // Development builds say why, so a missing setting (anonymous sign-ins off in the
      // Supabase dashboard) isn't hidden behind the fallback. Real users never see it.
      if (__DEV__) {
        const code = (err as { code?: string })?.code;
        const message = err instanceof Error ? err.message : String(err);
        notify(
          "Guest sign-in failed (dev only)",
          `${message}${code ? ` [${code}]` : ""}`,
        );
      }
    }
  }

  return (
    <Screen
      width="auth"
      footer={
        <View className="gap-3">
          {error ? <Notice text={error} /> : null}
          <GoogleButton
            onPress={() => void onGoogle()}
            loading={busy === "google"}
          />
          <Button
            variant="outline"
            icon="mail-outline"
            label="Continue with email"
            onPress={() => router.push("/register")}
          />
          <Button
            label="Try it first, sign up later"
            onPress={() => void onGuest()}
            loading={busy === "guest"}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/login")}
            className="items-center py-1"
            hitSlop={8}
          >
            <Text className="font-regular text-sm text-muted">
              Already have an account?{" "}
              <Text className="font-bold text-ink">Log in</Text>
            </Text>
          </Pressable>
          <AgreeNote />
        </View>
      }
    >
      <View className="flex-1 justify-center py-8">
        <Animated.View
          entering={FadeIn.duration(250)}
          style={{ alignItems: "center", gap: 12 }}
        >
          <Mascot mood="wave" size={96} />
          <Text className="font-bold text-3xl tracking-tight text-ink">
            {APP_NAME}
            <Text className="text-success">.</Text>
          </Text>
          <Text className="text-center font-regular text-base text-muted">
            Save your band, plan and streak.
          </Text>
        </Animated.View>
      </View>
    </Screen>
  );
}

export default function Welcome() {
  const [signIn, setSignIn] = useState(false);
  return signIn ? <SignIn /> : <Intro onDone={() => setSignIn(true)} />;
}
