import type { Artboard } from "../artboard";
import { home } from "./home";
import { homedim } from "./homedim";
import { homelight } from "./homelight";
import { homepaper } from "./homepaper";
import { homeviolet } from "./homeviolet";
import { notifications } from "./notifications";
import { notificationsdim } from "./notificationsdim";
import { palette } from "./palette";

export const artboards: Readonly<Record<string, Artboard>> = {
  Home: home,
  HomeLight: homelight,
  HomeDim: homedim,
  HomePaper: homepaper,
  HomeViolet: homeviolet,
  HomeNarrow: home,
  Notifications: notifications,
  NotificationsDim: notificationsdim,
  Palette: palette,
};
