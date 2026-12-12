import type { Plugin } from "@basalt/sdk";

import { actions } from "./actions";
import { appearance } from "./appearance";
import { destinations } from "./destinations";
import { layout } from "./layout";
import { media } from "./media";
import { navigation } from "./navigation";
import { palette } from "./palette";
import { panels } from "./panels";
import { quiet } from "./quiet";
import { search } from "./search";
import { tabs } from "./tabs";

export const plugins: readonly Plugin[] = [
  navigation,
  media,
  palette,
  actions,
  destinations,
  search,
  tabs,
  appearance,
  layout,
  panels,
  quiet,
];
