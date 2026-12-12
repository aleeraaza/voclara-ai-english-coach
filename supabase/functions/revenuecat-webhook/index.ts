// POST /functions/v1/revenuecat-webhook
// RevenueCat sends Google Play purchase events here (set the Authorization header value in
// the RevenueCat dashboard to the REVENUECAT_WEBHOOK_SECRET secret). The app's RevenueCat
// app_user_id is the Supabase user id. Store product ids must contain "month", "quarter",
// "speaking_pack" or "examiner_review" so they map to a product below.
import { adminClient, HttpError, json, requireEnv, serve } from "../_shared/http.ts";

export function productFor(storeProductId: string): "pro_month" | "pro_quarter" | "speaking_pack_10" | "examiner_review" | null {
  const id = storeProductId.toLowerCase();
  if (id.includes("examiner_review")) return "examiner_review";
  if (id.includes("speaking_pack")) return "speaking_pack_10";
  if (id.includes("quarter") || id.includes("3month") || id.includes("three_month")) return "pro_quarter";
  if (id.includes("month")) return "pro_month";
  return null;
}

const GRANT_EVENTS = new Set(["INITIAL_PURCHASE", "RENEWAL", "NON_RENEWING_PURCHASE", "PRODUCT_CHANGE", "UNCANCELLATION"]);
const REVOKE_EVENTS = new Set(["EXPIRATION", "REFUND"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

serve(async (req) => {
  if (req.headers.get("Authorization") !== `Bearer ${requireEnv("REVENUECAT_WEBHOOK_SECRET")}`) {
    throw new HttpError(401, "unauthorized", "Bad webhook secret.");
  }
  const body = await req.json().catch(() => null);
  const event = body?.event;
  const userId: string = event?.app_user_id ?? "";
  if (!event?.type || !UUID.test(userId)) return json({ ignored: "no user" });
  const product = productFor(String(event.product_id ?? ""));
  if (!product) return json({ ignored: "unknown product" });

  const db = adminClient();
  // One purchase = one transaction id; RevenueCat retries deliver the same id.
  const external = String(event.transaction_id ?? event.id ?? "");
  if (GRANT_EVENTS.has(event.type)) {
    const { data, error } = await db.rpc("grant_product", {
      p_user: userId,
      p_product: product,
      p_source: "revenuecat",
      p_external: external,
    });
    if (error) throw error;
    return json({ granted: data });
  }
  if (REVOKE_EVENTS.has(event.type) && event.original_transaction_id) {
    const { error } = await db.rpc("revoke_product", {
      p_user: userId,
      p_source: "revenuecat",
      p_external: String(event.transaction_id ?? event.original_transaction_id),
    });
    if (error) throw error;
    return json({ revoked: true });
  }
  return json({ ignored: event.type });
});
