import type { Artboard } from "../artboard";
import { accounts } from "./accounts";
import { caughtup } from "./caughtup";
import { expired } from "./expired";
import { home } from "./home";
import { layout } from "./layout";
import { notifications } from "./notifications";
import { offline } from "./offline";
import { palette } from "./palette";
import { plugins } from "./plugins";
import { settings } from "./settings";

export const artboards: Readonly<Record<string, Artboard>> = {
  Home: home,
  Notifications: notifications,
  Palette: palette,
  Settings: settings,
  Layout: layout,
  Plugins: plugins,
  Accounts: accounts,
  Offline: offline,
  Expired: expired,
  CaughtUp: caughtup,
};
