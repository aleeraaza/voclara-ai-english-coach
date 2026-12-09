import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// tailwind-merge only knows Tailwind's built-in sizes. Without this it reads our theme
// sizes (text-title ...) as colours and drops them when a colour like text-ink follows.
// Keep the list in step with fontSize in tailwind.config.js.
const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: ["display", "title", "heading", "body", "caption"] }] } },
});

/** Joins class names and lets later Tailwind classes win (shadcn's `cn`). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
