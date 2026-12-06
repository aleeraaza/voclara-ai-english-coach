import AsyncStorage from "@react-native-async-storage/async-storage";
import { useColorScheme } from "nativewind";
import { useCallback, useEffect } from "react";

import { palette, type Scheme } from "./tokens";

const STORAGE_KEY = "theme-preference";
type Preference = Scheme | "system";

/** Current light/dark scheme plus a setter that remembers the choice (Profile > App Theme). */
export function useAppTheme() {
  const { colorScheme, setColorScheme } = useColorScheme();
  const scheme: Scheme = colorScheme === "dark" ? "dark" : "light";

  const setPreference = useCallback(
    (pref: Preference) => {
      setColorScheme(pref);
      void AsyncStorage.setItem(STORAGE_KEY, pref);
    },
    [setColorScheme],
  );

  return { scheme, colors: palette[scheme], setPreference };
}

/** Restores the saved theme once at start-up. */
export function useRestoreThemePreference() {
  const { setColorScheme } = useColorScheme();
  useEffect(() => {
    void AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (saved === "light" || saved === "dark" || saved === "system") setColorScheme(saved);
    });
  }, [setColorScheme]);
}
