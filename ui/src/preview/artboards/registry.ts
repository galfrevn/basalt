import type { Artboard } from "../artboard";
import { home } from "./home";
import { notifications } from "./notifications";
import { palette } from "./palette";

export const artboards: Readonly<Record<string, Artboard>> = {
  Home: home,
  Notifications: notifications,
  Palette: palette,
};
