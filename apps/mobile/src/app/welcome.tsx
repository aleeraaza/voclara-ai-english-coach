// Screen A1: Welcome. Three short intro slides (what the app does), then one sign-in step:
// Google, email, or "Try it first, sign up later" as a guest (the Duolingo pattern: the
// student sees value before any form). Clean white pages, one dark primary button each.
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PanResponder, Pressable, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Mascot, MascotSide, type MascotMood } from "@/components/Mascot";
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

const MASCOT_SIZE = 130;
const HOP_IN_MS = 1100;
const HOP_OUT_MS = 650;
/** Hops it takes to cross from the edge to its spot. */
const HOPS = 3;

/** The active dot stretches into a pill; the others shrink back to dots. */
function Dot({ active }: { active: boolean }) {
  const reduced = useReducedMotion();
  const width = useSharedValue(active ? 20 : 6);
  useEffect(() => {
    width.value = withTiming(active ? 20 : 6, { duration: reduced ? 0 : 260, easing: Easing.out(Easing.cubic) });
  }, [active, reduced, width]);
  const style = useAnimatedStyle(() => ({ width: width.value, height: 6 }));
  return (
    <Animated.View style={style}>
      <View className={cn("h-1.5 w-full rounded-full", active ? "bg-ink" : "bg-line")} />
    </Animated.View>
  );
}

function Dots({ index }: { index: number }) {
  return (
    <View className="flex-row justify-center gap-1.5" accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}>
      {SLIDES.map((s, i) => (
        <Dot key={s.title} active={i === index} />
      ))}
    </View>
  );
}

/** 1 = moving forward (to the next slide), -1 = going back. */
type Dir = 1 | -1;

/**
 * Bun hops between slides seen from the side: it turns sideways, crosses in a few hops
 * (crouched on the ground, stretched out in the air, leaning into each jump), lands with
 * a squash and turns to face you in the slide's pose. On Next it turns and hops off.
 * Going forward it leaves to the right and the next one hops in from the left; going back
 * it goes the other way. The ground shadow shrinks while Bun is in the air.
 */
function HoppingMascot({
  index,
  enterDir,
  leaving,
  onLeft,
}: {
  index: number;
  /** The direction of the move that brought this slide in. */
  enterDir: Dir;
  /** Set while hopping off towards the next (1) or previous (-1) slide. */
  leaving: Dir | null;
  onLeft: (dir: Dir) => void;
}) {
  const reduced = useReducedMotion();
  const { width: screen } = useWindowDimensions();
  const box = MASCOT_SIZE * 1.4;
  const hop = box * 0.3; // jump height in pixels
  const distance = Math.min(screen, 560) / 2 + box / 2;
  const x = useSharedValue(reduced ? 0 : -distance);
  const heading = useSharedValue(1); // 1 = travelling right, -1 = left
  const side = useSharedValue(reduced ? 0 : 1); // 1 while seen from the side
  const squash = useSharedValue(1);

  // Hop in for every new slide, from the side the move came from.
  useEffect(() => {
    if (reduced) return;
    heading.set(enterDir);
    side.set(1);
    x.set(-enterDir * distance);
    squash.set(1);
    x.set(
      withTiming(0, { duration: HOP_IN_MS, easing: Easing.linear }, (done) => {
        if (!done) return;
        squash.set(withSequence(withTiming(0.9, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 260 })));
        side.set(withDelay(120, withTiming(0, { duration: 0 })));
      }),
    );
  }, [index, enterDir, reduced, distance, x, squash, heading, side]);

  // Turn sideways, hop off, then let the parent show the next or previous slide.
  useEffect(() => {
    if (!leaving) return;
    if (reduced) {
      onLeft(leaving);
      return;
    }
    const dir = leaving;
    heading.set(dir);
    side.set(1);
    x.set(
      withTiming(dir * distance, { duration: HOP_OUT_MS, easing: Easing.linear }, (done) => {
        if (done) scheduleOnRN(onLeft, dir);
      }),
    );
  }, [leaving, reduced, distance, x, onLeft, heading, side]);

  // Where Bun is in the current hop (0 take-off .. 1 landing): HOPS even arcs.
  const hopAt = (v: number) => {
    "worklet";
    return (HOPS * (Math.abs(v) / distance)) % 1;
  };
  const body = useAnimatedStyle(() => {
    const h = hopAt(x.value);
    const air = Math.sin(Math.PI * h);
    return {
      transform: [
        { translateX: x.value },
        { translateY: -hop * air },
        // Nose up on take-off, down on landing.
        { rotate: `${side.value * heading.value * -8 * Math.cos(Math.PI * h)}deg` },
        { scaleX: 2 - squash.value },
        { scaleY: squash.value },
      ],
    };
  });
  const front = useAnimatedStyle(() => ({ opacity: 1 - side.value }));
  // Crouched near the ground, stretched out in the air.
  const crouch = useAnimatedStyle(() => {
    const h = hopAt(x.value);
    return { opacity: side.value * (h > 0.12 && h < 0.88 ? 0 : 1), transform: [{ scaleX: heading.value }] };
  });
  const leap = useAnimatedStyle(() => {
    const h = hopAt(x.value);
    return { opacity: side.value * (h > 0.12 && h < 0.88 ? 1 : 0), transform: [{ scaleX: heading.value }] };
  });
  const ground = useAnimatedStyle(() => {
    const air = Math.sin(Math.PI * hopAt(x.value));
    return {
      opacity: (1 - Math.min(1, Math.abs(x.value) / distance)) * (1 - 0.5 * air),
      transform: [{ translateX: x.value }, { scaleX: (2 - squash.value) * (1 - 0.35 * air) }],
    };
  });

  return (
    <View style={{ width: box, height: box }} className="items-center justify-center">
      <Animated.View style={[{ position: "absolute", bottom: box * 0.06, width: box * 0.58, height: 10 }, ground]}>
        <View className="h-full w-full rounded-full bg-ink/10" />
      </Animated.View>
      <Animated.View style={[{ width: box, height: box, transformOrigin: "50% 90%" }, body]}>
        <Animated.View style={[{ position: "absolute" }, front]}>
          <Mascot mood={SLIDES[index].mood} size={MASCOT_SIZE} shadow={false} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute" }, crouch]} pointerEvents="none">
          <MascotSide phase="crouch" size={MASCOT_SIZE} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute" }, leap]} pointerEvents="none">
          <MascotSide phase="leap" size={MASCOT_SIZE} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Each text line rises in a moment after the one above it. */
const rise = (order: number) => FadeInDown.delay(380 + order * 90).duration(420).easing(Easing.out(Easing.cubic));

/** How far (px) or how fast a horizontal drag must go to count as a swipe. */
const SWIPE_DISTANCE = 50;
const SWIPE_SPEED = 0.4;

function Intro({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [enterDir, setEnterDir] = useState<Dir>(1);
  const [leaving, setLeaving] = useState<Dir | null>(null);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  const onLeft = useCallback((dir: Dir) => {
    setLeaving(null);
    setEnterDir(dir);
    setIndex((i) => Math.max(0, Math.min(SLIDES.length - 1, i + dir)));
  }, []);

  /** Next on the last slide finishes the intro; back on the first does nothing. */
  const go = useCallback(
    (dir: Dir) => {
      if (leaving) return;
      if (dir === 1 && last) onDone();
      else if (dir === -1 && index === 0) return;
      else setLeaving(dir);
    },
    [leaving, last, index, onDone],
  );

  // Swipe left for the next slide, right for the previous one. Only clearly sideways drags
  // are taken, so a vertical scroll on a small phone still works.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_e, g) => {
          if (g.dx < -SWIPE_DISTANCE || g.vx < -SWIPE_SPEED) go(1);
          else if (g.dx > SWIPE_DISTANCE || g.vx > SWIPE_SPEED) go(-1);
        },
      }),
    [go],
  );

  return (
    <Screen tone="paper"
      width="auth"
      footer={
        <View className="gap-4">
          <Dots index={index} />
          <Button label={last ? "Get started" : "Next"} onPress={() => go(1)} disabled={!!leaving} />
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
      {/* Reanimated's Animated.View ignores NativeWind classes, so plain Views do the layout.
          key: the text of each slide animates in fresh. */}
      <View
        {...swipe.panHandlers}
        className="flex-1 items-center justify-center gap-6 overflow-hidden py-6"
        accessibilityHint="Swipe left or right to move between slides"
      >
        <HoppingMascot index={index} enterDir={enterDir} leaving={leaving} onLeft={onLeft} />
        <Animated.View key={index} exiting={FadeOut.duration(140)} style={{ alignItems: "center", gap: 10 }}>
          <Animated.View entering={rise(0)}>
            <View className="rounded-full bg-field px-3 py-1">
              <Text className="font-medium text-xs text-muted">{slide.badge}</Text>
            </View>
          </Animated.View>
          <Animated.View entering={rise(1)}>
            <Text className="text-center font-bold text-title text-ink">{slide.title}</Text>
          </Animated.View>
          <Animated.View entering={rise(2)}>
            <Text className="max-w-xs text-center font-regular text-base text-muted">{slide.body}</Text>
          </Animated.View>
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
    <Screen tone="paper"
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
          <Animated.View entering={FadeInUp.springify().damping(13).stiffness(140)}>
            <Mascot mood="wave" size={96} />
          </Animated.View>
          <Text className="font-bold text-title text-ink">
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

// Remembered for this app run: if Welcome mounts again (for example when Google sends the
// student back into the app), it opens on sign-in instead of the first slide.
let introSeen = false;

export default function Welcome() {
  const [signIn, setSignIn] = useState(introSeen);
  return signIn ? (
    <SignIn />
  ) : (
    <Intro
      onDone={() => {
        introSeen = true;
        setSignIn(true);
      }}
    />
  );
}
