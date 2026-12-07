// Run with: deno test supabase/functions/_shared
import { assertEquals } from "jsr:@std/assert@1";
import { isGuest } from "./http.ts";

Deno.test("guests (anonymous users) are told apart from full accounts", () => {
  assertEquals(isGuest({ is_anonymous: true }), true);
  assertEquals(isGuest({ is_anonymous: false }), false);
  // Older tokens and accounts made before guest mode have no flag: full accounts.
  assertEquals(isGuest({}), false);
});
