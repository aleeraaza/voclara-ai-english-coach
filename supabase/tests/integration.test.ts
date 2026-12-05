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
  assert(t.transcript.length > 5, "TTS script is sent while there's no audio file");
  const { data } = await db.rpc("submit_objective_attempt", { p_test: tid, p_answers: { q2: "Monday", q5: "80" } });
  const q2 = data.results.find((r: { id: string }) => r.id === "q2");
  assertEquals(q2.correct, false);
  assertEquals(q2.segment, "s5");
  assert(data.transcript.some((l: { id: string }) => l.id === "s5"));
});

Deno.test("writing: band check is free, then credits are used up, then 402", opts, async () => {
  const { db, id } = await newUser();
  const essay = "In modern society many people believe that young people should do unpaid community work. ".repeat(8);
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
  assertEquals(attempt!.prompt_version, "writing-v1");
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
  const essay = "Young people can learn a lot from helping others in their community, and it builds responsibility. ".repeat(6);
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
  await db.rpc("submit_objective_attempt", { p_test: await testId("listening-mock-1"), p_answers: {}, p_context: "mock", p_mock: mockId });
  await db.rpc("submit_objective_attempt", { p_test: await testId("reading-mock-1"), p_answers: {}, p_context: "mock", p_mock: mockId });
  const essay = "Working from home has clear benefits for many employees, although it also brings real challenges. ".repeat(10);
  assertEquals((await invoke(db, "evaluate-writing", { test_id: await testId("writing-mock-1"), essay, context: "mock", mock_id: mockId })).error, null);
  const path = `${id}/mock.m4a`;
  await db.storage.from("speaking-audio").upload(path, new Uint8Array(1024), { contentType: "audio/mp4" });
  assertEquals(
    (await invoke(db, "evaluate-speaking", { test_id: await testId("speaking-mock-1"), recordings: [{ part: 2, path, duration_seconds: 60 }], context: "mock", mock_id: mockId })).error,
    null,
  );
  const { data: mock } = await db.from("mock_sessions").select("completed_at, overall_band, bands_json").eq("id", mockId).single();
  assert(mock!.completed_at, "mock should be complete");
  // listening 1.0 + reading 1.0 + writing 6.0 + speaking 6.0 = 3.5
  assertEquals(Number(mock!.overall_band), 3.5);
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
