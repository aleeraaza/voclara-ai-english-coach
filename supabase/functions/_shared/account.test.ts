// Run with: deno test supabase/functions/_shared
import { assertEquals } from "jsr:@std/assert@1";
import { type AudioBucket, removeUserAudio } from "./account.ts";

function fakeBucket(files: string[]): AudioBucket & { files: string[] } {
  return {
    files,
    list(prefix, { limit, offset }) {
      const mine = this.files.filter((f) => f.startsWith(`${prefix}/`)).map((f) => ({ name: f.slice(prefix.length + 1) }));
      return Promise.resolve({ data: mine.slice(offset, offset + limit), error: null });
    },
    remove(paths) {
      this.files = this.files.filter((f) => !paths.includes(f));
      return Promise.resolve({ error: null });
    },
  };
}

Deno.test("removes only the user's own recordings, across pages", async () => {
  const mine = Array.from({ length: 230 }, (_, i) => `u1/${i}.m4a`);
  const bucket = fakeBucket([...mine, "u2/keep.m4a"]);
  assertEquals(await removeUserAudio(bucket, "u1"), 230);
  assertEquals(bucket.files, ["u2/keep.m4a"]);
});

Deno.test("a user with no recordings is fine", async () => {
  assertEquals(await removeUserAudio(fakeBucket([]), "u1"), 0);
});
