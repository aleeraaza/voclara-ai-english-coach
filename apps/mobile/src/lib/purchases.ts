// Store purchases (PRD 6.1). Google Play billing goes through RevenueCat, which needs a Play
// Console app, a RevenueCat project and a native (EAS) build, so it is switched on later by
// setting EXPO_PUBLIC_REVENUECAT_ANDROID_KEY and adding react-native-purchases. Until then the
// paywall takes access keys bought on the web (per-country checkouts, only where needed).
export type PlanId = "pro_quarter" | "pro_month";
export type Currency = "PKR" | "INR";

export const PRICES: Record<Currency, Record<PlanId, string>> = {
  PKR: { pro_quarter: "PKR 3,500", pro_month: "PKR 1,800" },
  INR: { pro_quarter: "INR 999", pro_month: "INR 499" },
};

export const storeBillingEnabled = !!process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;

/** Where students buy access keys. Set EXPO_PUBLIC_ACCESS_KEY_URL to your payment page. */
export const accessKeyUrl = process.env.EXPO_PUBLIC_ACCESS_KEY_URL || "";
