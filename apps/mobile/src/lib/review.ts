// The Play Store rating prompt (expo-store-review). Asked only at a good moment: the
// student has just finished a full daily session and has practised at least 3 days in a
// row. At most once every 90 days, and never more than 3 times; Google also limits how often
// the sheet really appears, so this is a request, not a guarantee.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as StoreReview from "expo-store-review";

const KEY = "review-asked";
const GAP_DAYS = 90;
const MAX_ASKS = 3;
const MIN_STREAK = 3;

export interface ReviewHistory {
  /** When we last asked (ms since epoch), or null. */
  last: number | null;
  count: number;
}

/** Pure rule, so it can be tested: a finished session, a 3-day streak, spaced asks. */
export function shouldAskForReview(history: ReviewHistory, streak: number, now = Date.now()): boolean {
  if (streak < MIN_STREAK || history.count >= MAX_ASKS) return false;
  return history.last == null || now - history.last >= GAP_DAYS * 86_400_000;
}

async function readHistory(): Promise<ReviewHistory> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<ReviewHistory>) : {};
    return { last: typeof parsed.last === "number" ? parsed.last : null, count: typeof parsed.count === "number" ? parsed.count : 0 };
  } catch {
    return { last: null, count: 0 };
  }
}

/** Call after a finished daily session. Does nothing on web or where the store can't rate. */
export async function maybeAskForReview(streak: number): Promise<void> {
  try {
    const history = await readHistory();
    if (!shouldAskForReview(history, streak)) return;
    if (!(await StoreReview.isAvailableAsync()) || !(await StoreReview.hasAction())) return;
    await AsyncStorage.setItem(KEY, JSON.stringify({ last: Date.now(), count: history.count + 1 }));
    await StoreReview.requestReview();
  } catch {
    // A rating prompt is never worth an error on screen.
  }
}
