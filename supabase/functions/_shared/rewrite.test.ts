import { assertEquals, assertThrows } from "jsr:@std/assert@1";

import { HttpError } from "./http.ts";
import { checkRewrite, MAX_REWRITES, rewriteRoot, sameEssay } from "./rewrite.ts";

const source = { id: "a1", user_id: "u1", test_id: "t1", module: "writing", rewrite_of: null, user_input_text: "My essay." };

Deno.test("rewriteRoot returns the first essay of the chain", () => {
  assertEquals(rewriteRoot(source, "u1", "t1"), "a1");
  assertEquals(rewriteRoot({ ...source, id: "a2", rewrite_of: "a1" }, "u1", "t1"), "a1");
});

Deno.test("rewriteRoot refuses someone else's essay, another task or another module", () => {
  const code = (fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      return (e as HttpError).code;
    }
    return "none";
  };
  assertEquals(code(() => rewriteRoot(null, "u1", "t1")), "not_found");
  assertEquals(code(() => rewriteRoot(source, "u2", "t1")), "not_found");
  assertEquals(code(() => rewriteRoot(source, "u1", "t2")), "bad_request");
  assertEquals(code(() => rewriteRoot({ ...source, module: "speaking" }, "u1", "t1")), "bad_request");
});

Deno.test("sameEssay ignores spacing and case only", () => {
  assertEquals(sameEssay("Cities  are\nbusy.", "cities are busy."), true);
  assertEquals(sameEssay("Cities are busy.", "Cities are crowded."), false);
});

Deno.test("checkRewrite needs Pro, a free slot and a changed essay", () => {
  const ok = { isPro: true, rewritesSoFar: 0, essay: "New text.", previous: "Old text." };
  checkRewrite(ok);
  assertThrows(() => checkRewrite({ ...ok, isPro: false }), HttpError, "part of Pro");
  assertThrows(() => checkRewrite({ ...ok, rewritesSoFar: MAX_REWRITES }), HttpError, "times");
  assertThrows(() => checkRewrite({ ...ok, essay: " old  TEXT. " }), HttpError, "Change your essay");
});
