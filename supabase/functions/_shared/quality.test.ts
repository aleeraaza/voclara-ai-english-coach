import { assertEquals } from "jsr:@std/assert@1";

import { answerIssue } from "./quality.ts";

const GOOD =
  "Some people believe that university education should be free for everyone. In my opinion, this is a good idea " +
  "because it gives poor students the same chance as rich students. However, the government would need to pay for it.";

// A weak but genuine answer (band 4-5 English) must never be blocked.
const WEAK =
  "I am agree with this idea. Because student is not have money for study. Government must give free education " +
  "to all people, it is very good for country and peoples.";

const PROMPT =
  "Some people think that university education should be free for all students. To what extent do you agree or disagree?";

Deno.test("genuine answers pass, even with weak grammar", () => {
  assertEquals(answerIssue(GOOD, PROMPT), null);
  assertEquals(answerIssue(WEAK, PROMPT), null);
});

Deno.test("speaking transcripts with pauses and fillers pass", () => {
  assertEquals(answerIssue("Um, I live in Lahore (pause) with my family. It is a big city and, uh, I like the food there very much."), null);
});

Deno.test("keyboard mashing is not English", () => {
  assertEquals(answerIssue("asdkj qwe rtyu zxcv lkjh poiu mnbv asdf ghjk wert yuio cvbn sdfg hjkl qazw sxed crfv tgby"), "not_english");
});

Deno.test("Roman Urdu and Urdu script are not English", () => {
  assertEquals(answerIssue("mera naam ali hai aur main lahore mein rehta hoon mujhe cricket khelna bohat pasand hai"), "not_english");
  assertEquals(answerIssue("میرا نام علی ہے اور میں لاہور میں رہتا ہوں مجھے کرکٹ کھیلنا بہت پسند ہے"), "not_english");
});

Deno.test("one phrase repeated is repetitive", () => {
  assertEquals(answerIssue("this is good ".repeat(20)), "repetitive");
});

Deno.test("an answer copied from the task is caught", () => {
  assertEquals(answerIssue(`${PROMPT} ${PROMPT}`, PROMPT), "copied_prompt");
});

Deno.test("short answers are left to the length rules", () => {
  assertEquals(answerIssue("hello there"), null);
  assertEquals(answerIssue(""), null);
});
