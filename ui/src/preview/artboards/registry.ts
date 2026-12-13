import type { Artboard } from "../artboard";
import { hints } from "./hints";
import { bookmarks } from "./bookmarks";
import { accounts } from "./accounts";
import { caughtup } from "./caughtup";
import { expired } from "./expired";
import { assistant } from "./assistant";
import { composer } from "./composer";
import { filtered } from "./filtered";
import { filterrules } from "./filterrules";
import { find } from "./find";
import { columns } from "./columns";
import { compact } from "./compact";
import { digest } from "./digest";
import { expanded } from "./expanded";
import { focus } from "./focus";
import { history } from "./history";
import { home } from "./home";
import { homedim } from "./homedim";
import { homelight } from "./homelight";
import { homepaper } from "./homepaper";
import { homeviolet } from "./homeviolet";
import { hover } from "./hover";
import { menuBar } from "./menubar";
import { list } from "./list";
import { lists } from "./lists";
import { layout } from "./layout";
import { inspector } from "./inspector";
import { linked } from "./linked";
import { notifications } from "./notifications";
import { notificationsdim } from "./notificationsdim";
import { offline } from "./offline";
import { palette } from "./palette";
import { postPiece } from "./post";
import { postMenu } from "./postmenu";
import { sidebarPiece } from "./sidebar";
import { themed } from "./theme";
import { signin } from "./signin";
import { signingin } from "./signingin";
import { starting } from "./starting";
import { welcome } from "./welcome";
import { welcomefilters } from "./welcomefilters";
import { welcomekeys } from "./welcomekeys";
import { profile } from "./profile";
import { profilemedia } from "./profilemedia";
import { results } from "./results";
import { search } from "./search";
import { thread } from "./thread";
import { threadlight } from "./threadlight";
import { plugins } from "./plugins";
import { settings } from "./settings";
import { palettepeople } from "./palettepeople";
import { shortcuts } from "./shortcuts";
import { translate } from "./translate";
import { viewer } from "./viewer";
import { reader } from "./reader";
import { split } from "./split";

export const artboards: Readonly<Record<string, Artboard>> = {
  Columns: columns,
  Compact: compact,
  Digest: digest,
  Expanded: expanded,
  Focus: focus,
  History: history,
  Home: home,
  HomeLight: homelight,
  HomeDim: homedim,
  HomePaper: homepaper,
  HomeViolet: homeviolet,
  HomeNarrow: home,
  Hover: hover,
  MenuBar: menuBar,
  Linked: linked,
  Notifications: notifications,
  NotificationsDim: notificationsdim,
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
  SignIn: signin,
  SigningIn: signingin,
  Starting: starting,
  Welcome: welcome,
  WelcomeFilters: welcomefilters,
  WelcomeKeys: welcomekeys,
  Thread: thread,
  ThreadLight: threadlight,
  Profile: profile,
  ProfileMedia: profilemedia,
  Search: search,
  Results: results,
  Bookmarks: bookmarks,
  Lists: lists,
  List: list,
  Settings: settings,
  Layout: layout,
  Plugins: plugins,
  Accounts: accounts,
  Offline: offline,
  Expired: expired,
  CaughtUp: caughtup,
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
  Reader: reader,
  Split: split,
};
