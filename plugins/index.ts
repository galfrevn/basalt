import type { Plugin } from "@basalt/sdk";

import { actions } from "./actions";
import { appearance } from "./appearance";
import { destinations } from "./destinations";
import { layout } from "./layout";
import { navigation } from "./navigation";
import { panels } from "./panels";
import { search } from "./search";
import { tabs } from "./tabs";

export const plugins: readonly Plugin[] = [
  navigation,
  actions,
  destinations,
  search,
  tabs,
  appearance,
  layout,
  panels,
];
