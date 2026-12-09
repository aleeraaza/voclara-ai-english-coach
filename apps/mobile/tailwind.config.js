/** @type {import('tailwindcss').Config} */
// Bento theme (PREMIUM_PLAN.md 1.1). Raw values mirror src/theme/tokens.ts: change both.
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
        // Pip blue: focus, progress, selected.
        brand: { DEFAULT: "#2F45E6", soft: "#EEF0FF", text: "#2338C4" },
        // Yellow marker behind proof sentences.
        marker: "#FFE58A",
        success: { DEFAULT: "#0B7A3E", soft: "#E7F6EE" },
        danger: { DEFAULT: "#C62F2F", soft: "#FDECEC" },
        "danger-strong": "#B42424",
        charcoal: "#15171C",
        shade: "#000000",

        // Legacy v2 names, remapped onto Bento while older screens are rebuilt.
        // Don't use them in new code.
        lime: { DEFAULT: "#EEF0FF", soft: "#EEF0FF" },
        orange: { DEFAULT: "#FFE58A", soft: "#FFF6D1" },
        purple: { DEFAULT: "#2F45E6", soft: "#EEF0FF" },
        coral: "#C62F2F",

        // Theme surfaces (CSS variables in global.css, mirrored in src/theme/tokens.ts)
        surface: token("surface"),
        paper: token("paper"),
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
        // same theme so both sets of components match.
        background: token("surface"),
        foreground: token("ink"),
        primary: { DEFAULT: token("inverse"), foreground: token("on-inverse") },
        secondary: { DEFAULT: token("field"), foreground: token("ink") },
        accent: { DEFAULT: token("field"), foreground: token("ink") },
        destructive: { DEFAULT: "#C62F2F", foreground: "#FFFFFF" },
        border: token("line"),
        input: token("line"),
        ring: "#2F45E6",
      },
      // Outfit (SIL Open Font License) for everything; bands use font-bold at display size.
      fontFamily: {
        regular: ["Outfit_400Regular"],
        medium: ["Outfit_500Medium"],
        semibold: ["Outfit_600SemiBold"],
        bold: ["Outfit_700Bold"],
      },
      fontSize: {
        display: ["48px", { lineHeight: "52px", letterSpacing: "-1.4px" }],
        title: ["28px", { lineHeight: "33px", letterSpacing: "-0.5px" }],
        heading: ["18px", { lineHeight: "24px" }],
        body: ["15px", { lineHeight: "22px" }],
        caption: ["13px", { lineHeight: "18px" }],
      },
      borderRadius: {
        card: "24px",
        option: "16px",
        field: "14px",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
