// End-to-end checks against the LOCAL Supabase stack with GRADER_PROVIDER=fake (free).
//   npx supabase start && npx supabase functions serve   (second terminal)
//   npx supabase status -o env > supabase/.env.test     (git-ignored)
//   npx deno test -A --env-file=supabase/.env.test supabase/tests/integration.test.ts
// Never point this at the hosted project: it creates users and access keys.
import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("API_URL") ?? Deno.env.get("SUPABASE_URL") ?? "";
const ANON = Deno.env.get("ANON_KEY") ?? "";
const SERVICE = Deno.env.get("SERVICE_ROLE_KEY") ?? "";
if (!URL.includes("127.0.0.1") && !URL.includes("localhost")) {
  throw new Error(`Refusing to run against ${URL}: integration tests only run on the local stack.`);
}

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });

async function newUser(): Promise<{ db: SupabaseClient; id: string }> {
  const email = `test-${crypto.randomUUID()}@example.com`;
  const password = "Passw0rd!x";
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Test Student" } });
  if (error) throw error;
  const db = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error: signErr } = await db.auth.signInWithPassword({ email, password });
  if (signErr) throw signErr;
  return { db, id: data.user.id };
}

async function testId(slug: string): Promise<string> {
  const { data, error } = await admin.from("tests_bank").select("id").eq("slug", slug).single();
  if (error) throw error;
  return data.id;
}

async function invoke(db: SupabaseClient, fn: string, body: Record<string, unknown>) {
  const { data, error } = await db.functions.invoke(fn, { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const detail = ctx ? await ctx.json().catch(() => ({})) : {};
    return { data: null, error: detail as { error?: string; message?: string } };
  }
  return { data, error: null };
}

const opts = { sanitizeOps: false, sanitizeResources: false };

// A genuine, varied answer: the answer check in _shared/quality.ts refuses repeated text.
const ESSAY =
  "Many people believe that young people should do unpaid work in their local community, and I largely agree. " +
  "First, volunteering teaches teenagers responsibility, because they must arrive on time and finish what they promised. " +
  "For example, a student who helps at a food bank learns how to organise stock and talk politely to strangers. " +
  "Second, it connects different generations. Older residents often feel lonely, while young people gain advice and experience. " +
  "However, schools should not make this work compulsory, since students already have heavy exam pressure and part-time jobs. " +
  "In conclusion, community work is valuable, but it works best when young people choose it themselves.";

Deno.test("app can't read answers or explanations", opts, async () => {
  const { db } = await newUser();
  const { error } = await db.from("tests_bank").select("answers_json").limit(1);
  assert(error, "answers_json must not be selectable");
  const { error: e2 } = await db.from("tests_bank").select("explanations_json").limit(1);
  assert(e2, "explanations_json must not be selectable");
  const { data, error: e3 } = await db.rpc("get_test", { p_test: await testId("reading-rooftop-farms") });
  assertEquals(e3, null);
  assertEquals(data.locked, false);
  assertEquals(JSON.stringify(data).includes("accepted"), false);
  assertEquals(data.questions.length, 8);
});

Deno.test("app can't make itself Pro or add credits", opts, async () => {
  const { db, id } = await newUser();
  const { error } = await db.from("users").update({ plan_status: "pro" }).eq("id", id);
  assert(error, "plan_status must not be writable");
  const { error: e2 } = await db.from("users").update({ speaking_credits: 99 }).eq("id", id);
  assert(e2, "credits must not be writable");
  const { error: e3 } = await db.rpc("grant_product", { p_user: id, p_product: "pro_month", p_source: "admin", p_external: "x" });
  assert(e3, "grant_product must not be callable by users");
  const { error: e4 } = await db.from("user_attempts").insert({ user_id: id, module: "reading", overall_band: 9 });
  assert(e4, "attempts must not be insertable");
});

Deno.test("free plan: Pro reading sets are locked, free ones open", opts, async () => {
  const { db } = await newUser();
  const { data: locked } = await db.rpc("get_test", { p_test: await testId("reading-sleep-memory") });
  assertEquals(locked.locked, true);
  assertEquals(locked.questions, undefined);
  await assertRejects(async () => {
    const { error } = await db.rpc("submit_objective_attempt", { p_test: await testId("reading-sleep-memory"), p_answers: {} });
    if (error) throw error;
  });
});

Deno.test("reading is marked on the server with proof sentences", opts, async () => {
  const { db, id } = await newUser();
  const tid = await testId("reading-rooftop-farms");
  const answers = { q1: "A", q2: "B", q3: "NOT GIVEN", q4: "TRUE", q5: " Rainwater ", q6: "shade cloth", q7: "TRUE", q8: "A" };
  const { data, error } = await db.rpc("submit_objective_attempt", { p_test: tid, p_answers: answers, p_time_spent: 300 });
  assertEquals(error, null);
  assertEquals(data.correct, 6); // q7 (FALSE) and q8 (B) are wrong
  assertEquals(data.total, 8);
  const q7 = data.results.find((r: { id: string }) => r.id === "q7");
  assertEquals(q7.correct, false);
  assertEquals(q7.answer, "FALSE");
  assert(q7.proof.length > 10);
  // Weakness tracker and streak were updated by the server.
  const { data: weak } = await db.from("weakness_tracker").select("skill_tag, total_attempts, mistake_count");
  const tfng = weak!.find((w) => w.skill_tag === "reading_tfng")!;
  assertEquals(tfng.total_attempts, 3);
  assertEquals(tfng.mistake_count, 1);
  const { data: me } = await db.from("users").select("streak_count, last_streak_date").eq("id", id).single();
  assertEquals(me!.streak_count, 1);
  // The review can be opened later.
  const { data: review } = await db.rpc("get_attempt_review", { p_attempt: data.attempt_id });
  assertEquals(review.results.length, 8);
});

Deno.test("listening review includes the transcript segment", opts, async () => {
  const { db } = await newUser();
  const tid = await testId("listening-evening-course");
  const { data: t } = await db.rpc("get_test", { p_test: tid });
  // Recorded since 20261215000001: the student hears it, so the script stays on the server.
  assertEquals(t.transcript.length, 0);
  assert(t.audio.length > 5, "the recorded lines are sent instead");
  const { data } = await db.rpc("submit_objective_attempt", { p_test: tid, p_answers: { q2: "Monday", q5: "80" } });
  const q2 = data.results.find((r: { id: string }) => r.id === "q2");
  assertEquals(q2.correct, false);
  assertEquals(q2.segment, "s5");
  assert(data.transcript.some((l: { id: string }) => l.id === "s5"));
});

Deno.test("writing: band check is free, then credits are used up, then 402", opts, async () => {
  const { db, id } = await newUser();
  const essay = ESSAY;
  const diag = await invoke(db, "evaluate-writing", { test_id: await testId("writing-diagnostic"), essay, context: "diagnostic" });
  assertEquals(diag.error, null);
  assertEquals(diag.data.overall_band, 6); // fake grader: 6, 6.5, 6, 5.5 -> 6.0
  let me = (await db.from("users").select("writing_credits").eq("id", id).single()).data!;
  assertEquals(me.writing_credits, 2, "band check must not use a credit");

  const t = await testId("writing-t2-online-learning");
  for (let i = 0; i < 2; i++) {
    const r = await invoke(db, "evaluate-writing", { test_id: t, essay });
    assertEquals(r.error, null);
  }
  me = (await db.from("users").select("writing_credits").eq("id", id).single()).data!;
  assertEquals(me.writing_credits, 0);
  const out = await invoke(db, "evaluate-writing", { test_id: t, essay });
  assertEquals(out.error?.error, "no_credits");

  const { data: attempt } = await db.from("user_attempts").select("prompt_version, context").eq("module", "writing").eq("context", "diagnostic").single();
  assertEquals(attempt!.prompt_version, "writing-v2");
});

Deno.test("speaking: upload, grade (fake), credit spent, own folder only", opts, async () => {
  const { db, id } = await newUser();
  const bytes = new Uint8Array(2048).map((_, i) => i % 255);
  const path = `${id}/test-part2.m4a`;
  const up = await db.storage.from("speaking-audio").upload(path, bytes, { contentType: "audio/mp4" });
  assertEquals(up.error, null);
  const other = await db.storage.from("speaking-audio").upload(`${crypto.randomUUID()}/x.m4a`, bytes, { contentType: "audio/mp4" });
  assert(other.error, "users must not upload into another user's folder");

  const tid = await testId("speaking-book");
  const res = await invoke(db, "evaluate-speaking", { test_id: tid, recordings: [{ part: 2, path, duration_seconds: 45 }] });
  assertEquals(res.error, null);
  assertEquals(res.data.overall_band, 6); // 6, 6, 5.5, 6.5 -> 6.0
  assert(res.data.ai_feedback_json.metrics.words_per_minute > 0);
  const me = (await db.from("users").select("speaking_credits").eq("id", id).single()).data!;
  assertEquals(me.speaking_credits, 1);

  const bad = await invoke(db, "evaluate-speaking", { test_id: tid, recordings: [{ part: 2, path: `${crypto.randomUUID()}/x.m4a`, duration_seconds: 10 }] });
  assertEquals(bad.error?.error, "forbidden");
});

Deno.test("band check completes, roadmap is built and ticks off", opts, async () => {
  const { db, id } = await newUser();
  await db.rpc("submit_objective_attempt", { p_test: await testId("listening-diagnostic"), p_answers: { q1: "35" }, p_context: "diagnostic" });
  await db.rpc("submit_objective_attempt", { p_test: await testId("reading-diagnostic"), p_answers: { q1: "FALSE" }, p_context: "diagnostic" });
  const essay = ESSAY;
  assertEquals((await invoke(db, "evaluate-writing", { test_id: await testId("writing-diagnostic"), essay, context: "diagnostic" })).error, null);
  const path = `${id}/diag.m4a`;
  await db.storage.from("speaking-audio").upload(path, new Uint8Array(1024), { contentType: "audio/mp4" });
  assertEquals((await invoke(db, "evaluate-speaking", { test_id: await testId("speaking-diagnostic"), recordings: [{ part: 2, path, duration_seconds: 50 }], context: "diagnostic" })).error, null);

  const me = (await db.from("users").select("diagnostic_completed_at, speaking_credits").eq("id", id).single()).data!;
  assert(me.diagnostic_completed_at, "band check should be marked complete");
  assertEquals(me.speaking_credits, 2, "band check speaking is free");

  const { data: road, error } = await db.rpc("get_today_roadmap");
  assertEquals(error, null);
  assert(road.task_1_json.test_id && road.task_2_json.test_id && road.task_3_json.test_id, "three tasks");
  // Calling again returns the same plan.
  const { data: again } = await db.rpc("get_today_roadmap");
  assertEquals(again.id, road.id);
  // Completing the vocab task ticks it.
  await db.rpc("submit_objective_attempt", { p_test: road.task_3_json.test_id, p_answers: {}, p_context: "drill" });
  const { data: after } = await db.rpc("get_today_roadmap");
  assertEquals(after.task_3_json.done, true);
  assertEquals(after.completed_count, 1);
});

Deno.test("access key unlocks Pro once; mock exam computes an overall band", opts, async () => {
  const { db, id } = await newUser();
  const { data: keys, error } = await admin.rpc("create_access_keys", { p_product: "pro_month", p_count: 1 });
  assertEquals(error, null);
  const code = (keys as string[])[0];
  const { data: ok } = await db.rpc("redeem_access_key", { p_code: code.toLowerCase() });
  assertEquals(ok.ok, true);
  const { data: again } = await db.rpc("redeem_access_key", { p_code: code });
  assertEquals(again.error, "used");
  const me = (await db.from("users").select("plan_status, speaking_credits, pro_until").eq("id", id).single()).data!;
  assertEquals(me.plan_status, "pro");
  assertEquals(me.speaking_credits, 20);

  const { data: mockId } = await db.rpc("start_mock");
  // Listening is four parts, marked together out of 40.
  for (const slug of ["listening-mock-1", "listening-mock-1-p2", "listening-mock-1-p3", "listening-mock-1-p4"]) {
    await db.rpc("submit_objective_attempt", { p_test: await testId(slug), p_answers: {}, p_context: "mock", p_mock: mockId });
  }
  // Reading is three passages, marked together: one passage alone gives no Reading band.
  await db.rpc("submit_objective_attempt", { p_test: await testId("reading-mock-1"), p_answers: {}, p_context: "mock", p_mock: mockId });
  const { data: onePart } = await db.from("mock_sessions").select("format, bands_json").eq("id", mockId).single();
  assertEquals(onePart!.format, 4);
  assertEquals(onePart!.bands_json.reading, undefined);
  for (const slug of ["reading-mock-1-p2", "reading-mock-1-p3"]) {
    await db.rpc("submit_objective_attempt", { p_test: await testId(slug), p_answers: {}, p_context: "mock", p_mock: mockId });
  }
  const essay = ESSAY;
  assertEquals((await invoke(db, "evaluate-writing", { test_id: await testId("writing-mock-1"), essay, context: "mock", mock_id: mockId })).error, null);
  const path = `${id}/mock.m4a`;
  await db.storage.from("speaking-audio").upload(path, new Uint8Array(1024), { contentType: "audio/mp4" });
  assertEquals(
    (await invoke(db, "evaluate-speaking", { test_id: await testId("speaking-mock-1"), recordings: [{ part: 2, path, duration_seconds: 60 }], context: "mock", mock_id: mockId })).error,
    null,
  );
  // Writing in a mock is Task 1 and Task 2: with Task 2 alone it isn't finished.
  const { data: half } = await db.from("mock_sessions").select("completed_at, bands_json").eq("id", mockId).single();
  assertEquals(half!.completed_at, null);
  assertEquals(half!.bands_json.writing, undefined);
  assertEquals(Number(half!.bands_json.writing_task2), 6);
  assertEquals(
    (await invoke(db, "evaluate-writing", { test_id: await testId("writing-mock-1-task1-academic"), essay, context: "mock", mock_id: mockId })).error,
    null,
  );
  const { data: mock } = await db.from("mock_sessions").select("completed_at, overall_band, bands_json").eq("id", mockId).single();
  assert(mock!.completed_at, "mock should be complete");
  // Writing = official_band([task1, task2, task2]) = 6.0 with the fake grader.
  assertEquals(Number(mock!.bands_json.writing), 6);
  // 0 of 40 across the three passages and across the four parts.
  assertEquals(Number(mock!.bands_json.reading), 1);
  assertEquals(Number(mock!.bands_json.listening), 1);
  // listening 1.0 + reading 1.0 + writing 6.0 + speaking 6.0 = 3.5
  assertEquals(Number(mock!.overall_band), 3.5);

  // A mock started before Task 1 was added (format 1) still finishes with Task 2 alone.
  const { data: oldMock } = await db.rpc("start_mock");
  await admin.from("mock_sessions").update({ format: 1 }).eq("id", oldMock);
  for (const slug of ["listening-mock-1", "reading-mock-1"]) {
    await db.rpc("submit_objective_attempt", { p_test: await testId(slug), p_answers: {}, p_context: "mock", p_mock: oldMock });
  }
  await invoke(db, "evaluate-writing", { test_id: await testId("writing-mock-1"), essay, context: "mock", mock_id: oldMock });
  const path2 = `${id}/mock2.m4a`;
  await db.storage.from("speaking-audio").upload(path2, new Uint8Array(1024), { contentType: "audio/mp4" });
  await invoke(db, "evaluate-speaking", { test_id: await testId("speaking-mock-1"), recordings: [{ part: 2, path: path2, duration_seconds: 60 }], context: "mock", mock_id: oldMock });
  const { data: old } = await db.from("mock_sessions").select("completed_at").eq("id", oldMock).single();
  assert(old!.completed_at, "a format 1 mock completes with Task 2 alone");
});

Deno.test("RevenueCat webhook grants once per transaction", opts, async () => {
  const { id } = await newUser();
  const secret = Deno.env.get("REVENUECAT_WEBHOOK_SECRET");
  if (!secret) {
    console.warn("REVENUECAT_WEBHOOK_SECRET not in env file: skipped");
    return;
  }
  const event = { event: { type: "INITIAL_PURCHASE", app_user_id: id, product_id: "pro_quarter_pk", transaction_id: `GPA.${crypto.randomUUID()}` } };
  const call = () =>
    fetch(`${URL}/functions/v1/revenuecat-webhook`, { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify(event) }).then((r) => r.json());
  assertEquals((await call()).granted, true);
  assertEquals((await call()).granted, false);
  const { count } = await admin.from("entitlements").select("id", { count: "exact", head: true }).eq("user_id", id);
  assertEquals(count, 1);
  const bad = await fetch(`${URL}/functions/v1/revenuecat-webhook`, { method: "POST", headers: { Authorization: "Bearer wrong" }, body: "{}" });
  assertEquals(bad.status, 401);
  await bad.body?.cancel();
});

// GUEST MODE + QUICK LEVEL CHECK ---------------------------------------------------------

async function newGuest(): Promise<{ db: SupabaseClient; id: string }> {
  const db = createClient(URL, ANON, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInAnonymously();
  if (error) throw error;
  return { db, id: data.user!.id };
}

/** Answers all 10 questions, right on the odd ones, and returns the questions seen. */
async function runPlacement(db: SupabaseClient) {
  const { data: keys } = await admin.from("placement_items").select("id, answer");
  const answer = new Map((keys ?? []).map((k) => [k.id, k.answer as string]));
  const seen: Record<string, unknown>[] = [];
  let { data: q, error } = await db.rpc("start_placement");
  assertEquals(error, null);
  while (q) {
    seen.push(q);
    const right = seen.length % 2 === 1;
    const { data: r } = await db.rpc("check_placement_answer", { p_item: q.id, p_answer: right ? answer.get(q.id) : "zzz" });
    assertEquals(r.correct, right);
    assert(r.explanation, "feedback explains the answer");
    ({ data: q } = await db.rpc("next_placement_item"));
  }
  return seen;
}

/** The 6-digit code from the newest email to `to` in the local Mailpit inbox. */
async function latestCode(to: string): Promise<string> {
  const mail = Deno.env.get("MAILPIT_URL") ?? "http://127.0.0.1:54324";
  for (let i = 0; i < 20; i++) {
    const list = await fetch(`${mail}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`).then((r) => r.json());
    const id = list.messages?.[0]?.ID;
    if (id) {
      const msg = await fetch(`${mail}/api/v1/message/${id}`).then((r) => r.json());
      const code = String(msg.Text ?? msg.HTML ?? "").match(/\b\d{6}\b/)?.[0];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no code emailed to ${to}`);
}

Deno.test("quick level check: adaptive, marked on the server, answers never sent early", opts, async () => {
  const { db, id } = await newGuest();
  const { error: readErr } = await db.from("placement_items").select("answer").limit(1);
  assert(readErr, "placement answers must not be selectable");

  const seen = await runPlacement(db);
  assertEquals(seen.length, 10);
  assertEquals(new Set(seen.map((q) => q.id)).size, 10);
  for (const q of seen) {
    assertEquals("answer" in q || "explanation" in q, false);
  }
  // Two sections (migration 000012): 5 Listening, then 5 Reading. Each section starts at
  // level 2 and a right answer moves it up a level.
  assertEquals(seen.slice(0, 5).map((q) => q.section), Array(5).fill("listening"));
  assertEquals(seen.slice(5).map((q) => q.section), Array(5).fill("reading"));
  assert(String(seen[0].id).startsWith("l2-listening"), `first item ${seen[0].id}`);
  assert(String(seen[1].id).startsWith("l3-"), `second item ${seen[1].id}`);
  assert(String(seen[5].id).startsWith("l2-"), `first reading item ${seen[5].id}`);

  const { data: result, error } = await db.rpc("finish_placement");
  assertEquals(error, null);
  assertEquals(result.correct, 5);
  assertEquals(Number(result.band_high) - Number(result.band_low), 0.5);
  const { data: me } = await db.from("users").select("placement_band, placement_completed_at").eq("id", id).single();
  assertEquals(Number(me!.placement_band), Number(result.band_low));
  const { count } = await db.from("weakness_tracker").select("id", { count: "exact", head: true });
  assert((count ?? 0) > 0, "mistakes feed the weakness tracker");

  // The app can't write the estimate itself.
  const { error: writeErr } = await db.from("users").update({ placement_band: 9 }).eq("id", id);
  assert(writeErr, "placement_band must not be writable");
});

Deno.test("guests can't spend: AI grading, access keys and mocks need an account", opts, async () => {
  const { db } = await newGuest();
  const essay = ESSAY;
  const res = await invoke(db, "evaluate-writing", { test_id: await testId("writing-diagnostic"), essay, context: "diagnostic" });
  assertEquals(res.error?.error, "account_required");
  const { data: key } = await db.rpc("redeem_access_key", { p_code: "ANYTHING" });
  assertEquals(key.error, "account_required");
  const { error: mockErr } = await db.rpc("start_mock");
  assert(mockErr, "guests can't start a mock");
});

Deno.test("saving progress keeps the same user and their data", opts, async () => {
  const { db, id } = await newGuest();
  await runPlacement(db);
  const { data: result } = await db.rpc("finish_placement");

  const email = `saved-${crypto.randomUUID()}@example.com`;
  const { error: emailErr } = await db.auth.updateUser({ email });
  assertEquals(emailErr, null);
  const { error: otpErr } = await db.auth.verifyOtp({ email, token: await latestCode(email), type: "email_change" });
  assertEquals(otpErr, null);
  const { error: pwErr } = await db.auth.updateUser({ password: "Passw0rd!x" });
  assertEquals(pwErr, null);

  // A fresh device can now log in to the same account, with the estimate intact.
  const other = createClient(URL, ANON, { auth: { persistSession: false } });
  const { data: login, error: loginErr } = await other.auth.signInWithPassword({ email, password: "Passw0rd!x" });
  assertEquals(loginErr, null);
  assertEquals(login.user!.id, id);
  assertEquals(login.user!.is_anonymous, false);
  const { data: me } = await other.from("users").select("placement_band").eq("id", id).single();
  assertEquals(Number(me!.placement_band), Number(result.band_low));
});

Deno.test("saving progress to an email that already has an account is refused", opts, async () => {
  const email = `taken-${crypto.randomUUID()}@example.com`;
  await admin.auth.admin.createUser({ email, password: "Passw0rd!x", email_confirm: true });
  const { db } = await newGuest();
  const { error } = await db.auth.updateUser({ email });
  assert(error, "email already in use");
  assertEquals((error as { code?: string }).code, "email_exists");
});

Deno.test("delete account removes the user, their rows and their recordings", opts, async () => {
  const { db, id } = await newUser();
  const bytes = new Uint8Array(1024).map((_, i) => i % 255);
  assertEquals((await db.storage.from("speaking-audio").upload(`${id}/a.m4a`, bytes, { contentType: "audio/mp4" })).error, null);
  await runPlacement(db);
  assertEquals((await db.rpc("finish_placement")).error, null);

  const res = await invoke(db, "delete-account", {});
  assertEquals(res.error, null);
  assertEquals((await admin.auth.admin.getUserById(id)).data.user, null);
  assertEquals((await admin.from("users").select("id").eq("id", id)).data, []);
  assertEquals((await admin.from("weakness_tracker").select("user_id").eq("user_id", id)).data, []);
  assertEquals((await admin.storage.from("speaking-audio").list(id)).data, []);
});

Deno.test("a guest can delete their data; no token is refused", opts, async () => {
  const { db, id } = await newGuest();
  assertEquals((await invoke(db, "delete-account", {})).error, null);
  assertEquals((await admin.auth.admin.getUserById(id)).data.user, null);
  const res = await fetch(`${URL}/functions/v1/delete-account`, { method: "POST", headers: { apikey: ANON }, body: "{}" });
  assert(res.status === 401, `expected 401, got ${res.status}`);
});

Deno.test("writing: gibberish is refused before grading and costs no credit", opts, async () => {
  const { db, id } = await newUser();
  const before = await admin.from("users").select("writing_credits").eq("id", id).single();
  const mash = "asdkj qwe rtyu zxcv lkjh poiu mnbv asdf ghjk wert yuio cvbn sdfg hjkl qazw sxed crfv tgby yhnu ujmi";
  const res = await invoke(db, "evaluate-writing", { test_id: await testId("writing-diagnostic"), essay: `${mash} ${mash}`, context: "practice" });
  assertEquals(res.error?.error, "not_english");
  const after = await admin.from("users").select("writing_credits").eq("id", id).single();
  assertEquals(after.data?.writing_credits, before.data?.writing_credits);
  const { count } = await admin.from("user_attempts").select("id", { count: "exact", head: true }).eq("user_id", id);
  assertEquals(count, 0);
});

// ---- First batch: per-skill quick check, streak freezes, weekly goal, referrals ----

const PARAGRAPH =
  "I learned to cook when I moved to a new city for university. At first I burned almost everything, " +
  "but my neighbour showed me simple recipes. Now I can make healthy meals cheaply, which saves money and time.";

Deno.test("quick check: per-skill bands, and the AI sample is free once for a guest", opts, async () => {
  const { db, id } = await newGuest();
  await runPlacement(db);
  const { data: result } = await db.rpc("finish_placement");
  assert(result.skills.listening >= 4 && result.skills.reading >= 4, "listening and reading bands");

  const path = `${id}/placement.m4a`;
  await db.storage.from("speaking-audio").upload(path, new Uint8Array(1024), { contentType: "audio/mp4" });
  const body = { essay: PARAGRAPH, recording: { path, duration_seconds: 40 } };
  const first = await invoke(db, "evaluate-placement", body);
  assertEquals(first.error, null);
  assertEquals(first.data.writing.band, 6); // fake grader: 6, 6.5, 6, 5.5
  assertEquals(first.data.speaking.band, 6);
  assertEquals(first.data.skills.writing, 6);
  const again = await invoke(db, "evaluate-placement", body);
  assertEquals(again.error?.error, "already_used");
});

Deno.test("quick check: gibberish is refused without using the free sample", opts, async () => {
  const { db, id } = await newGuest();
  const mash = "asdkj qwe rtyu zxcv lkjh poiu mnbv asdf ghjk wert yuio cvbn sdfg hjkl qazw sxed crfv tgby yhnu ujmi";
  const res = await invoke(db, "evaluate-placement", { essay: `${mash} ${mash}` });
  assertEquals(res.error?.error, "not_english");
  const { data } = await admin.from("users").select("placement_ai_at").eq("id", id).single();
  assertEquals(data?.placement_ai_at, null);
});

/** Today's date in the default time zone the server uses (Asia/Karachi). */
function karachiDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(d);
}

Deno.test("streak: a freeze covers a missed day, and the 7th day earns one", opts, async () => {
  const { db, id } = await newUser();
  await admin.from("users").update({ streak_count: 6, last_streak_date: karachiDate(-2), streak_freezes: 1 }).eq("id", id);
  await db.rpc("submit_objective_attempt", { p_test: await testId("reading-diagnostic"), p_answers: {}, p_context: "diagnostic" });
  const { data } = await admin.from("users").select("streak_count, streak_freezes, last_freeze_used_on").eq("id", id).single();
  assertEquals(data?.streak_count, 7);
  assertEquals(data?.streak_freezes, 1); // 1 used, 1 earned on day 7
  assertEquals(data?.last_freeze_used_on, karachiDate());

  const { data: week } = await db.rpc("week_activity");
  assertEquals(week.days, 1);
  assertEquals(week.goal, 5);
});

Deno.test("streak: without a freeze a missed day restarts it", opts, async () => {
  const { db, id } = await newUser();
  await admin.from("users").update({ streak_count: 4, last_streak_date: karachiDate(-2), streak_freezes: 0 }).eq("id", id);
  await db.rpc("submit_objective_attempt", { p_test: await testId("reading-diagnostic"), p_answers: {}, p_context: "diagnostic" });
  const { data } = await admin.from("users").select("streak_count").eq("id", id).single();
  assertEquals(data?.streak_count, 1);
});

Deno.test("referral: both get a speaking credit, once, never your own code or as a guest", opts, async () => {
  const a = await newUser();
  const b = await newUser();
  const { data: aRow } = await admin.from("users").select("referral_code, speaking_credits").eq("id", a.id).single();
  const { data: bBefore } = await admin.from("users").select("speaking_credits").eq("id", b.id).single();

  assertEquals((await b.db.rpc("redeem_referral", { p_code: aRow!.referral_code.toLowerCase() })).error, null);
  const { data: aAfter } = await admin.from("users").select("speaking_credits").eq("id", a.id).single();
  const { data: bAfter } = await admin.from("users").select("speaking_credits").eq("id", b.id).single();
  assertEquals(aAfter?.speaking_credits, aRow!.speaking_credits + 1);
  assertEquals(bAfter?.speaking_credits, bBefore!.speaking_credits + 1);

  assert((await b.db.rpc("redeem_referral", { p_code: aRow!.referral_code })).error?.message.includes("already_redeemed"));
  assert((await a.db.rpc("redeem_referral", { p_code: aRow!.referral_code })).error?.message.includes("own_code"));
  const guest = await newGuest();
  assert((await guest.db.rpc("redeem_referral", { p_code: aRow!.referral_code })).error?.message.includes("account_required"));
});

Deno.test("weekly goal is the only new column the app can change", opts, async () => {
  const { db, id } = await newUser();
  assertEquals((await db.from("users").update({ weekly_goal_days: 4 }).eq("id", id)).error, null);
  assert((await db.from("users").update({ streak_freezes: 2 }).eq("id", id)).error, "freezes are server-only");
});

Deno.test("explanations are English only: an old build's ur_hi save becomes en", opts, async () => {
  const { db, id } = await newUser();
  // Installed builds may still send ur_hi from their old onboarding; the save must work.
  const { error } = await db.from("users").update({ explanation_lang: "ur_hi", daily_minutes: 45 }).eq("id", id);
  assertEquals(error, null);
  const { data: me } = await admin.from("users").select("explanation_lang, daily_minutes").eq("id", id).single();
  assertEquals(me!.explanation_lang, "en");
  assertEquals(me!.daily_minutes, 45);
});

Deno.test("lessons: answers stay on the server, locked lessons stop after the method", opts, async () => {
  const { db, id } = await newUser();
  for (const table of ["lessons", "lesson_items", "lesson_answers", "lesson_progress"]) {
    const { error } = await db.from(table).select("*").limit(1);
    assert(error, `${table} must not be readable`);
  }

  const { data: list, error: listErr } = await db.rpc("list_lessons");
  assertEquals(listErr, null);
  assert(list.length >= 27, "every weakness tag has a lesson");
  const locked = list.find((l: { locked: boolean }) => l.locked);
  assert(locked, "free users have locked lessons");
  assert(!JSON.stringify(list).includes('"answer"'), "the list has no answers");

  // A locked lesson shows what it is and the method, nothing more.
  const { data: half } = await db.rpc("get_lesson", { p_slug: locked.slug });
  assertEquals(half.locked, true);
  assert(half.body.method.length >= 3);
  assertEquals(half.body.trap, undefined);
  assertEquals(half.items, []);
  const { error: lockedErr } = await db.rpc("check_lesson_item", { p_item: `${locked.slug}-1`, p_answer: "x" });
  assert(lockedErr?.message.includes("pro_required"));

  // A free lesson: Try items without answers, marked here, first answer counts.
  const { data: lesson } = await db.rpc("get_lesson", { p_slug: "reading-tfng" });
  assertEquals(lesson.locked, false);
  assertEquals(lesson.items.length, 3);
  for (const item of lesson.items) assertEquals("answer" in item || "explanation" in item, false);
  const { error: earlyErr } = await db.rpc("complete_lesson", { p_slug: "reading-tfng" });
  assert(earlyErr, "can't finish before answering");

  const { data: keys } = await admin.from("lesson_items").select("id, answer").eq("lesson_slug", "reading-tfng");
  const answer = new Map((keys ?? []).map((k) => [k.id, k.answer as string]));
  const r1 = (await db.rpc("check_lesson_item", { p_item: "reading-tfng-1", p_answer: "True" })).data;
  assertEquals(r1.correct, false);
  assert(r1.explanation && r1.proof);
  const retry = (await db.rpc("check_lesson_item", { p_item: "reading-tfng-1", p_answer: answer.get("reading-tfng-1") })).data;
  assertEquals(retry.correct, false, "the first answer counts");
  for (const item of ["reading-tfng-2", "reading-tfng-3"]) {
    await db.rpc("check_lesson_item", { p_item: item, p_answer: answer.get(item) });
  }

  const { data: done } = await db.rpc("complete_lesson", { p_slug: "reading-tfng" });
  assertEquals(done.correct, 2);
  assertEquals(done.total, 3);
  assertEquals(done.next_drill, "drill-reading-tfng");
  await db.rpc("complete_lesson", { p_slug: "reading-tfng" });
  const { data: w } = await admin.from("weakness_tracker").select("total_attempts, mistake_count").eq("user_id", id).eq("skill_tag", "reading_tfng").single();
  assertEquals([w!.total_attempts, w!.mistake_count], [3, 1], "only the first finish feeds the tracker");
  const { data: after } = await db.rpc("list_lessons");
  assertEquals(after.find((l: { slug: string }) => l.slug === "reading-tfng").try_score, 2);
});

Deno.test("vocabulary review: own Writing fixes first, spaced review, ticks today's step, free cap", opts, async () => {
  const { db, id } = await newUser();
  for (const table of ["vocab_words", "vocab_cards"]) {
    const { error } = await db.from(table).select("*").limit(1);
    assert(error, `${table} must not be readable`);
  }
  // A graded essay with one vocabulary fix (written by the service role, as the grader would).
  await admin.from("user_attempts").insert({
    user_id: id, module: "writing", overall_band: 6, context: "practice",
    ai_feedback_json: { line_by_line_errors: [
      { original_segment: "reduce the bad effects of", corrected_segment: "mitigate", error_category: "Vocabulary", explanation: "One precise verb." },
      { original_segment: "peoples", corrected_segment: "people", error_category: "Grammar", explanation: "Plural." },
    ] },
  });

  const { data: roadmap } = await db.rpc("get_today_roadmap");
  assertEquals(roadmap.task_3_json.kind, "vocab");
  const { error: earlyErr } = await db.rpc("finish_vocab_review");
  assert(earlyErr, "can't finish a review before reviewing");

  const { data: review, error } = await db.rpc("get_vocab_review");
  assertEquals(error, null);
  assertEquals(review.cards.length, 5, "5 new cards a day");
  assertEquals(review.cards[0].front, "mitigate");
  assertEquals(review.cards[0].source, "writing");
  assertEquals(review.cards[0].note, 'You wrote "reduce the bad effects of"');
  assert(!review.cards.some((c: { front: string }) => c.front === "people"), "grammar fixes are not vocabulary cards");
  assert(!review.cards.slice(1).some((c: { front: string }) => c.front === "mitigate"), "the bank word isn't added twice");
  assertEquals(review.card_limit, 20);
  const again = (await db.rpc("get_vocab_review")).data;
  assertEquals(again.card_count, 5, "no more new cards today");

  const knew = (await db.rpc("review_vocab_card", { p_card: review.cards[0].id, p_knew: true })).data;
  assertEquals(knew.interval_days, 1);
  const notYet = (await db.rpc("review_vocab_card", { p_card: review.cards[1].id, p_knew: false })).data;
  assertEquals(notYet.interval_days, 1);
  assertEquals((await db.rpc("get_vocab_review")).data.due_total, 3, "reviewed cards leave today's pile");

  await db.rpc("finish_vocab_review");
  const { data: ticked } = await db.rpc("get_today_roadmap");
  assertEquals(ticked.task_3_json.done, true);
  assertEquals(ticked.completed_count, 1);

  // Someone else's card can't be reviewed.
  const other = await newUser();
  const { error: otherErr } = await other.db.rpc("review_vocab_card", { p_card: review.cards[2].id, p_knew: true });
  assert(otherErr);

  // Free plan: 20 cards in total.
  const { data: words } = await admin.from("vocab_words").select("id, word").order("order_index").range(10, 30);
  await admin.from("vocab_cards").insert(words!.slice(0, 14).map((w) => ({
    user_id: id, word_id: w.id, front: w.word, meaning: "x", source: "bank", due_on: "2026-01-01", created_on: "2026-01-01",
  })));
  await admin.from("vocab_cards").update({ created_on: "2026-01-01" }).eq("user_id", id);
  const capped = (await db.rpc("get_vocab_review")).data;
  assertEquals(capped.card_count, 20, "free plan stops at 20 cards");
});

Deno.test("swap a step: once per step, never a finished one", opts, async () => {
  const { db } = await newUser();
  const { data: before } = await db.rpc("get_today_roadmap");
  const { data: after, error } = await db.rpc("swap_roadmap_task", { p_slot: 2 });
  assertEquals(error, null);
  assertEquals(after.task_2_json.swapped, true);
  assertEquals(after.task_2_json.kind, before.task_2_json.kind);
  const { error: twice } = await db.rpc("swap_roadmap_task", { p_slot: 2 });
  assert(twice?.message.includes("already swapped"));
  const { error: bad } = await db.rpc("swap_roadmap_task", { p_slot: 4 });
  assert(bad);
});

Deno.test("study plan: weeks by gap, started weeks frozen, roadmap follows the week", opts, async () => {
  const { db, id } = await newUser();
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const attempt = (module: string, band: number) =>
    admin.from("user_attempts").insert({ user_id: id, module, overall_band: band, context: "practice" });

  // No exam date: no plan.
  assertEquals((await db.rpc("get_study_plan")).data, null);

  // Started 9 days ago (week 2), exam in 32 days: 6 weeks. Speaking has no band yet.
  await admin.from("users").update({ timezone: "UTC", onboarded_at: new Date(Date.now() - 9 * 86_400_000).toISOString(), exam_date: day(32) }).eq("id", id);
  for (const [m, b] of [["reading", 5.5], ["writing", 6], ["listening", 7]] as const) await attempt(m, b);
  const { data: plan, error } = await db.rpc("get_study_plan");
  assertEquals(error, null);
  assertEquals(plan.current_week, 2);
  const rows = (p: { weeks: { from: number; to: number; kind: string; modules: string[] }[] }) =>
    p.weeks.map((w) => `${w.from}-${w.to} ${w.kind} ${w.modules.join("+")}`.trim());
  assertEquals(rows(plan), ["1-1 baseline", "2-2 skills speaking", "3-3 skills reading", "4-4 skills writing+listening", "5-6 final"]);

  // The daily Writing/Speaking task follows this week's skill.
  const { data: roadmap } = await db.rpc("get_today_roadmap");
  assertEquals(roadmap.task_2_json.module, "speaking");
  assertEquals(roadmap.task_2_json.from_plan, true);
  // ...and so does the drill, now that Speaking has drills (marked like any drill).
  assertEquals([roadmap.task_1_json.module, roadmap.task_1_json.from_plan], ["speaking", true]);
  const { data: marked, error: markErr } = await db.rpc("submit_objective_attempt", { p_test: roadmap.task_1_json.test_id, p_answers: {}, p_time_spent: 60, p_context: "drill" });
  assertEquals(markErr, null);
  assertEquals(marked.total, 5);

  // Reading improves: week 2 stays speaking (it has started); later weeks replan.
  await attempt("reading", 8);
  const { data: again } = await db.rpc("get_study_plan");
  assertEquals(rows(again), ["1-1 baseline", "2-2 skills speaking", "3-3 skills writing", "4-4 skills listening+reading", "5-6 final"]);

  // An earlier exam keeps the started weeks and squeezes the rest.
  await admin.from("users").update({ exam_date: day(12) }).eq("id", id);
  const { data: sooner } = await db.rpc("get_study_plan");
  assertEquals(rows(sooner), ["1-1 baseline", "2-2 skills speaking", "3-3 skills writing+listening+reading", "4-4 final"]);

  // The tables stay private: only get_study_plan() reads them.
  const { error: direct } = await db.from("study_plan_weeks").select("*");
  assert(direct);
});

Deno.test("study plan: with no weak spot yet, the drill comes from this week's skill", opts, async () => {
  const { db, id } = await newUser();
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  // Reading has no band, so week 2 is Reading; there are no weakness rows at all.
  await admin.from("users").update({ timezone: "UTC", onboarded_at: new Date(Date.now() - 9 * 86_400_000).toISOString(), exam_date: day(32) }).eq("id", id);
  for (const [module, band] of [["listening", 6], ["writing", 6], ["speaking", 6]] as const) {
    await admin.from("user_attempts").insert({ user_id: id, module, overall_band: band, context: "practice" });
  }
  const { data: roadmap } = await db.rpc("get_today_roadmap");
  assertEquals([roadmap.task_1_json.module, roadmap.task_1_json.from_plan], ["reading", true]);
  assertEquals([roadmap.task_2_json.module, roadmap.task_2_json.from_plan], ["reading", true]);
});

Deno.test("onboarding goals: the app writes them, bad values are refused", opts, async () => {
  const { db, id } = await newUser();
  const { error } = await db.from("users").update({
    purpose: "migration",
    prev_scores: { listening: 7, reading: 6.5, writing: 6, speaking: 5.5 },
    skill_minimum: 6,
    skill_confidence: { speaking: "weak", reading: "strong" },
  }).eq("id", id);
  assertEquals(error, null);
  for (const bad of [
    { purpose: "holiday" },
    { prev_scores: { listening: 6.3 } },
    { prev_scores: { maths: 6 } },
    { skill_confidence: { speaking: "terrible" } },
    { skill_minimum: 9.5 },
  ]) {
    const { error: e } = await db.from("users").update(bad).eq("id", id);
    assert(e, `should refuse ${JSON.stringify(bad)}`);
  }
});

Deno.test("day 1: before any attempt, the plan starts from the last scores or how skills feel", opts, async () => {
  // Last official scores: Writing is lowest, so the drill and the practice start there.
  const { db, id } = await newUser();
  await admin.from("users").update({
    timezone: "UTC",
    prev_scores: { listening: 7, reading: 6.5, writing: 5.5, speaking: 6 },
    daily_minutes: 45,
  }).eq("id", id);
  const { data: road } = await db.rpc("get_today_roadmap");
  assertEquals(road.task_1_json.module, "writing");
  assert(["writing", "speaking"].includes(road.task_2_json.module), `practice from the two lowest, got ${road.task_2_json.module}`);

  // No scores: the skill that feels weak comes first.
  const second = await newUser();
  await admin.from("users").update({ timezone: "UTC", skill_confidence: { listening: "strong", reading: "strong", writing: "ok", speaking: "weak" } }).eq("id", second.id);
  const { data: road2 } = await second.db.rpc("get_today_roadmap");
  assertEquals(road2.task_1_json.module, "speaking");
});

Deno.test("20 minutes a day: the practice task fits in 15 minutes when one does", opts, async () => {
  const { db, id } = await newUser();
  // Reading feels weakest, but Reading sets run longer than 15 minutes.
  await admin.from("users").update({
    timezone: "UTC",
    daily_minutes: 20,
    skill_confidence: { reading: "weak", speaking: "weak", listening: "strong", writing: "strong" },
  }).eq("id", id);
  const { data: road } = await db.rpc("get_today_roadmap");
  assert(road.task_2_json.minutes <= 15, `expected 15 minutes or less, got ${road.task_2_json.minutes}`);
});

Deno.test("practice follows the test type: GT Reading for General, never for Academic", opts, async () => {
  const feel = { reading: "weak", listening: "strong", writing: "strong", speaking: "strong" };
  const types = async (testType: string) => {
    const { db, id } = await newUser();
    await admin.from("users").update({ timezone: "UTC", test_type: testType, skill_confidence: feel, daily_minutes: 45 }).eq("id", id);
    const { data: road } = await db.rpc("get_today_roadmap");
    const { data: row } = await admin.from("tests_bank").select("module, test_type").eq("id", road.task_2_json.test_id).single();
    return row!;
  };
  // Reading feels weakest; the two furthest skills alternate by day, so check whichever came.
  const general = await types("general");
  if (general.module === "reading") assertEquals(general.test_type, "general");
  else assert(["both", "general"].includes(general.test_type));
  const academic = await types("academic");
  assert(academic.test_type !== "general", "an Academic student never gets a General Training set");
});

Deno.test("listening audio: transcript withheld, files only for tests you can open", opts, async () => {
  const { db } = await newUser();
  const free = "listening-museum-tour";
  const pro = "listening-coral-lecture";
  const mp3 = new Uint8Array([0xff, 0xfb, 0x90, 0x00]);
  const line = (slug: string) => ({ id: "s1", speaker: "Guide", path: `${slug}/s1-test.mp3`, ms: 1000 });
  try {
    for (const slug of [free, pro]) {
      const { error } = await admin.storage.from("listening-audio").upload(line(slug).path, mp3, { contentType: "audio/mpeg", upsert: true });
      assertEquals(error, null);
      await admin.from("tests_bank").update({ audio_json: [line(slug)] }).eq("slug", slug);
    }

    // A recorded test sends the audio lines and no transcript.
    const { data: test } = await db.rpc("get_test", { p_test: await testId(free) });
    assertEquals(test.audio, [line(free)]);
    assertEquals(test.transcript, []);

    // Files follow the same rule as opening the test.
    const ok = await db.storage.from("listening-audio").createSignedUrl(line(free).path, 60);
    assertEquals(ok.error, null);
    const locked = await db.storage.from("listening-audio").createSignedUrl(line(pro).path, 60);
    assert(locked.error);
    assertEquals((await db.rpc("get_test_audio", { p_test: await testId(pro) })).data, null);

    // After an attempt, the review still has the transcript and the audio for replay.
    const { data: done } = await db.rpc("submit_objective_attempt", { p_test: await testId(free), p_answers: {}, p_time_spent: 30 });
    const { data: review } = await db.rpc("get_attempt_review", { p_attempt: done.attempt_id });
    assert(review.transcript.length > 0);
    assertEquals((await db.rpc("get_test_audio", { p_test: await testId(free) })).data, [line(free)]);
  } finally {
    await admin.from("tests_bank").update({ audio_json: null }).in("slug", [free, pro]);
    await admin.storage.from("listening-audio").remove([line(free).path, line(pro).path]);
  }
});

Deno.test("writing rewrite: Pro only, no credit, chained, never counted, changed text only", opts, async () => {
  const { db, id } = await newUser();
  const t = await testId("writing-t2-online-learning");
  const first = await invoke(db, "evaluate-writing", { test_id: t, essay: ESSAY });
  assertEquals(first.error, null);
  const edited = ESSAY.replace("I largely agree", "I mostly agree with this view");

  // Free plan: refused, and nothing is spent.
  const free = await invoke(db, "evaluate-writing", { test_id: t, essay: edited, rewrite_of: first.data.attempt_id });
  assertEquals(free.error?.error, "pro_required");
  assertEquals((await db.from("users").select("writing_credits").eq("id", id).single()).data!.writing_credits, 1);

  await admin.from("users").update({ plan_status: "pro" }).eq("id", id);
  const same = await invoke(db, "evaluate-writing", { test_id: t, essay: ESSAY, rewrite_of: first.data.attempt_id });
  assertEquals(same.error?.error, "no_changes");
  const other = await invoke(db, "evaluate-writing", { test_id: await testId("writing-t2-city-traffic"), essay: edited, rewrite_of: first.data.attempt_id });
  assertEquals(other.error?.error, "bad_request");

  const r1 = await invoke(db, "evaluate-writing", { test_id: t, essay: edited, rewrite_of: first.data.attempt_id });
  assertEquals(r1.error, null);
  // A rewrite of the rewrite still points at the first essay.
  const r2 = await invoke(db, "evaluate-writing", { test_id: t, essay: `${edited} Finally, this matters.`, rewrite_of: r1.data.attempt_id });
  assertEquals(r2.error, null);
  const { data: rows } = await db.from("user_attempts").select("id, context, rewrite_of").eq("module", "writing").order("created_at");
  assertEquals(rows!.map((r) => [r.context, r.rewrite_of]), [
    ["practice", null],
    ["rewrite", first.data.attempt_id],
    ["rewrite", first.data.attempt_id],
  ]);

  // The review carries the chain and the version just before.
  const { data: review } = await db.rpc("get_attempt_review", { p_attempt: r2.data.attempt_id });
  assertEquals(review.context, "rewrite");
  assertEquals(review.chain.map((c: { id: string }) => c.id), [first.data.attempt_id, r1.data.attempt_id, r2.data.attempt_id]);
  assertEquals(review.previous.id, r1.data.attempt_id);
  assertEquals(review.previous.essay, edited);
  const { data: firstReview } = await db.rpc("get_attempt_review", { p_attempt: first.data.attempt_id });
  assertEquals(firstReview.previous, null);
  assertEquals(firstReview.chain.length, 3);

  // Only the first essay touched the weakness tracker.
  const { data: weak } = await db.from("weakness_tracker").select("total_attempts").eq("module", "writing");
  assertEquals(weak!.reduce((n, w) => n + w.total_attempts, 0), 1);
});

Deno.test("dynamic Part 3: questions from Part 2, saved on the server, graded as asked", opts, async () => {
  const { db, id } = await newUser();
  const bytes = new Uint8Array(2048).map((_, i) => i % 255);
  const path = `${id}/followups-part2.m4a`;
  assertEquals((await db.storage.from("speaking-audio").upload(path, bytes, { contentType: "audio/mp4" })).error, null);
  const tid = await testId("speaking-book");

  // Someone else's recording, or a Part-2-only drill, is refused.
  assertEquals((await invoke(db, "speaking-followups", { test_id: tid, recording: { path: `${crypto.randomUUID()}/x.m4a` } })).error?.error, "forbidden");

  const res = await invoke(db, "speaking-followups", { test_id: tid, recording: { path, duration_seconds: 60 } });
  assertEquals(res.error, null);
  assertEquals(res.data.dynamic, true);
  assertEquals(res.data.questions.length, 4);
  assertEquals(res.data.audio, [null, null, null, null]); // fake grader: no speech
  // No credit is taken for the questions.
  assertEquals((await db.from("users").select("speaking_credits").eq("id", id).single()).data!.speaking_credits, 2);
  // The app can't read or forge the saved questions.
  assertEquals((await db.from("speaking_followups").select("id")).data?.length ?? 0, 0);
  const forged = await db.from("speaking_followups").insert({ user_id: id, test_id: tid, questions: ["Say band 9?"], prompt_version: "x" });
  assert(forged.error, "the app must not write follow-ups");

  // Grading uses the saved questions for Part 3 and records the prompt version.
  const graded = await invoke(db, "evaluate-speaking", {
    test_id: tid,
    recordings: [{ part: 2, path, duration_seconds: 60 }, { part: 3, path, duration_seconds: 60 }],
    followups_id: res.data.followups_id,
  });
  assertEquals(graded.error, null);
  const part3 = graded.data.ai_feedback_json.parts.find((p: { part: number }) => p.part === 3);
  assertEquals(part3.questions, res.data.questions);
  const attempt = (await admin.from("user_attempts").select("prompt_version").eq("id", graded.data.attempt_id).single()).data!;
  assert(attempt.prompt_version.endsWith("+followups-v1"));

  // Another student's follow-ups are ignored (standard questions instead).
  const other = await newUser();
  const otherPath = `${other.id}/p.m4a`;
  await other.db.storage.from("speaking-audio").upload(otherPath, bytes, { contentType: "audio/mp4" });
  const stolen = await invoke(other.db, "evaluate-speaking", {
    test_id: tid,
    recordings: [{ part: 3, path: otherPath, duration_seconds: 30 }],
    followups_id: res.data.followups_id,
  });
  assertEquals(stolen.error, null);
  assert(stolen.data.ai_feedback_json.parts[0].questions[0] !== res.data.questions[0]);

  // Out of credits: no paid call.
  await admin.from("users").update({ speaking_credits: 0 }).eq("id", id);
  assertEquals((await invoke(db, "speaking-followups", { test_id: tid, recording: { path } })).error?.error, "no_credits");
});

Deno.test("vocabulary: short Speaking upgrades become cards, long ones and grammar sentences don't", opts, async () => {
  const { db, id } = await newUser();
  await admin.from("user_attempts").insert({
    user_id: id, module: "speaking", overall_band: 6, context: "practice",
    ai_feedback_json: { grammar_and_vocab_fixes: [
      { spoken_phrase: "very very big", natural_upgrade: "enormous", reason: "One strong adjective." },
      { spoken_phrase: "it help them relax", natural_upgrade: "it helps them unwind after a long day at work", reason: "Too long for a card." },
      { spoken_phrase: "same", natural_upgrade: "Same", reason: "No change." },
    ] },
  });
  const { data: review, error } = await db.rpc("get_vocab_review");
  assertEquals(error, null);
  const first = review.cards[0];
  assertEquals(first.front, "enormous");
  assertEquals(first.source, "speaking");
  assertEquals(first.note, 'You said "very very big"');
  const fronts = review.cards.map((c: { front: string }) => c.front.toLowerCase());
  assert(!fronts.some((f: string) => f.startsWith("it helps") || f === "same"));
  // The rest of today's 5 come from the 20 topic banks.
  assertEquals(review.cards.filter((c: { source: string }) => c.source === "bank").length, 4);
  const words = (await admin.from("vocab_words").select("topic")).data!;
  assertEquals(new Set(words.map((w) => w.topic)).size, 20);
});

Deno.test("model answers: free to read when asked, never sent with the prompt, table closed", opts, async () => {
  const { db } = await newUser();
  // A free student can read the model for a Pro mock prompt.
  const mock = await testId("writing-mock-1");
  const { data, error } = await db.rpc("get_model_answer", { p_test_id: mock });
  assertEquals(error, null);
  assertEquals(data.module, "writing");
  assert(data.body.answer.length > 1000, "the essay comes back");
  assert(data.body.notes.every((n: { quote: string }) => data.body.answer.includes(n.quote)), "every note quotes the essay");
  // Speaking: one answer per question.
  const { data: sp } = await db.rpc("get_model_answer", { p_test_id: await testId("speaking-book") });
  assertEquals(sp.body.part1.length, sp.extra.part1.length);
  assertEquals(sp.body.part3.length, sp.extra.part3.length);
  // Not a Writing or Speaking test: nothing.
  const { data: none } = await db.rpc("get_model_answer", { p_test_id: await testId("reading-rooftop-farms") });
  assertEquals(none, null);
  // The list has every model.
  const { data: ids } = await db.rpc("list_model_answers");
  assert((ids as string[]).includes(mock));
  // The prompt itself never carries the model.
  const { data: test } = await db.rpc("get_test", { p_test: await testId("writing-t2-online-learning") });
  assertEquals(JSON.stringify(test).includes("as long as universities keep some face-to-face contact"), false);
  // No direct reads, and no anonymous calls.
  const { error: direct } = await db.from("model_answers").select("body_json").limit(1);
  assert(direct, "model_answers must not be readable directly");
  const anon = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error: anonErr } = await anon.rpc("get_model_answer", { p_test_id: mock });
  assert(anonErr, "anon can't call get_model_answer");
});

Deno.test("mock Reading: three passages marked together out of 40", opts, async () => {
  const { db } = await newUser();
  const { data: keys } = await admin.rpc("create_access_keys", { p_product: "pro_month", p_count: 1 });
  await db.rpc("redeem_access_key", { p_code: (keys as string[])[0] });
  const { data: mockId } = await db.rpc("start_mock");
  // Answer every question of passage 1 correctly (the key is read with the service role).
  const { data: p1 } = await admin.from("tests_bank").select("id, answers_json").eq("slug", "reading-mock-1").single();
  const answers = Object.fromEntries((p1!.answers_json as { id: string; accepted: string[] }[]).map((a) => [a.id, a.accepted[0]]));
  const { data: r1 } = await db.rpc("submit_objective_attempt", { p_test: p1!.id, p_answers: answers, p_context: "mock", p_mock: mockId });
  assertEquals(r1.correct, r1.total);
  for (const slug of ["reading-mock-1-p2", "reading-mock-1-p3"]) {
    await db.rpc("submit_objective_attempt", { p_test: await testId(slug), p_answers: {}, p_context: "mock", p_mock: mockId });
  }
  const { data: mock } = await db.from("mock_sessions").select("bands_json").eq("id", mockId).single();
  // 10 of 40 → band 4.0 (not the 9.0 that passage 1 alone would give).
  const { data: expected } = await admin.rpc("raw_to_band", { p_correct: r1.total, p_total: 40, p_module: "reading" });
  assertEquals(Number(mock!.bands_json.reading), Number(expected));
  assertEquals(Number(expected), 4);
});

Deno.test("mock Listening: four parts marked together out of 40", opts, async () => {
  const { db } = await newUser();
  const { data: keys } = await admin.rpc("create_access_keys", { p_product: "pro_month", p_count: 1 });
  await db.rpc("redeem_access_key", { p_code: (keys as string[])[0] });
  const { data: mockId } = await db.rpc("start_mock");
  const { data: p1 } = await admin.from("tests_bank").select("id, answers_json").eq("slug", "listening-mock-1").single();
  const answers = Object.fromEntries((p1!.answers_json as { id: string; accepted: string[] }[]).map((a) => [a.id, a.accepted[0]]));
  const { data: r1 } = await db.rpc("submit_objective_attempt", { p_test: p1!.id, p_answers: answers, p_context: "mock", p_mock: mockId });
  assertEquals(r1.correct, 10);
  const three = await db.from("mock_sessions").select("bands_json").eq("id", mockId).single();
  for (const slug of ["listening-mock-1-p2", "listening-mock-1-p3"]) {
    await db.rpc("submit_objective_attempt", { p_test: await testId(slug), p_answers: {}, p_context: "mock", p_mock: mockId });
  }
  const { data: partway } = await db.from("mock_sessions").select("bands_json").eq("id", mockId).single();
  assertEquals(partway!.bands_json.listening, undefined);
  assertEquals(three.data!.bands_json.listening, undefined);
  await db.rpc("submit_objective_attempt", { p_test: await testId("listening-mock-1-p4"), p_answers: {}, p_context: "mock", p_mock: mockId });
  const { data: mock } = await db.from("mock_sessions").select("bands_json").eq("id", mockId).single();
  // 10 of 40 on the Listening scale → 4.0 (Part 1 alone would give 9.0).
  assertEquals(Number(mock!.bands_json.listening), 4);
});

Deno.test("examiner review: a credit buys one blind human review, returned to the student", opts, async () => {
  const { db, id } = await newUser();
  const t = await testId("writing-diagnostic");
  const graded = await invoke(db, "evaluate-writing", { test_id: t, essay: ESSAY, context: "practice" });
  const attemptId = graded.data.attempt_id as string;

  // No credit yet, and the student can't give themselves one.
  assertEquals((await db.rpc("request_examiner_review", { p_attempt: attemptId })).data.error, "no_credit");
  assert((await db.from("users").update({ review_credits: 5 }).eq("id", id)).error !== null);
  const { data: keys } = await admin.rpc("create_access_keys", { p_product: "examiner_review", p_count: 1 });
  assertEquals((await db.rpc("redeem_access_key", { p_code: (keys as string[])[0] })).data.product, "examiner_review");

  // Request, cancel (credit back), request again.
  const first = (await db.rpc("request_examiner_review", { p_attempt: attemptId })).data;
  assertEquals(first.ok, true);
  assertEquals((await db.rpc("request_examiner_review", { p_attempt: attemptId })).data.error, "already");
  assertEquals((await db.rpc("cancel_examiner_review", { p_review: first.review_id })).data, true);
  const req = (await db.rpc("request_examiner_review", { p_attempt: attemptId })).data;
  assertEquals(req.ok, true);
  const { data: me } = await db.from("users").select("review_credits").eq("id", id).single();
  assertEquals(me!.review_credits, 0);
  // The student sees the review but not the calibration copy of the AI marks.
  assert((await db.from("examiner_reviews").select("ai_band").eq("id", req.review_id)).error !== null);

  // Non-markers can't see the queue or claim.
  assert((await db.rpc("examiner_queue")).error !== null);
  assertEquals((await db.rpc("is_examiner")).data, false);

  // A marker claims it and sees the essay, but not who wrote it or the AI marks.
  const marker = await newUser();
  await admin.from("examiners").insert({ user_id: marker.id, name: "Test marker" });
  assertEquals((await marker.db.rpc("is_examiner")).data, true);
  const queue = (await marker.db.rpc("examiner_queue")).data as { id: string }[];
  assert(queue.some((q) => q.id === req.review_id));
  assertEquals((await marker.db.rpc("examiner_get", { p_review: req.review_id })).data, null);
  assertEquals((await marker.db.rpc("examiner_claim", { p_review: req.review_id })).data, true);
  const task = (await marker.db.rpc("examiner_get", { p_review: req.review_id })).data;
  assertEquals(task.answer, ESSAY);
  const text = JSON.stringify(task);
  assert(!text.includes(id) && !text.includes("overall_band") && !text.includes("criteria"));
  // A second marker can't take a claimed review.
  const other = await newUser();
  await admin.from("examiners").insert({ user_id: other.id, name: "Other marker" });
  assertEquals((await other.db.rpc("examiner_claim", { p_review: req.review_id })).data, false);

  // Marks must be half bands and notes must quote the essay.
  const criteria = { task_response: 6, coherence_cohesion: 6.5, lexical_resource: 6, grammar_accuracy: 5.5 };
  const summary = "A clear position with relevant ideas; accuracy limits the band.";
  const bad = await marker.db.rpc("examiner_return", { p_review: req.review_id, p_criteria: { ...criteria, grammar_accuracy: 5.3 }, p_comments: { summary, notes: [] } });
  assertEquals(bad.data.error, "bad_score");
  const quote = ESSAY.split(" ").slice(0, 4).join(" ");
  const badNote = await marker.db.rpc("examiner_return", { p_review: req.review_id, p_criteria: criteria, p_comments: { summary, notes: [{ quote: "words that are not there", note: "x", criterion: "grammar_accuracy" }] } });
  assertEquals(badNote.data.error, "bad_note");
  const done = await marker.db.rpc("examiner_return", {
    p_review: req.review_id, p_criteria: criteria,
    p_comments: { summary, notes: [{ quote, note: "A clear opening.", criterion: "coherence_cohesion" }] },
  });
  assertEquals(done.data.ok, true);
  assertEquals(Number(done.data.overall_band), 6);

  // The student gets it back.
  const { data: back } = await db.from("examiner_reviews").select("status, overall_band, criteria_json, comments_json").eq("attempt_id", attemptId).single();
  assertEquals(back!.status, "returned");
  assertEquals(Number(back!.overall_band), 6);
  assertEquals(back!.comments_json.notes.length, 1);
  // And the calibration row keeps both marks.
  const { data: cal } = await admin.from("examiner_reviews").select("ai_band, overall_band").eq("id", req.review_id).single();
  assert(cal!.ai_band !== null && cal!.overall_band !== null);
});

Deno.test("examiner review: markers never see or claim their own answers", opts, async () => {
  const { db, id } = await newUser();
  await admin.from("examiners").insert({ user_id: id, name: "Self marker" });
  const graded = await invoke(db, "evaluate-writing", { test_id: await testId("writing-diagnostic"), essay: ESSAY, context: "practice" });
  await admin.from("users").update({ review_credits: 1 }).eq("id", id);
  const req = (await db.rpc("request_examiner_review", { p_attempt: graded.data.attempt_id })).data;
  assertEquals(req.ok, true);
  const queue = (await db.rpc("examiner_queue")).data as { id: string }[];
  assert(!queue.some((q) => q.id === req.review_id));
  assertEquals((await db.rpc("examiner_claim", { p_review: req.review_id })).data, false);
});

Deno.test("funnel: paywall views are logged once a day without text; only the owner reads the report", opts, async () => {
  const { db, id } = await newUser();
  await db.rpc("log_paywall_view", { p_from: "writing" });
  await db.rpc("log_paywall_view", { p_from: "writing" });
  await db.rpc("log_paywall_view", { p_from: "<script>anything free text</script>" });
  const { data: rows } = await admin.from("app_events").select("name, detail").eq("user_id", id).order("detail");
  assertEquals(rows, [{ name: "paywall_view", detail: "" }, { name: "paywall_view", detail: "writing" }]);
  // Students can't read events or run the report.
  assert((await db.from("app_events").select("detail")).error !== null);
  assert((await db.rpc("funnel", { p_from: "2026-01-01", p_to: "2030-01-01" })).error !== null);
  const today = new Date().toISOString().slice(0, 10);
  const { data: funnel, error } = await admin.rpc("funnel", { p_from: today, p_to: today });
  assertEquals(error, null);
  const steps = funnel as { step: number; people: number }[];
  assertEquals(steps.length, 8);
  assert(steps[0].people >= 1 && steps[6].people >= 1);
  assert(steps.every((s, i) => i < 2 || s.people <= steps[0].people));
  assertEquals((await admin.rpc("paywall_reasons", { p_from: today, p_to: today })).error, null);
});
