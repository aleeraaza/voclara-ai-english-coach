import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new HttpError(500, "server_misconfigured", `${name} is not set`);
  return value;
}

/** Service-role client: bypasses RLS, so only use it after checking the user. */
export function adminClient(): SupabaseClient {
  return createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
}

/** The signed-in user from the request's bearer token, or a 401. */
export async function requireUser(req: Request): Promise<User> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) throw new HttpError(401, "unauthorized", "Sign in first.");
  const token = authHeader.slice("Bearer ".length);
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "unauthorized", "Sign in first.");
  return data.user;
}

/** Guests (anonymous "try before sign-up" users) have no email or Google attached yet. */
export function isGuest(user: Pick<User, "is_anonymous">): boolean {
  return user.is_anonymous === true;
}

/**
 * Like requireUser, but refuses guests with 403 account_required. Use it for anything that
 * spends money (AI grading), so a reinstall can't mint endless free credits.
 */
export async function requireFullAccount(req: Request): Promise<User> {
  const user = await requireUser(req);
  if (isGuest(user)) {
    throw new HttpError(403, "account_required", "Create a free account to get AI feedback.");
  }
  return user;
}

/** Wraps a handler with CORS, JSON errors and no transcript/essay logging. */
export function serve(handler: (req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    try {
      return await handler(req);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.code, message: err.message }, err.status);
      // Log the error type only: messages can contain student essays.
      console.error("unhandled error", err instanceof Error ? err.name : typeof err);
      return json({ error: "internal", message: "Something went wrong. Please try again." }, 500);
    }
  });
}
