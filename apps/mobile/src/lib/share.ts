// Words for sharing results and inviting friends. Pure, so they're unit-tested; the share
// sheet itself lives in src/features/share/share.ts.
import { APP_NAME, TAGLINE } from "./brand";

/** "I'm at about 6.0 in IELTS-style practice, aiming for 7.0..." plus the invite code. */
export function resultShareText(band: number, target: number, code: string | null | undefined): string {
  const level =
    band >= target
      ? `I'm already at about ${band.toFixed(1)} in ${TAGLINE}, my target is ${target.toFixed(1)}!`
      : `I'm at about ${band.toFixed(1)} in ${TAGLINE}, aiming for ${target.toFixed(1)}.`;
  return code ? `${level} Try ${APP_NAME} with my code ${code} and get a free speaking check.` : `${level} Try ${APP_NAME}.`;
}

/** The invite message from Profile. */
export function inviteText(code: string): string {
  return `I'm preparing with ${APP_NAME} (${TAGLINE}). Join with my code ${code} and we both get a free speaking check.`;
}

/** Codes are 8 letters/numbers; people type them in any case and with stray spaces. */
export function normaliseCode(input: string): string {
  return input.replace(/\s+/g, "").toUpperCase();
}
