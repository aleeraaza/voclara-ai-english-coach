// Shared building blocks for every screen. Controls are built on the shadcn components
// for React Native (src/components/shadcn, React Native Reusables) so web gets shadcn's
// hover and focus states; layouts follow the Stitch designs and colours follow PRD 9.1
// through the Tailwind theme names.
import Ionicons from "@expo/vector-icons/Ionicons";
import { type ComponentProps, type ReactNode, type Ref, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, type TextInputInstance, type TextInputProps, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button as ShadButton } from "@/components/shadcn/button";
import { Card as ShadCard } from "@/components/shadcn/card";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Progress } from "@/components/shadcn/progress";
import { Separator } from "@/components/shadcn/separator";
import { Text as ShadText } from "@/components/shadcn/text";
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
}: {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  /** Set false on tab screens, where the floating nav bar handles the bottom. */
  bottomInset?: boolean;
  width?: ScreenWidth;
}) {
  const insets = useSafeAreaInsets();
  const { isTablet, isDesktop } = useBreakpoint();
  const split = width === "auth" && isDesktop;
  // On wide screens forms sit in the vertical middle instead of hugging the top.
  const centreVertically = isTablet && width !== "wide";

  const content = (
    <Container width={width} className={cn("flex-grow", centreVertically && "justify-center py-10")}>
      {children}
    </Container>
  );
  const body = scroll ? (
    <KeyboardScroll
      className="flex-1"
      contentContainerClassName={isTablet ? "px-8" : "px-5"}
      contentContainerStyle={{ paddingBottom: bottomInset ? 32 : isDesktop ? 48 : 120, flexGrow: 1 }}
    >
      {content}
      {footer && centreVertically ? <Container width={width} className="pb-10">{footer}</Container> : null}
    </KeyboardScroll>
  ) : (
    <View className={cn("flex-1", isTablet ? "px-8" : "px-5")}>{content}</View>
  );

  const page = (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      {body}
      {footer && !centreVertically ? (
        <View className="bg-surface px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <Container width={width}>{footer}</Container>
        </View>
      ) : null}
    </View>
  );

  if (!split) return page;
  return (
    <View className="flex-1 flex-row bg-surface">
      <View className="w-[44%] max-w-[640px]">
        <BrandPanel />
      </View>
      <View className="flex-1">{page}</View>
    </View>
  );
}

/** Round outlined icon button (back, close ...). */
export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      className="h-12 w-12 items-center justify-center rounded-full border-2 border-line bg-card active:opacity-70"
    >
      <Ionicons name={icon} size={22} color={colors.ink} />
    </Pressable>
  );
}

export function TopBar({ onBack, title, right }: { onBack?: () => void; title?: string; right?: ReactNode }) {
  return (
    <View className="h-16 flex-row items-center justify-between gap-3">
      <View className="flex-1 flex-row items-center gap-3">
        {onBack ? <IconButton icon="arrow-back" label="Back" onPress={onBack} /> : null}
        {title ? <Text className="font-bold text-lg text-ink">{title}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Big screen title with an optional line under it (tab screens, auth screens). */
export function PageTitle({ title, subtitle, center = false }: { title: string; subtitle?: ReactNode; center?: boolean }) {
  return (
    <View className={cx("gap-1.5", center && "items-center")}>
      <Text className={cx("font-bold text-3xl text-ink", center && "text-center")}>{title}</Text>
      {subtitle ? (
        <Text className={cx("font-regular text-base text-muted", center && "text-center")}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

/** Small uppercase heading above a group of cards. */
export function SectionLabel({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="font-bold text-xs uppercase tracking-wider text-muted">{label}</Text>
      {right}
    </View>
  );
}

type ButtonVariant = "primary" | "lime" | "outline" | "ghost";

/**
 * primary: #242424 in light mode, #BCEB5B in dark (PRD CTAs). lime: always #BCEB5B.
 * Solid buttons get a darker bottom edge, as in the Stitch designs.
 * Keep one primary/lime button per screen.
 */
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
  const shadVariant = { primary: "default", lime: "default", outline: "outline", ghost: "ghost" } as const;
  const box = {
    primary: "",
    lime: cn("bg-lime active:bg-lime/90", web("hover:bg-lime/90")),
    outline: "border-line bg-card",
    ghost: "",
  }[variant];
  const text = { primary: "text-on-inverse", lime: "text-charcoal", outline: "text-ink", ghost: "text-muted" }[variant];
  const fg = { primary: colors.onInverse, lime: brand.charcoal, outline: colors.ink, ghost: colors.muted }[variant];
  return (
    <ShadButton
      variant={shadVariant[variant]}
      onPress={onPress}
      disabled={inactive}
      accessibilityState={{ disabled: inactive, busy: loading }}
      className={cn("h-12 w-full rounded-full px-6 sm:h-12", box, web("cursor-pointer"))}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
      <ShadText className={cn("font-bold text-base", text)}>{label}</ShadText>
    </ShadButton>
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
          "font-bold text-sm",
          tone === "accent" ? "text-accent-text" : "text-muted",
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
            "h-12 rounded-field border-line bg-card font-regular text-base text-ink sm:h-12 md:text-base",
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

/** shadcn Card with the PRD's 24px corners. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <ShadCard className={cn("gap-0 rounded-card border-line bg-card p-5 py-5", className)}>{children}</ShadCard>;
}

export type Tone = "lime" | "orange" | "purple" | "neutral" | "danger" | "success";

export function Pill({ label, tone = "neutral", icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const box = {
    lime: "bg-lime",
    orange: "bg-orange",
    purple: "bg-purple",
    neutral: "bg-field",
    danger: "bg-danger",
    success: "bg-success",
  }[tone];
  const fg = tone === "lime" || tone === "orange" ? brand.charcoal : tone === "neutral" ? undefined : "#FFFFFF";
  const { colors } = useAppTheme();
  return (
    <View className={cx("flex-row items-center gap-1 self-start rounded-full px-3 py-1.5", box)}>
      {icon ? <Ionicons name={icon} size={14} color={fg ?? colors.ink} /> : null}
      <Text className="font-bold text-xs" style={{ color: fg ?? colors.ink }}>
        {label}
      </Text>
    </View>
  );
}

const softBox: Record<Tone, string> = {
  lime: "bg-lime/20",
  orange: "bg-orange/20",
  purple: "bg-purple/20",
  neutral: "bg-field",
  danger: "bg-danger/15",
  success: "bg-success/15",
};

/** Icon colour that reads on the soft tint of a tone, in both themes. */
function useToneInk(tone: Tone) {
  const { colors } = useAppTheme();
  return {
    lime: colors.limeText,
    orange: colors.accentText,
    purple: colors.purpleText,
    neutral: colors.ink,
    danger: brand.danger,
    success: brand.success,
  }[tone];
}

/** Round soft-tinted icon badge (stat tiles, list rows, tips). */
export function IconChip({ icon, tone = "neutral", size = 40 }: { icon: IconName; tone?: Tone; size?: number }) {
  const ink = useToneInk(tone);
  return (
    <View className={cx("items-center justify-center rounded-full", softBox[tone])} style={{ width: size, height: size }}>
      <Ionicons name={icon} size={size * 0.5} color={ink} />
    </View>
  );
}

/** Small soft label with tone-coloured text, e.g. "10 min" or "Soon" on a card. */
export function Tag({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  const ink = useToneInk(tone);
  return (
    <View className={cx("rounded-full px-2.5 py-0.5", softBox[tone])}>
      <Text className="font-bold text-xs" style={{ color: ink }}>
        {label}
      </Text>
    </View>
  );
}

/** One of the three tiles in a stats row (Home, Progress). */
export function StatTile({ icon, tone = "neutral", value, label }: { icon?: IconName; tone?: Tone; value: string; label: string }) {
  return (
    <View className="flex-1 items-center gap-1.5 rounded-card border-2 border-line bg-card px-2 py-3">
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

/** Outlined card that holds rows separated by lines (settings, history). */
export function ListCard({ children }: { children: ReactNode }) {
  return <View className="overflow-hidden rounded-card border-2 border-line bg-card">{children}</View>;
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
        <Text className={cx("font-medium text-base", danger ? "text-danger" : "text-ink")}>{title}</Text>
        {subtitle ? <Text className="font-regular text-sm text-muted">{subtitle}</Text> : null}
      </View>
      {right}
    </>
  );
  const box = cx("min-h-16 flex-row items-center gap-3 px-4 py-3", !last && "border-b-2 border-line");
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      className={cx(box, "active:opacity-70", web("cursor-pointer hover:bg-field"))}
    >
      {content}
    </Pressable>
  ) : (
    <View className={box}>{content}</View>
  );
}

/** Square outlined badge with an icon, used above auth screen titles. */
export function Emblem({ icon }: { icon: IconName }) {
  const { colors } = useAppTheme();
  return (
    <View className="h-16 w-16 items-center justify-center rounded-card border-2 border-line bg-card">
      <Ionicons name={icon} size={30} color={colors.limeText} />
    </View>
  );
}

/** Tappable choice card used in the onboarding wizard. */
export function SelectCard({
  label,
  sublabel,
  selected,
  onPress,
  icon,
}: {
  label: string;
  sublabel?: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={sublabel ? `${label}. ${sublabel}` : label}
      className={cx(
        "min-h-16 flex-row items-center gap-3 rounded-card border-2 px-4 py-3.5 active:opacity-80",
        selected ? "border-lime bg-lime/15" : "border-line bg-card",
        web(cn("cursor-pointer transition-colors", !selected && "hover:border-lime/60 hover:bg-lime/5")),
      )}
    >
      {icon ? <IconChip icon={icon} tone={selected ? "lime" : "neutral"} size={40} /> : null}
      <View className="flex-1">
        <Text className="font-bold text-base text-ink">{label}</Text>
        {sublabel ? <Text className="font-regular text-sm text-muted">{sublabel}</Text> : null}
      </View>
      {selected ? (
        <Ionicons name="checkmark-circle" size={26} color={colors.limeText} />
      ) : (
        <View className="h-6 w-6 rounded-full border-2 border-line" />
      )}
    </Pressable>
  );
}

export function ProgressBar({ value, tone = "lime" }: { value: number; tone?: "lime" | "orange" | "purple" }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  const fill = { lime: "bg-lime", orange: "bg-orange", purple: "bg-purple" }[tone];
  return <Progress value={pct} className="h-2.5 bg-field" indicatorClassName={cn("rounded-full", fill)} />;
}

/** One-line inline message, e.g. a form error. */
export function Notice({ text, tone = "danger" }: { text: string; tone?: "danger" | "success" }) {
  return (
    <View className={cx("rounded-field px-4 py-3", tone === "danger" ? "bg-danger/10" : "bg-success/10")}>
      <Text className={cx("font-medium text-sm", tone === "danger" ? "text-danger" : "text-success")}>{text}</Text>
    </View>
  );
}

export function Divider({ label }: { label: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <Separator className="flex-1 bg-line" />
      <Text className="font-medium text-xs uppercase tracking-wider text-muted">{label}</Text>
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
      className={cn("h-12 w-full gap-3 rounded-full border-line bg-card px-6 sm:h-12", web("cursor-pointer"))}
    >
      {loading ? <ActivityIndicator color={colors.ink} /> : <Ionicons name="logo-google" size={20} color={colors.ink} />}
      <ShadText className="font-semibold text-base text-ink">Continue with Google</ShadText>
    </ShadButton>
  );
}

/** Small print under auth forms. */
export function LegalNote({ text }: { text: string }) {
  return <Text className="px-2 text-center font-regular text-xs text-muted">{text}</Text>;
}
