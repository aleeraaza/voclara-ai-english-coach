// POST /functions/v1/delete-account   (the signed-in user's own token)
// Permanently deletes the caller's account: their speaking recordings, then the auth user,
// which cascades to every row they own. Works for guests too. Store subscriptions are not
// cancelled here; the app tells the user to cancel in Google Play.
import { removeUserAudio } from "../_shared/account.ts";
import { adminClient, json, requireUser, serve } from "../_shared/http.ts";

serve(async (req) => {
  const user = await requireUser(req);
  const db = adminClient();
  await removeUserAudio(db.storage.from("speaking-audio"), user.id);
  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) throw error;
  return json({ deleted: true });
});
