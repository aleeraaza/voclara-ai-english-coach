// Where the app should be for a given auth state. Must agree with the Stack.Protected
// guards in src/app/_layout.tsx: if "/" sent people to a screen their guard hides, the
// guard would send them back to "/" and the two would loop forever.
export type StartRoute = "/welcome" | "/new-password" | "/onboarding" | "/home";

export function startRoute(state: { signedIn: boolean; recovering: boolean; onboarded: boolean }): StartRoute {
  if (!state.signedIn) return "/welcome";
  if (state.recovering) return "/new-password";
  if (!state.onboarded) return "/onboarding";
  return "/home";
}
