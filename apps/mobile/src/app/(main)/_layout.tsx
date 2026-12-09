// Tab navigation in the Bento design: a floating white pill with icon + label, the
// active tab in Pip blue. Profile is not a tab: it opens from the avatar on Today.
// The Learn tab joins when the lessons land (PREMIUM_PLAN.md Phase 3).
// Desktop web (1024px+) gets a left sidebar instead.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Tabs } from "expo-router";
// SDK 58 bundles React Navigation inside expo-router; this is where the tab bar type lives.
import type { BottomTabBarProps } from "expo-router/build/layouts/Tabs";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBreakpoint } from "@/components/layout";
import { Mascot } from "@/components/Mascot";
import type { IconName } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";
import { useProfile } from "@/lib/profile";
import { supabase } from "@/lib/supabase";
import { startPurchases } from "@/lib/purchases";
import { refreshMyPlan } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

const TABS: Record<string, { label: "tabs.today" | "tabs.learn" | "tabs.practice" | "tabs.progress"; icon: IconName; activeIcon: IconName }> = {
  home: { label: "tabs.today", icon: "home-outline", activeIcon: "home" },
  learn: { label: "tabs.learn", icon: "school-outline", activeIcon: "school" },
  practice: { label: "tabs.practice", icon: "disc-outline", activeIcon: "disc" },
  progress: { label: "tabs.progress", icon: "stats-chart-outline", activeIcon: "stats-chart" },
};

function BottomBar({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  // Profile is a page of its own (with a back button), so the bar steps aside there.
  if (!TABS[state.routes[state.index]?.name ?? ""]) return null;
  return (
    // Floats over the page: the screens leave room for it at the bottom.
    <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0 px-4" style={{ paddingBottom: Math.max(insets.bottom, 12) + 4 }}>
      <View
        className="h-16 flex-row items-center rounded-card bg-card"
        style={{ shadowColor: brand.shade, shadowOpacity: 0.08, shadowRadius: 20, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}
        accessibilityRole="tablist"
      >
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={t(tab.label)}
              accessibilityState={{ selected: focused }}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              className="h-full flex-1 items-center justify-center gap-0.5"
            >
              <Ionicons name={focused ? tab.activeIcon : tab.icon} size={22} color={focused ? brand.blue : colors.muted} />
              <Text className={cn("text-[11px]", focused ? "font-bold text-brand-text" : "font-medium text-muted")}>{t(tab.label)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Desktop web (1024px+): a left sidebar with labels instead of the floating pill. */
function SideBar({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const { data: profile } = useProfile();
  const email = useAuthStore((s) => s.session?.user.email);
  const { colors } = useAppTheme();
  return (
    <View className="w-64 justify-between bg-card px-4 py-6" accessibilityRole="tablist">
      <View className="gap-8">
        <View className="flex-row items-center gap-1 px-1">
          <Mascot mood="idle" size={28} still shadow={false} />
          <Text className="font-bold text-base text-ink">{APP_NAME}</Text>
        </View>
        <View className="gap-1">
          {state.routes.map((route, index) => {
            const tab = TABS[route.name];
            if (!tab) return null;
            const focused = state.index === index;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={t(tab.label)}
                accessibilityState={{ selected: focused }}
                onPress={() => {
                  if (!focused) navigateToTab(route.key);
                }}
                className={cn(
                  "h-11 flex-row items-center gap-3 rounded-field px-3 transition-colors",
                  focused ? "bg-brand-soft" : "cursor-pointer hover:bg-field",
                )}
              >
                <Ionicons name={focused ? tab.activeIcon : tab.icon} size={20} color={focused ? brand.blueText : colors.ink} />
                <Text className={cn("font-semibold text-sm", focused ? "text-brand-text" : "text-ink")}>{t(tab.label)}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Pressable
        onPress={() => router.push("/profile")}
        accessibilityRole="button"
        accessibilityLabel={t("tabs.profileAndSettings")}
        className="cursor-pointer flex-row items-center gap-3 rounded-field bg-field p-3 hover:opacity-90"
      >
        <View className="h-9 w-9 items-center justify-center rounded-full bg-card">
          <Text className="font-bold text-sm text-ink">{(profile?.full_name ?? "?").charAt(0).toUpperCase()}</Text>
        </View>
        <View className="flex-1">
          <Text className="font-semibold text-sm text-ink" numberOfLines={1}>
            {profile?.full_name ?? t("common.student")}
          </Text>
          <Text className="font-regular text-xs text-muted" numberOfLines={1}>
            {email}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

/** Once per app start: expire an old Pro plan and keep the streak day in the user's timezone. */
function useSessionUpkeep() {
  const userId = useAuthStore((s) => s.session?.user.id);
  useEffect(() => {
    if (!userId) return;
    void refreshMyPlan();
    // Google Play billing knows this account by its Supabase id (lib/purchases.ts).
    void startPurchases(userId).catch(() => undefined);
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timezone) void supabase.from("users").update({ timezone }).eq("id", userId);
  }, [userId]);
}

export default function MainLayout() {
  const { t } = useTranslation();
  const { isDesktop } = useBreakpoint();
  useSessionUpkeep();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "transparent" },
        tabBarPosition: isDesktop ? "left" : "bottom",
      }}
      tabBar={(props) => (isDesktop ? <SideBar {...props} /> : <BottomBar {...props} />)}
    >
      <Tabs.Screen name="home" options={{ title: t("tabs.today") }} />
      <Tabs.Screen name="learn" options={{ title: t("tabs.learn") }} />
      <Tabs.Screen name="practice" options={{ title: t("tabs.practice") }} />
      <Tabs.Screen name="progress" options={{ title: t("tabs.progress") }} />
      {/* Reached from the avatar. Not `href: null`: expo-router 58 redirects hidden tabs to the
          first tab. Both bars above only draw the routes listed in TABS, so it stays off them. */}
      <Tabs.Screen name="profile" options={{ title: t("tabs.profile") }} />
    </Tabs>
  );
}
