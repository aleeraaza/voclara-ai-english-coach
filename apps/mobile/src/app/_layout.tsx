import "../../global.css";
import "@/i18n";

import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from "@expo-google-fonts/outfit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { vars } from "nativewind";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AnimatedSplash } from "@/components/AnimatedSplash";
import { withCrashReports } from "@/lib/crash";
import { useOutboxSync } from "@/lib/offline";
import { useProfile } from "@/lib/profile";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { useAuthStore, useIsGuest } from "@/store/useAuthStore";
import { themeVars } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

void SplashScreen.preventAutoHideAsync();
// One splash: the native one stays until the app is ready, then fades out.
SplashScreen.setOptions({ duration: 250, fade: true });

// The app is light-only, so the theme variables never change.
const themeStyle = vars(themeVars());

// Expo Router takes the default export as the root layout.
export default withCrashReports(RootLayout);

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

function RootLayout() {
  const [fontsLoaded] = useFonts({ Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold });
  useAuthListener();

  return (
    <SafeAreaProvider>
      {/* Tracks the keyboard so KeyboardScroll can keep the focused field visible. */}
      <KeyboardProvider>
        <QueryClientProvider client={queryClient}>
          {/* Theme colours for every className below come from these variables. */}
          <View style={[{ flex: 1 }, themeStyle]}>{fontsLoaded ? <AppNavigator /> : null}</View>
        </QueryClientProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}

/** Keeps the auth store in sync with Supabase. */
function useAuthListener() {
  const setSession = useAuthStore((s) => s.setSession);
  const setInitialized = useAuthStore((s) => s.setInitialized);
  const setRecovering = useAuthStore((s) => s.setRecovering);

  useEffect(() => {
    if (!supabaseConfigured) {
      setInitialized();
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitialized();
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (event === "SIGNED_OUT") {
        setRecovering(false);
        queryClient.clear();
      }
    });
    return () => data.subscription.unsubscribe();
  }, [setSession, setInitialized, setRecovering]);
}

function AppNavigator() {
  const { colors } = useAppTheme();
  const session = useAuthStore((s) => s.session);
  const initialized = useAuthStore((s) => s.initialized);
  const recovering = useAuthStore((s) => s.recovering);
  const guest = useIsGuest();
  const profile = useProfile();
  // Answers saved offline are sent for marking when the app is online again.
  useOutboxSync(!!session);

  const signedIn = !!session;
  const profileReady = !signedIn || profile.isSuccess || profile.isError;
  const ready = initialized && profileReady;

  // The guards only change once the session AND its profile have settled. While a new
  // session's profile loads (just after "Get Started" or logging in) the last settled
  // guards stay, so the current screen stays put. Never unmount the Stack after it has
  // mounted: Expo Router keeps queued navigation for it, and remounting it mid-change
  // leaves a blank screen and an endless "ROUTE_NAMES_CHANGED was not handled" loop.
  const [guards, setGuards] = useState<Guards | null>(null);
  if (ready) {
    const next: Guards = { signedIn, recovering, guest, onboarded: !!profile.data?.onboarded_at };
    if (!sameGuards(guards, next)) setGuards(next);
  }

  // The native splash stays up until the guards have settled, so the first screen the
  // student sees is the right one (no flash of the wrong page).
  const settled = !!guards;
  useEffect(() => {
    if (settled) void SplashScreen.hideAsync();
  }, [settled]);

  if (!supabaseConfigured) return <MissingConfig />;

  // The web's stand-in for the native splash (null on phones). It stays the second child
  // in both returns so it never remounts.
  const splash = <AnimatedSplash ready={!!guards} />;
  if (!guards) return <>{null}{splash}</>;

  const navTheme = {
    ...DefaultTheme,
    colors: { ...DefaultTheme.colors, background: colors.surface, card: colors.card, text: colors.ink, border: colors.line },
  };

  return (
    <>
    <ThemeProvider value={navTheme}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }}>
        <Stack.Screen name="index" />
        {/* Public pages, open whatever the session: Google Play links to them on the web. */}
        <Stack.Screen name="privacy" />
        <Stack.Screen name="terms" />
        <Stack.Screen name="delete-data" />
        <Stack.Protected guard={__DEV__}>
          <Stack.Screen name="mascot-lab" />
        </Stack.Protected>
        <Stack.Protected guard={!guards.signedIn}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={guards.signedIn && guards.recovering}>
          <Stack.Screen name="new-password" />
        </Stack.Protected>
        <Stack.Protected guard={guards.signedIn && !guards.recovering && !guards.onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={guards.signedIn && !guards.recovering && guards.onboarded}>
          <Stack.Screen name="(main)" />
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        {/* Guests ("Get Started" without an account) can attach an email or Google. */}
        <Stack.Protected guard={guards.signedIn && !guards.recovering && guards.onboarded && guards.guest}>
          <Stack.Screen name="save-progress" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
    {splash}
    </>
  );
}

type Guards = { signedIn: boolean; recovering: boolean; guest: boolean; onboarded: boolean };

const sameGuards = (a: Guards | null, b: Guards) =>
  !!a && a.signedIn === b.signedIn && a.recovering === b.recovering && a.guest === b.guest && a.onboarded === b.onboarded;

function MissingConfig() {
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-surface px-8">
      <Text className="font-bold text-xl text-ink">Supabase isn&apos;t set up yet</Text>
      <Text className="text-center font-regular text-base text-muted">
        Copy apps/mobile/.env.example to apps/mobile/.env.local, fill in EXPO_PUBLIC_SUPABASE_URL and
        EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart Expo.
      </Text>
    </View>
  );
}
