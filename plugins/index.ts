import type { Plugin } from "@basalt/sdk";

import { appearance } from "./appearance";
import { destinations } from "./destinations";
import { layout } from "./layout";
import { navigation } from "./navigation";
import { panels } from "./panels";
import { tabs } from "./tabs";

export const plugins: readonly Plugin[] = [
  navigation,
  destinations,
  tabs,
  appearance,
  layout,
  panels,
];
