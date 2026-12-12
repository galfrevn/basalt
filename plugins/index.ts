import type { Plugin } from "@basalt/sdk";

import { appearance } from "./appearance";
import { destinations } from "./destinations";
import { layout } from "./layout";
import { media } from "./media";
import { navigation } from "./navigation";
import { panels } from "./panels";
import { search } from "./search";
import { tabs } from "./tabs";

export const plugins: readonly Plugin[] = [
  navigation,
  media,
  destinations,
  search,
  tabs,
  appearance,
  layout,
  panels,
];
