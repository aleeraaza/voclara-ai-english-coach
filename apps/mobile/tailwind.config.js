/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  // Light-only app. "class" means dark: styles only apply if code sets a dark class, and
  // nothing does, so a phone in dark mode still gets the light theme.
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Brand accents - PRD 9.1
        lime: { DEFAULT: "#BCEB5B", soft: "#E9F8C8" },
        orange: { DEFAULT: "#FF910C", soft: "#FFE7CC" },
        purple: { DEFAULT: "#8B5CF6", soft: "#EDE5FF" },
        coral: "#FF5A5F",
        success: "#3FAE5A",
        danger: "#E5484D",
        "danger-strong": "#C2292E",
        charcoal: "#242424",
        shade: "#000000",
        // Theme surfaces (CSS variables in global.css, mirrored in src/theme/tokens.ts)
        surface: token("surface"),
        card: { DEFAULT: token("card"), foreground: token("ink") },
        ink: token("ink"),
        // text-muted = secondary text. shadcn's muted-foreground is the same colour.
        muted: { DEFAULT: token("muted"), foreground: token("muted") },
        line: token("line"),
        field: token("field"),
        inverse: token("inverse"),
        "on-inverse": token("on-inverse"),
        "accent-text": token("accent-text"),
        "lime-text": token("lime-text"),
        "purple-text": token("purple-text"),

        // shadcn / React Native Reusables names (src/components/shadcn), mapped onto the
        // PRD palette so both sets of components share one theme.
        background: token("surface"),
        foreground: token("ink"),
        primary: { DEFAULT: token("inverse"), foreground: token("on-inverse") },
        secondary: { DEFAULT: token("field"), foreground: token("ink") },
        accent: { DEFAULT: token("field"), foreground: token("ink") },
        destructive: { DEFAULT: "#E5484D", foreground: "#FFFFFF" },
        border: token("line"),
        input: token("line"),
        ring: "#BCEB5B",
      },
      fontFamily: {
        regular: ["Roboto_400Regular"],
        medium: ["Roboto_500Medium"],
        semibold: ["Roboto_600SemiBold"],
        bold: ["Roboto_700Bold"],
      },
      borderRadius: {
        card: "18px",
        field: "12px",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
