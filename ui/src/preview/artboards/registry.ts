import type { Artboard } from "../artboard";
import { assistant } from "./assistant";
import { composer } from "./composer";
import { filtered } from "./filtered";
import { filterrules } from "./filterrules";
import { find } from "./find";
import { home } from "./home";
import { inspector } from "./inspector";
import { notifications } from "./notifications";
import { palette } from "./palette";
import { palettepeople } from "./palettepeople";
import { shortcuts } from "./shortcuts";
import { translate } from "./translate";
import { viewer } from "./viewer";

export const artboards: Readonly<Record<string, Artboard>> = {
  Home: home,
  Notifications: notifications,
  Palette: palette,
  Composer: composer,
  Filtered: filtered,
  Shortcuts: shortcuts,
  Viewer: viewer,
  Find: find,
  PalettePeople: palettepeople,
  Translate: translate,
  FilterRules: filterrules,
  Assistant: assistant,
  Inspector: inspector,
};
