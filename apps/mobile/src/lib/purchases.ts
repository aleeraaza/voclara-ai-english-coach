// Store purchases (PREMIUM_PLAN.md 2.3). Google Play billing goes through RevenueCat:
// - The app's RevenueCat app_user_id is the Supabase user id, so the revenuecat-webhook
//   Edge Function can turn that account Pro (the app never writes plan_status itself).
// - Prices come from Google Play in the buyer's own currency (package.product.priceString).
// - The 3-day trial is set on the base plans in Play Console; the app only reads it.
// It is on when EXPO_PUBLIC_REVENUECAT_ANDROID_KEY is set (RevenueCat's public SDK key,
// made to ship inside apps) and the app runs as a native Android build. Web, iOS (for now)
// and Expo Go fall back to access keys bought on the web.
import { Platform } from "react-native";
import Purchases, { type PurchasesPackage } from "react-native-purchases";

export type PlanId = "pro_quarter" | "pro_month";

const ANDROID_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? "";

export const storeBillingEnabled = Platform.OS === "android" && ANDROID_KEY !== "";

/** Where students buy access keys. Set EXPO_PUBLIC_ACCESS_KEY_URL to your payment page. */
export const accessKeyUrl = process.env.EXPO_PUBLIC_ACCESS_KEY_URL || "";

/** Same matching as productFor() in the revenuecat-webhook function. */
export function planFor(productId: string): PlanId | null {
  const id = productId.toLowerCase();
  if (id.includes("speaking_pack")) return null;
  if (id.includes("quarter") || id.includes("3month") || id.includes("three_month")) return "pro_quarter";
  if (id.includes("month")) return "pro_month";
  return null;
}

let configuredFor: string | null = null;

/** Call once a user is signed in (and again if the user changes). Safe to call often. */
export async function startPurchases(userId: string): Promise<void> {
  if (!storeBillingEnabled || configuredFor === userId) return;
  if (configuredFor === null) Purchases.configure({ apiKey: ANDROID_KEY, appUserID: userId });
  else await Purchases.logIn(userId);
  configuredFor = userId;
}

export interface StorePlan {
  plan: PlanId;
  /** The price in the buyer's currency, from Google Play ("$9.99", "€8,99", "Rs 2,500"). */
  price: string;
  /** True when this plan starts with a free trial for this buyer. */
  trial: boolean;
  pkg: PurchasesPackage;
}

/** The plans on sale in the current RevenueCat offering, by our plan ids. */
export async function loadStorePlans(): Promise<Partial<Record<PlanId, StorePlan>>> {
  if (!storeBillingEnabled || configuredFor === null) return {};
  const offerings = await Purchases.getOfferings();
  const out: Partial<Record<PlanId, StorePlan>> = {};
  for (const pkg of offerings.current?.availablePackages ?? []) {
    const plan = planFor(pkg.product.identifier);
    if (!plan || out[plan]) continue;
    const trial = !!pkg.product.defaultOption?.freePhase || !!pkg.product.introPrice;
    out[plan] = { plan, price: pkg.product.priceString, trial, pkg };
  }
  return out;
}

export type BuyResult = "bought" | "cancelled";

/** Opens Google Play's purchase sheet. Throws on real errors; "cancelled" if they backed out. */
export async function buy(plan: StorePlan): Promise<BuyResult> {
  try {
    await Purchases.purchasePackage(plan.pkg);
    return "bought";
  } catch (e) {
    if ((e as { userCancelled?: boolean | null }).userCancelled) return "cancelled";
    throw e;
  }
}

/** Re-links an earlier Play purchase to this account (new phone, reinstall). */
export async function restore(): Promise<void> {
  if (storeBillingEnabled && configuredFor !== null) await Purchases.restorePurchases();
}
