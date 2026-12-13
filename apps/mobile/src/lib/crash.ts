// Crash reports (Sentry). Off unless EXPO_PUBLIC_SENTRY_DSN is set in the EAS environment,
// and never on the web. Reports carry the error, the app version and the device model, and
// nothing a student wrote or said: no request bodies, no console output, no user details.
// The Privacy Policy (lib/legal.ts) names Sentry; keep it in step if this changes.
import * as Sentry from "@sentry/react-native";
import type { ComponentType } from "react";
import { Platform } from "react-native";

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

export const crashReportsOn = !!DSN && Platform.OS !== "web" && !__DEV__;

/** Breadcrumbs that could hold student text: console output and network bodies. */
export function keepBreadcrumb(category: string | undefined): boolean {
  return category !== "console" && category !== "xhr" && category !== "fetch";
}

if (crashReportsOn) {
  Sentry.init({
    dsn: DSN,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeBreadcrumb: (crumb) => (keepBreadcrumb(crumb.category) ? crumb : null),
    beforeSend: (event) => {
      delete event.request;
      delete event.user;
      delete event.extra;
      return event;
    },
  });
}

/** Wraps the root component so render errors are reported (a no-op when reports are off). */
export function withCrashReports(Root: ComponentType<Record<string, unknown>>): ComponentType<Record<string, unknown>> {
  return crashReportsOn ? Sentry.wrap(Root) : Root;
}
