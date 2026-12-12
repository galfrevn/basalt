import type { Plugin } from "@basalt/sdk";

import { appearance } from "./appearance";
import { destinations } from "./destinations";
import { layout } from "./layout";
import { navigation } from "./navigation";
import { palette } from "./palette";
import { panels } from "./panels";
import { search } from "./search";
import { tabs } from "./tabs";

export const plugins: readonly Plugin[] = [
  navigation,
  palette,
  destinations,
  search,
  tabs,
  appearance,
  layout,
  panels,
];
