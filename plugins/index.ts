import type { Plugin } from "@basalt/sdk";

import { accounts } from "./accounts";
import { actions } from "./actions";
import { appearance } from "./appearance";
import { assistant } from "./assistant";
import { bridge } from "./bridge";
import { conversation } from "./conversation";
import { destinations } from "./destinations";
import { digest } from "./digest";
import { find } from "./find";
import { focus } from "./focus";
import { history } from "./history";
import { hints } from "./hints";
import { hover } from "./hover";
import { inspector } from "./inspector";
import { layout } from "./layout";
import { links } from "./links";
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
  accounts,
  history,
  hints,
  focus,
  find,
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
  links,
  hover,
  assistant,
  digest,
];
