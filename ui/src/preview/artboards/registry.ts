import type { Artboard } from "../artboard";
import { home } from "./home";
import { homedim } from "./homedim";
import { homelight } from "./homelight";
import { homepaper } from "./homepaper";
import { homeviolet } from "./homeviolet";
import { notifications } from "./notifications";
import { notificationsdim } from "./notificationsdim";
import { palette } from "./palette";
import { signin } from "./signin";
import { signingin } from "./signingin";
import { starting } from "./starting";
import { welcome } from "./welcome";
import { welcomefilters } from "./welcomefilters";
import { welcomekeys } from "./welcomekeys";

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
  SignIn: signin,
  SigningIn: signingin,
  Starting: starting,
  Welcome: welcome,
  WelcomeFilters: welcomefilters,
  WelcomeKeys: welcomekeys,
};
