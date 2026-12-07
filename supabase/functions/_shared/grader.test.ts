import { assertEquals } from "jsr:@std/assert@1";

import { providerFor, unclearWords } from "./grader.ts";

Deno.test("unclearWords joins tokens into words and keeps only unsure ones", () => {
  const logprobs = [
    { token: "I", logprob: -0.01 },
    { token: " like", logprob: -0.02 },
    { token: " the", logprob: -0.01 },
    { token: " envir", logprob: -0.1 },
    { token: "onment", logprob: -1.7 }, // one unsure piece makes the whole word unclear
    { token: ",", logprob: -0.001 },
    { token: " um", logprob: -2.0 }, // too short to drill
    { token: " comfortable", logprob: -0.9 },
  ];
  assertEquals(unclearWords(logprobs), ["environment", "comfortable"]);
});

Deno.test("unclearWords tolerates missing or odd input", () => {
  assertEquals(unclearWords(undefined), []);
  assertEquals(unclearWords([{ token: 3 }, null, { token: " fine", logprob: -0.1 }]), []);
});

Deno.test("providerFor uses the per-skill setting, then GRADER_PROVIDER, then fake", () => {
  const from = (vars: Record<string, string>) => (name: string) => vars[name];
  assertEquals(providerFor("writing", from({})), "fake");
  const split = from({ GRADER_PROVIDER: "gemini", GRADER_PROVIDER_WRITING: "openai" });
  assertEquals(providerFor("writing", split), "openai");
  assertEquals(providerFor("placement_writing", split), "openai");
  assertEquals(providerFor("speaking", split), "gemini");
  assertEquals(providerFor("transcribe", split), "gemini");
  assertEquals(providerFor("placement_speaking", split), "gemini");
});
