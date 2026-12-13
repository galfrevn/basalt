import type { Artboard } from "../artboard";
import { bookmarks } from "./bookmarks";
import { home } from "./home";
import { list } from "./list";
import { lists } from "./lists";
import { notifications } from "./notifications";
import { palette } from "./palette";
import { profile } from "./profile";
import { profilemedia } from "./profilemedia";
import { results } from "./results";
import { search } from "./search";
import { thread } from "./thread";
import { threadlight } from "./threadlight";

export const artboards: Readonly<Record<string, Artboard>> = {
  Home: home,
  Notifications: notifications,
  Palette: palette,
  Thread: thread,
  ThreadLight: threadlight,
  Profile: profile,
  ProfileMedia: profilemedia,
  Search: search,
  Results: results,
  Bookmarks: bookmarks,
  Lists: lists,
  List: list,
};
