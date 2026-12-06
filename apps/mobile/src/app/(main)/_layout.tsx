// Floating dark pill tab bar (PRD 9.1). As in the Stitch tab bars, the active tab shows its
// label: it grows into a lime pill with icon + name; the others are icons only.
import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
// SDK 58 bundles React Navigation inside expo-router; this is where the tab bar type lives.
import type { BottomTabBarProps } from "expo-router/build/layouts/Tabs";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBreakpoint } from "@/components/layout";
import type { IconName } from "@/components/ui";
import { useProfile } from "@/lib/profile";
import { supabase } from "@/lib/supabase";
import { refreshMyPlan } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

const TABS: Record<string, { label: string; icon: IconName; activeIcon: IconName }> = {
  home: { label: "Home", icon: "home-outline", activeIcon: "home" },
  practice: { label: "Practice", icon: "grid-outline", activeIcon: "grid" },
  progress: { label: "Progress", icon: "stats-chart-outline", activeIcon: "stats-chart" },
  profile: { label: "Profile", icon: "person-outline", activeIcon: "person" },
};

function PillTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View className="absolute left-0 right-0 items-center" style={{ bottom: Math.max(insets.bottom, 12) }}>
      <View className="flex-row gap-1 rounded-full border-2 border-white/10 bg-charcoal p-1.5" accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: focused }}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              className={`h-14 flex-row items-center justify-center gap-2 rounded-full ${
                focused ? "bg-lime px-5" : "w-14"
              }`}
            >
              <Ionicons
                name={focused ? tab.activeIcon : tab.icon}
                size={22}
                color={focused ? brand.charcoal : "#FFFFFF"}
              />
              {focused ? <Text className="font-bold text-sm text-charcoal">{tab.label}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Desktop web (1024px+): a left sidebar with labels instead of the floating pill. */
function SideBar({ state, navigateToTab }: BottomTabBarProps) {
  const { data: profile } = useProfile();
  const email = useAuthStore((s) => s.session?.user.email);
  return (
    <View className="w-64 justify-between border-r border-line bg-card px-4 py-6" accessibilityRole="tablist">
      <View className="gap-8">
        <View className="flex-row items-center gap-2 px-2">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-lime">
            <Ionicons name="school" size={20} color={brand.charcoal} />
          </View>
          <Text className="font-bold text-base text-ink">IELTS Prep Engine</Text>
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
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: focused }}
                onPress={() => {
                  if (!focused) navigateToTab(route.key);
                }}
                className={cn(
                  "h-11 flex-row items-center gap-3 rounded-xl px-3 transition-colors",
                  focused ? "bg-lime" : "cursor-pointer hover:bg-field",
                )}
              >
                <IconFor tab={tab} focused={focused} />
                <Text className={cn("font-semibold text-sm", focused ? "text-charcoal" : "text-ink")}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View className="flex-row items-center gap-3 rounded-xl bg-field p-3">
        <View className="h-9 w-9 items-center justify-center rounded-full bg-lime">
          <Text className="font-bold text-sm text-charcoal">{(profile?.full_name ?? "?").charAt(0).toUpperCase()}</Text>
        </View>
        <View className="flex-1">
          <Text className="font-semibold text-sm text-ink" numberOfLines={1}>
            {profile?.full_name ?? "Student"}
          </Text>
          <Text className="font-regular text-xs text-muted" numberOfLines={1}>
            {email}
          </Text>
        </View>
      </View>
    </View>
  );
}

function IconFor({ tab, focused }: { tab: (typeof TABS)[string]; focused: boolean }) {
  const { colors } = useAppTheme();
  return <Ionicons name={focused ? tab.activeIcon : tab.icon} size={20} color={focused ? brand.charcoal : colors.ink} />;
}

/** Once per app start: expire an old Pro plan and keep the streak day in the user's timezone. */
function useSessionUpkeep() {
  const userId = useAuthStore((s) => s.session?.user.id);
  useEffect(() => {
    if (!userId) return;
    void refreshMyPlan();
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timezone) void supabase.from("users").update({ timezone }).eq("id", userId);
  }, [userId]);
}

export default function MainLayout() {
  const { isDesktop } = useBreakpoint();
  useSessionUpkeep();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "transparent" },
        tabBarPosition: isDesktop ? "left" : "bottom",
      }}
      tabBar={(props) => (isDesktop ? <SideBar {...props} /> : <PillTabBar {...props} />)}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen name="practice" options={{ title: "Practice" }} />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
