// POST /functions/v1/cleanup-audio   (header: x-cron-secret: <CRON_SECRET>)
// Deletes speaking recordings older than 30 days (CLAUDE.md rule) and clears their links on
// attempts. Run it daily from a Supabase cron job; see README.
import { adminClient, HttpError, json, requireEnv, serve } from "../_shared/http.ts";

serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== requireEnv("CRON_SECRET")) {
    throw new HttpError(401, "unauthorized", "Bad cron secret.");
  }
  const db = adminClient();
  let removed = 0;
  for (let round = 0; round < 20; round++) {
    const { data: paths, error } = await db.rpc("old_speaking_audio", { p_limit: 500 });
    if (error) throw error;
    const list = (paths ?? []) as string[];
    if (list.length === 0) break;
    const { error: rmErr } = await db.storage.from("speaking-audio").remove(list);
    if (rmErr) throw rmErr;
    removed += list.length;
    if (list.length < 500) break;
  }
  const { error: forgetErr } = await db.rpc("forget_old_speaking_audio");
  if (forgetErr) throw forgetErr;
  return json({ removed });
});
