// Responsive layout: phones get the full-width mobile design; tablets and desktop web
// get centred, width-limited content so forms and cards never stretch edge to edge.
import Ionicons from "@expo/vector-icons/Ionicons";
import { Children, type ReactNode } from "react";
import { Text, useWindowDimensions, View } from "react-native";

import { cn } from "@/lib/utils";

import { Mascot } from "./Mascot";
import { APP_NAME } from "@/lib/brand";

export const BREAKPOINTS = { tablet: 768, desktop: 1024 } as const;

export function useBreakpoint() {
  const { width } = useWindowDimensions();
  return {
    width,
    isTablet: width >= BREAKPOINTS.tablet,
    isDesktop: width >= BREAKPOINTS.desktop,
  };
}

/**
 * How wide a screen's content may get.
 * auth: sign-in forms (448px), with a brand panel beside them on desktop.
 * form: onboarding and other single-column flows (576px).
 * wide: tab screens (1024px).
 */
export type ScreenWidth = "auth" | "form" | "wide";

export const maxWidthClass: Record<ScreenWidth, string> = {
  auth: "max-w-md",
  form: "max-w-xl",
  wide: "max-w-5xl",
};

/** Centres children and caps their width. */
export function Container({ width, children, className }: { width: ScreenWidth; children: ReactNode; className?: string }) {
  return <View className={cn("w-full self-center", maxWidthClass[width], className)}>{children}</View>;
}

const BENEFITS: { icon: "create" | "mic" | "analytics"; text: string }[] = [
  { icon: "create", text: "Essays marked on all four criteria, line by line" },
  { icon: "mic", text: "Speaking practice with fluency and pronunciation scores" },
  { icon: "analytics", text: "A daily plan built from your weakest skills" },
];

/** Left half of the desktop sign-in layout: brand, mascot and what the app does. */
/**
 * Equal-width columns, filled row by row (2 per row by default). Use this for card grids
 * instead of `flex-wrap` with percentage widths: Android's layout engine measures those
 * wrong, so the cards stretch very tall and the content below draws on top of them.
 */
export function Grid({ columns = 2, children }: { columns?: number; children: ReactNode }) {
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View className="gap-3">
      {rows.map((row, r) => (
        <View key={r} className="flex-row gap-3">
          {Array.from({ length: columns }, (_, c) => (
            // Empty cells keep a short last row's cards the same width as the rest.
            <View key={c} className="flex-1">
              {row[c] ?? null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function BrandPanel() {
  return (
    <View className="flex-1 justify-between bg-charcoal p-12">
      <View className="flex-row items-center gap-2">
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-brand-soft">
          <Ionicons name="school" size={20} color="#242424" />
        </View>
        <Text className="font-bold text-lg text-white">{APP_NAME}</Text>
      </View>

      <View className="max-w-md gap-8">
        <Mascot mood="wave" size={120} glow />
        <View className="gap-3">
          <Text className="font-bold text-4xl leading-tight text-white">Hit your target band, one day at a time.</Text>
          <Text className="font-regular text-lg text-white/70">
            AI examiner feedback for Writing and Speaking, plus targeted daily drills.
          </Text>
        </View>
        <View className="gap-4">
          {BENEFITS.map((b) => (
            <View key={b.text} className="flex-row items-center gap-3">
              <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-soft">
                <Ionicons name={b.icon} size={18} color="#BCEB5B" />
              </View>
              <Text className="flex-1 font-medium text-base text-white/90">{b.text}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text className="font-regular text-xs text-white/50">
        IELTS-style practice. Not affiliated with IELTS, the British Council or IDP.
      </Text>
    </View>
  );
}
