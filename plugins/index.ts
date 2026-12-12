import type { Plugin } from "@basalt/sdk";

import { actions } from "./actions";
import { appearance } from "./appearance";
import { bridge } from "./bridge";
import { conversation } from "./conversation";
import { destinations } from "./destinations";
import { focus } from "./focus";
import { inspector } from "./inspector";
import { layout } from "./layout";
import { media } from "./media";
import { navigation } from "./navigation";
import { palette } from "./palette";
import { panels } from "./panels";
import { quiet } from "./quiet";
import { reader } from "./reader";
import { search } from "./search";
import { share } from "./share";
import { tabs } from "./tabs";

export const plugins: readonly Plugin[] = [
  navigation,
  media,
  palette,
  actions,
  destinations,
  focus,
  inspector,
  search,
  share,
  tabs,
  appearance,
  bridge,
  layout,
  panels,
  quiet,
  reader,
  conversation,
];
