// Makes t("...") type-checked: an unknown key or a missing {{value}} is a compile error.
import "i18next";

import type { resources, defaultNS } from "./index";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: typeof defaultNS;
    resources: (typeof resources)["en"];
  }
}
