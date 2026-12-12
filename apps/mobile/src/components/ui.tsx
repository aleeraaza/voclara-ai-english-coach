// Shared building blocks for every screen, in the "Bento" theme (PREMIUM_PLAN.md 1.2):
// a grey canvas with white tiles, one black pill for the next step, and Pip blue for
// "your focus". Controls are built on the shadcn components for React Native
// (src/components/shadcn) so web gets their hover and focus states.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { type ComponentProps, type ReactNode, type Ref, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, type TextInputInstance, type TextInputProps, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button as ShadButton } from "@/components/shadcn/button";
import { Card as ShadCard } from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Progress } from "@/components/shadcn/progress";
import { Separator } from "@/components/shadcn/separator";
import { Text as ShadText } from "@/components/shadcn/text";
import { usePressScale } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { brand } from "@/theme/tokens";
import { useAppTheme } from "@/theme/useAppTheme";

import { KeyboardScroll } from "./KeyboardScroll";
import { BrandPanel, Container, type ScreenWidth, useBreakpoint } from "./layout";

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** Kept for existing screens; same as `cn` from src/lib/utils. */
export const cx = cn;

const web = (classes: string) => (Platform.OS === "web" ? classes : "");

/**
 * Page background.
 * canvas: grey, for tabs and hubs, where white tiles sit on it.
 * paper: white "focus mode", for lessons, tests, auth and one-task screens.
 */
export type ScreenTone = "canvas" | "paper";

/**
 * Page wrapper: theme background, safe areas, optional scrolling and a pinned footer.
 * `width` caps and centres the content on tablets and desktop web; "auth" also shows the
 * brand panel beside the form on desktop.
 */
export function Screen({
  children,
  scroll = true,
  footer,
  bottomInset = true,
  width = "wide",
  tone = "canvas",
}: {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  /** Set false on tab screens, where the floating tab bar sits over the bottom. */
  bottomInset?: boolean;
  width?: ScreenWidth;
  tone?: ScreenTone;
}) {
  const insets = useSafeAreaInsets();
  const { isTablet, isDesktop } = useBreakpoint();
  const split = width === "auth" && isDesktop;
  // On wide screens forms sit in the vertical middle instead of hugging the top.
  const centreVertically = isTablet && width !== "wide";
  const bg = tone === "paper" ? "bg-paper" : "bg-surface";

  const content = (
    <Container width={width} className={cn("flex-grow", centreVertically && "justify-center py-10")}>
      {children}
    </Container>
  );
  const body = scroll ? (
    <KeyboardScroll
      className="flex-1"
      contentContainerClassName={isTablet ? "px-8" : "px-4"}
      // Tab screens leave room for the floating tab bar.
      contentContainerStyle={{ paddingBottom: bottomInset ? 32 : 112, flexGrow: 1 }}
    >
      {content}
      {footer && centreVertically ? <Container width={width} className="pb-10">{footer}</Container> : null}
    </KeyboardScroll>
  ) : (
    <View className={cn("flex-1", isTablet ? "px-8" : "px-4")}>{content}</View>
  );

  const page = (
    <View className={cn("flex-1", bg)} style={{ paddingTop: insets.top }}>
      {body}
      {footer && !centreVertically ? (
        <View className={cn("px-4 pt-3", bg)} style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <Container width={width}>{footer}</Container>
        </View>
      ) : null}
    </View>
  );

  if (!split) return page;
  return (
    <View className={cn("flex-1 flex-row", bg)}>
      <View className="w-[44%] max-w-[640px]">
        <BrandPanel />
      </View>
      <View className="flex-1">{page}</View>
    </View>
  );
}

/** Round icon button (back, close ...): a soft circle that reads on grey and on white. */
export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      className={cn("h-11 w-11 items-center justify-center rounded-full bg-ink/5 active:bg-ink/10", web("cursor-pointer hover:bg-ink/10"))}
    >
      <Ionicons name={icon} size={21} color={colors.ink} />
    </Pressable>
  );
}

export function TopBar({ onBack, title, right }: { onBack?: () => void; title?: string; right?: ReactNode }) {
  return (
    <View className="h-14 flex-row items-center justify-between gap-3">
      <View className="flex-1 flex-row items-center gap-3">
        {onBack ? <IconButton icon="chevron-back" label="Back" onPress={onBack} /> : null}
        {title ? <Text className="flex-1 font-semibold text-body text-ink" numberOfLines={1}>{title}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Big screen title with an optional line under it (tab screens, auth screens). */
export function PageTitle({ title, subtitle, center = false }: { title: string; subtitle?: ReactNode; center?: boolean }) {
  return (
    <View className={cx("gap-1", center && "items-center")}>
      <Text className={cx("font-bold text-title text-ink", center && "text-center")}>{title}</Text>
      {subtitle ? (
        <Text className={cx("font-regular text-body text-muted", center && "text-center")}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

/** Small heading above a group of tiles. */
export function SectionLabel({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between px-1">
      <Text className="font-semibold text-heading text-ink">{label}</Text>
      {right}
    </View>
  );
}

/**
 * primary: the black pill, for the one next step on a screen.
 * brand: the blue pill (Pip blue). "lime" is its old name and still works.
 * outline: white with a hairline. ghost: text only.
 */
type ButtonVariant = "primary" | "brand" | "lime" | "outline" | "ghost" | "danger";

export function Button({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
}) {
  const { colors } = useAppTheme();
  const inactive = disabled || loading;
  const v = variant === "lime" ? "brand" : variant;
  const shadVariant = { primary: "default", brand: "default", outline: "outline", ghost: "ghost", danger: "default" } as const;
  const box = {
    primary: "",
    brand: cn("bg-brand active:bg-brand/90", web("hover:bg-brand/90")),
    outline: "border-line bg-card",
    ghost: "",
    danger: cn("bg-danger-strong active:bg-danger-strong/90", web("hover:bg-danger-strong/90")),
  }[v];
  const text = { primary: "text-on-inverse", brand: "text-white", outline: "text-ink", ghost: "text-ink", danger: "text-white" }[v];
  const fg = { primary: colors.onInverse, brand: brand.white, outline: colors.ink, ghost: colors.ink, danger: brand.white }[v];
  const press = usePressScale();
  return (
    <Animated.View style={press.style}>
    <ShadButton
      variant={shadVariant[v]}
      onPress={onPress}
      {...press.handlers}
      disabled={inactive}
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      className={cn("h-[54px] w-full rounded-full px-6 shadow-none sm:h-[54px]", v === "ghost" && "h-11 sm:h-11", box, web("cursor-pointer"))}
    >
      {/* While busy the spinner replaces the label. The label fills the button and centres
          its text instead of shrinking to fit: on Android a label rendered after the first
          paint (e.g. once loading ends) was measured a little narrower than it draws, so
          "Start band check" wrapped inside its own box and got clipped. */}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
          <ShadText className={cn("font-semibold text-base", text, !icon && "flex-1 text-center")}>
            {label}
          </ShadText>
        </>
      )}
    </ShadButton>
    </Animated.View>
  );
}

/** Text-only action (Forgot password?, Resend ...). */
export function LinkButton({ label, onPress, tone = "accent" }: { label: string; onPress: () => void; tone?: "accent" | "muted" }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={10}
      className={cn("rounded-md active:opacity-60", web("cursor-pointer hover:opacity-80"))}
    >
      <Text
        className={cn(
          "font-semibold text-sm",
          tone === "accent" ? "text-brand-text" : "text-muted",
          web("underline-offset-4 hover:underline"),
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** What a TextField ref points at; use with useRef<FieldRef>(null) to move focus. */
export type FieldRef = TextInputInstance;

export function TextField({
  label,
  icon,
  error,
  secure = false,
  trailing,
  hint,
  ref,
  onReveal,
  ...input
}: TextInputProps & {
  ref?: Ref<FieldRef>;
  label?: string;
  icon?: IconName;
  error?: string | null;
  secure?: boolean;
  trailing?: ReactNode;
  hint?: string;
  /** Called when the show/hide password button flips (true = password visible). */
  onReveal?: (visible: boolean) => void;
}) {
  const { colors } = useAppTheme();
  const [hidden, setHidden] = useState(secure);
  const toggle = () => {
    setHidden(!hidden);
    onReveal?.(hidden);
  };
  return (
    <View className="gap-2">
      {label ? <Label className="font-semibold text-sm text-ink">{label}</Label> : null}
      {/* shadcn Input, with the icon and show/hide button laid over it. */}
      <View className="relative justify-center">
        {icon ? (
          <View className="absolute left-4 z-10" pointerEvents="none">
            <Ionicons name={icon} size={20} color={colors.muted} />
          </View>
        ) : null}
        <Input
          ref={ref}
          placeholderTextColor={colors.muted}
          secureTextEntry={hidden}
          autoCorrect={false}
          aria-invalid={!!error}
          className={cn(
            "h-[52px] rounded-field border-2 border-transparent bg-field font-regular text-base text-ink shadow-none focus:border-brand sm:h-[52px] md:text-base",
            icon ? "pl-12" : "pl-4",
            secure || trailing ? "pr-12" : "pr-4",
            error && "border-danger",
          )}
          {...input}
        />
        {secure ? (
          <Pressable
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
            hitSlop={10}
            className={cn("absolute right-4", web("cursor-pointer"))}
          >
            <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
        {trailing ? <View className="absolute right-4">{trailing}</View> : null}
      </View>
      {error ? (
        <Text className="font-regular text-sm text-danger">{error}</Text>
      ) : hint ? (
        <Text className="font-regular text-sm text-muted">{hint}</Text>
      ) : null}
    </View>
  );
}

type TileTone = "white" | "soft" | "brand" | "dark";
const tileBg: Record<TileTone, string> = { white: "bg-card", soft: "bg-field", brand: "bg-brand", dark: "bg-charcoal" };

/**
 * A Bento tile: white, radius 24, no border, no shadow.
 * soft: the grey tile used on white focus pages. brand: the blue focus tile.
 * dark: the black feature tile (mock test).
 */
export function Card({ children, className, tone = "white" }: { children: ReactNode; className?: string; tone?: TileTone }) {
  return <ShadCard className={cn("gap-0 rounded-card border-0 p-4 shadow-none", tileBg[tone], className)}>{children}</ShadCard>;
}

/** A Card you can tap (Home tiles, set lists). */
export function Tile({
  children,
  onPress,
  label,
  className,
  tone = "white",
}: {
  children: ReactNode;
  onPress: () => void;
  label: string;
  className?: string;
  tone?: TileTone;
}) {
  // The squeeze sits on a wrapper so the tile's own layout classes stay on the Pressable.
  const press = usePressScale(0.98);
  return (
    <Animated.View style={press.style}>
      <Pressable
        onPress={onPress}
        {...press.handlers}
        accessibilityRole="button"
        accessibilityLabel={label}
        className={cn("rounded-card p-4", tileBg[tone], web("cursor-pointer transition-opacity hover:opacity-90"), className)}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export type Tone = "lime" | "orange" | "purple" | "neutral" | "danger" | "success" | "brand";

/** Solid label. On blue tints the text is blue; on solid fills it is white. */
export function Pill({ label, tone = "neutral", icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const { colors } = useAppTheme();
  const box = {
    lime: "bg-brand-soft",
    brand: "bg-brand-soft",
    orange: "bg-marker",
    purple: "bg-brand",
    neutral: "bg-field",
    danger: "bg-danger",
    success: "bg-success",
  }[tone];
  const fg = {
    lime: brand.blueText,
    brand: brand.blueText,
    orange: brand.charcoal,
    purple: brand.white,
    neutral: colors.ink,
    danger: brand.white,
    success: brand.white,
  }[tone];
  return (
    <View className={cx("flex-row items-center gap-1 self-start rounded-full px-3 py-1.5", box)}>
      {icon ? <Ionicons name={icon} size={14} color={fg} /> : null}
      {/* One line: Android sometimes measures a short bold label too narrow and wraps it. */}
      <Text numberOfLines={1} className="font-semibold text-xs" style={{ color: fg }}>
        {label}
      </Text>
    </View>
  );
}

const softBox: Record<Tone, string> = {
  lime: "bg-brand-soft",
  brand: "bg-brand-soft",
  orange: "bg-orange-soft",
  purple: "bg-brand-soft",
  neutral: "bg-field",
  danger: "bg-danger-soft",
  success: "bg-success-soft",
};

/** Icon and text colour that reads on the soft tint of a tone. */
function useToneInk(tone: Tone) {
  const { colors } = useAppTheme();
  return {
    lime: brand.blueText,
    brand: brand.blueText,
    orange: brand.amberText,
    purple: brand.blueText,
    neutral: colors.ink,
    danger: brand.danger,
    success: brand.success,
  }[tone];
}

/** Soft-tinted rounded-square icon badge (tiles, list rows, tips). */
export function IconChip({ icon, tone = "neutral", size = 40 }: { icon: IconName; tone?: Tone; size?: number }) {
  const ink = useToneInk(tone);
  return (
    <View className={cx("items-center justify-center", softBox[tone])} style={{ width: size, height: size, borderRadius: size * 0.35 }}>
      <Ionicons name={icon} size={size * 0.48} color={ink} />
    </View>
  );
}

/** Small soft label with tone-coloured text, e.g. "10 min" or "Weak spot" on a tile. */
export function Tag({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  const ink = useToneInk(tone);
  return (
    <View className={cx("self-start rounded-full px-2.5 py-1", softBox[tone])}>
      <Text numberOfLines={1} className="font-medium text-xs" style={{ color: ink }}>
        {label}
      </Text>
    </View>
  );
}

/** A selectable chip in a filter row ("All", "New", "Done"). */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6 }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cx("h-9 justify-center rounded-full px-4", selected ? "bg-charcoal" : "bg-card", web("cursor-pointer"))}
    >
      <Text className={cx("font-medium text-sm", selected ? "text-white" : "text-ink")}>{label}</Text>
    </Pressable>
  );
}

/** Two to four equal options in a grey track (Academic | General Training). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View className="flex-row rounded-field bg-ink/5 p-1" accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            className={cx("h-10 flex-1 items-center justify-center rounded-[11px]", on && "bg-card", web("cursor-pointer"))}
          >
            <Text numberOfLines={1} className={cx("text-sm", on ? "font-semibold text-ink" : "font-medium text-muted")}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small number tile (Home, Progress). */
export function StatTile({ icon, tone = "neutral", value, label }: { icon?: IconName; tone?: Tone; value: string; label: string }) {
  return (
    <View className="flex-1 items-center gap-1 rounded-card bg-card px-2 py-3">
      {icon ? <IconChip icon={icon} tone={tone} size={36} /> : null}
      <Text className="font-bold text-lg text-ink" numberOfLines={1}>
        {value}
      </Text>
      <Text className="text-center font-medium text-xs text-muted" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** A white tile that holds rows separated by hairlines (settings, history). */
export function ListCard({ children }: { children: ReactNode }) {
  return <View className="overflow-hidden rounded-card bg-card">{children}</View>;
}

export function ListRow({
  icon,
  tone = "neutral",
  title,
  subtitle,
  right,
  onPress,
  last = false,
  danger = false,
}: {
  icon?: IconName;
  tone?: Tone;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
  danger?: boolean;
}) {
  const content = (
    <>
      {icon ? <IconChip icon={icon} tone={danger ? "danger" : tone} size={36} /> : null}
      <View className="flex-1">
        <Text className={cx("font-medium text-[15px]", danger ? "text-danger" : "text-ink")}>{title}</Text>
        {subtitle ? <Text className="mt-0.5 font-regular text-[13px] text-muted">{subtitle}</Text> : null}
      </View>
      {right}
    </>
  );
  const box = cx("min-h-[60px] flex-row items-center gap-3 px-4 py-3", !last && "border-b border-line");
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      className={cx(box, "active:bg-field", web("cursor-pointer hover:bg-field"))}
    >
      {content}
    </Pressable>
  ) : (
    <View className={box}>{content}</View>
  );
}

/** Rounded badge with an icon, used above auth screen titles. */
export function Emblem({ icon }: { icon: IconName }) {
  return (
    <View className="h-16 w-16 items-center justify-center rounded-card bg-brand-soft">
      <Ionicons name={icon} size={30} color={brand.blueText} />
    </View>
  );
}

/** Tappable choice card (onboarding, goal, paywall plans). */
export function SelectCard({
  label,
  sublabel,
  selected,
  onPress,
  icon,
  role = "radio",
}: {
  label: string;
  sublabel?: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
  /** "checkbox" for an on/off option that stands alone. */
  role?: "radio" | "checkbox";
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={sublabel ? `${label}. ${sublabel}` : label}
      className={cx(
        "min-h-14 flex-row items-center gap-3 rounded-option px-4 py-3 active:opacity-80",
        // Same border width both ways, so the content doesn't jump when chosen.
        selected ? "border-2 border-brand bg-brand-soft" : "border-2 border-line bg-card",
        web(cn("cursor-pointer transition-colors", !selected && "hover:border-muted")),
      )}
    >
      {icon ? <IconChip icon={icon} tone={selected ? "brand" : "neutral"} size={36} /> : null}
      <View className="flex-1">
        <Text className={cx("text-[15px]", selected ? "font-semibold text-brand-text" : "font-medium text-ink")}>{label}</Text>
        {sublabel ? <Text className="font-regular text-sm text-muted">{sublabel}</Text> : null}
      </View>
      {/* Radio: a thick blue ring when chosen. Checkbox: a filled square with a tick. */}
      {role === "checkbox" ? (
        <View className={cx("h-5 w-5 items-center justify-center rounded-md", selected ? "bg-brand" : "border-[1.5px] border-muted")}>
          {selected ? <Ionicons name="checkmark" size={14} color={brand.white} /> : null}
        </View>
      ) : (
        <View className={cx("h-5 w-5 rounded-full", selected ? "border-[6px] border-brand" : "border-[1.5px] border-muted")} />
      )}
    </Pressable>
  );
}

/** Thin progress bar. Blue by default; "ink" for neutral progress (step counters). */
export function ProgressBar({
  value,
  tone = "brand",
}: {
  value: number;
  tone?: "brand" | "ink" | "success" | "lime" | "orange" | "purple";
}) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  const fill = { brand: "bg-brand", lime: "bg-brand", purple: "bg-brand", ink: "bg-charcoal", orange: "bg-charcoal", success: "bg-success" }[tone];
  return <Progress value={pct} className="h-1.5 bg-ink/10" indicatorClassName={cn("rounded-full", fill)} />;
}

/** One-line inline message, e.g. a form error. */
export function Notice({ text, tone = "danger" }: { text: string; tone?: "danger" | "success" }) {
  return (
    <View className={cx("rounded-field px-4 py-3", tone === "danger" ? "bg-danger-soft" : "bg-success-soft")}>
      <Text className={cx("font-medium text-sm", tone === "danger" ? "text-danger" : "text-success")}>{text}</Text>
    </View>
  );
}

export function Divider({ label }: { label: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <Separator className="flex-1 bg-line" />
      <Text className="font-medium text-xs text-muted">{label}</Text>
      <Separator className="flex-1 bg-line" />
    </View>
  );
}

/** Live checklist item (password rules). */
export function CheckItem({ ok, label }: { ok: boolean; label: string }) {
  const { colors } = useAppTheme();
  return (
    <View className="flex-row items-center gap-2">
      <Ionicons name={ok ? "checkmark-circle" : "ellipse-outline"} size={18} color={ok ? brand.success : colors.muted} />
      <Text className={cx("font-regular text-sm", ok ? "text-ink" : "text-muted")}>{label}</Text>
    </View>
  );
}

export function GoogleButton({ onPress, loading }: { onPress: () => void; loading?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <ShadButton
      variant="outline"
      onPress={onPress}
      disabled={loading}
      className={cn("h-[54px] w-full gap-3 rounded-full border border-line bg-card px-6 shadow-none sm:h-[54px]", web("cursor-pointer"))}
    >
      {loading ? <ActivityIndicator color={colors.ink} /> : <Ionicons name="logo-google" size={20} color={colors.ink} />}
      <ShadText className="font-semibold text-base text-ink">Continue with Google</ShadText>
    </ShadButton>
  );
}

/** "By continuing you agree..." with tappable Terms and Privacy Policy (under sign-up forms). */
export function AgreeNote() {
  const link = (label: string, href: "/terms" | "/privacy") => (
    <Text accessibilityRole="link" onPress={() => router.push(href)} className="font-semibold text-xs text-ink underline">
      {label}
    </Text>
  );
  return (
    <Text className="px-2 text-center font-regular text-xs text-muted">
      IELTS-style practice. By continuing you agree to our {link("Terms", "/terms")} and {link("Privacy Policy", "/privacy")}.
    </Text>
  );
}
