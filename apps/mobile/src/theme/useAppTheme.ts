import { palette } from "./tokens";

const theme = { colors: palette } as const;

/** Raw theme colours for places that can't take a className (icons, status bar). Light only. */
export function useAppTheme() {
  return theme;
}
