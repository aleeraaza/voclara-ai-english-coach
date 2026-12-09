// The one place UI text comes from. Screens call `const { t } = useTranslation()` and
// `t("profile.title")`; the English text lives in en.ts. Adding a language later means
// adding a file next to en.ts and a line in `resources`, not touching screens.
import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";

import { en } from "./en";

export const defaultNS = "translation";
export const resources = { en: { translation: en } } as const;

const i18n = createInstance();
void i18n.use(initReactI18next).init({
  resources,
  lng: "en",
  fallbackLng: "en",
  defaultNS,
  // React already escapes text, so i18next must not escape it again.
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
