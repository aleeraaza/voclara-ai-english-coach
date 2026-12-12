import { assertEquals } from "jsr:@std/assert@1";
import { cleanFollowups, examinerSsml, mp3Ms } from "./followups.ts";

const STANDARD = ["Why do people read?", "Will books disappear?", "Should schools teach reading?", "Is reading online the same?", "Extra?"];

Deno.test("cleanFollowups keeps up to 4 good questions", () => {
  const r = cleanFollowups(
    { questions: ["Why do parks matter in big cities?", "why do parks matter in big cities?", "Too short?", "Not a question.", "How have parks changed over the years?", "Should cities spend more money on public spaces?", "Who should look after parks?", "One more question that should be dropped?"] },
    STANDARD,
  );
  assertEquals(r.dynamic, true);
  assertEquals(r.questions, [
    "Why do parks matter in big cities?",
    "How have parks changed over the years?",
    "Should cities spend more money on public spaces?",
    "Who should look after parks?",
  ]);
});

Deno.test("cleanFollowups falls back to the standard questions", () => {
  assertEquals(cleanFollowups({ questions: ["Is this one fine and long enough?", 4, "<b>Why is this here?</b>"] }, STANDARD), {
    questions: STANDARD.slice(0, 4),
    dynamic: false,
  });
  assertEquals(cleanFollowups(null, STANDARD).dynamic, false);
});

Deno.test("mp3Ms and examinerSsml", () => {
  assertEquals(mp3Ms(6000), 1000);
  assertEquals(
    examinerSsml("en-GB-SoniaNeural", "Is it 'fair' & <good>?"),
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-GB"><voice name="en-GB-SoniaNeural">Is it &apos;fair&apos; &amp; &lt;good&gt;?</voice></speak>`,
  );
});
