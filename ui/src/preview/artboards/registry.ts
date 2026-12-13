import type { Artboard } from "../artboard";
import { hints } from "./hints";
import { home } from "./home";
import { hover } from "./hover";
import { menuBar } from "./menubar";
import { notifications } from "./notifications";
import { palette } from "./palette";
import { postPiece } from "./post";
import { postMenu } from "./postmenu";
import { sidebarPiece } from "./sidebar";
import { themed } from "./theme";

export const artboards: Readonly<Record<string, Artboard>> = {
  Home: home,
  Hover: hover,
  MenuBar: menuBar,
  Notifications: notifications,
  Palette: palette,
  PostMenu: postMenu,
  Hints: hints,
  Post: postPiece("#1C2B38"),
  PostLight: themed(postPiece("#D9E4EC"), "light", "blue"),
  PostDim: themed(postPiece("#1C2B38"), "dim", "blue"),
  PostPaper: themed(postPiece("#D9E4EC"), "paper", "orange"),
  PostViolet: themed(postPiece("#1C2B38"), "dark", "violet"),
  Sidebar: sidebarPiece,
  SidebarLight: themed(sidebarPiece, "light", "blue"),
  SidebarDim: themed(sidebarPiece, "dim", "blue"),
  SidebarPaper: themed(sidebarPiece, "paper", "orange"),
  SidebarViolet: themed(sidebarPiece, "dark", "violet"),
};
