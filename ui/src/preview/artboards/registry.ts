import type { Artboard } from "../artboard";
import { home } from "./home";
import { notifications } from "./notifications";
import { palette } from "./palette";
import { signin } from "./signin";
import { signingin } from "./signingin";
import { starting } from "./starting";
import { welcome } from "./welcome";
import { welcomefilters } from "./welcomefilters";
import { welcomekeys } from "./welcomekeys";

export const artboards: Readonly<Record<string, Artboard>> = {
  Home: home,
  Notifications: notifications,
  Palette: palette,
  SignIn: signin,
  SigningIn: signingin,
  Starting: starting,
  Welcome: welcome,
  WelcomeFilters: welcomefilters,
  WelcomeKeys: welcomekeys,
};
