import { describe, expect, test } from "bun:test";
import { shownSurface, type Surface } from "@basalt/sdk";

import { createNavigation } from "./navigation";

const reader: Surface = { kind: "profile", handle: "reader", tab: "posts" };
const post: Surface = { kind: "post", identifier: "1900000000000000001" };
const following: Surface = { kind: "home", tab: "following" };

function shown(navigation: ReturnType<typeof createNavigation>): Surface | null {
  return shownSurface(navigation.route.value);
}

describe("navigation", () => {
  test("it starts at home on the for you tab with nothing stacked", () => {
    const navigation = createNavigation();
    expect(navigation.route.value).toEqual({
      destination: "home",
      surface: { kind: "home", tab: "forYou" },
      stack: [],
    });
  });

  test("each destination maps to its own surface", () => {
    const navigation = createNavigation();
    const surfaces = (["notifications", "bookmarks", "lists", "search", "profile"] as const).map(
      (destination) => {
        navigation.go(destination);
        return shown(navigation);
      },
    );
    expect(surfaces).toEqual([
      { kind: "notifications", tab: "all", mentions: { kind: "everyone" } },
      { kind: "bookmarks" },
      { kind: "lists" },
      null,
      null,
    ]);
  });

  test("the profile destination opens the reader's own profile once it is known", () => {
    const navigation = createNavigation(() => "reader");
    navigation.go("profile");
    expect(shown(navigation)).toEqual({ kind: "profile", handle: "reader", tab: "posts" });
  });

  test("the profile destination uses the current account instead of a remembered account", () => {
    let viewer = "reader";
    const navigation = createNavigation(() => viewer);
    navigation.go("profile");
    navigation.select({ kind: "profile", handle: "reader", tab: "media" });
    navigation.go("home");
    viewer = "other";
    navigation.go("profile");
    expect(shown(navigation)).toEqual({ kind: "profile", handle: "other", tab: "posts" });
  });

  test("the profile destination remembers the tab when the account spelling changes", () => {
    let viewer = "reader";
    const navigation = createNavigation(() => viewer);
    navigation.go("profile");
    navigation.select({ kind: "profile", handle: "reader", tab: "replies" });
    navigation.go("home");
    viewer = "Reader";
    navigation.go("profile");
    expect(shown(navigation)).toEqual({ kind: "profile", handle: "reader", tab: "replies" });
  });

  test("the surface on top of the stack is the one shown", () => {
    const navigation = createNavigation();
    navigation.go("notifications");
    navigation.open(post);
    navigation.open(reader);
    expect(shown(navigation)).toEqual(reader);
    navigation.back();
    expect(shown(navigation)).toEqual(post);
    navigation.back();
    navigation.back();
    expect(navigation.route.value.stack).toEqual([]);
    expect(shown(navigation)).toEqual({
      kind: "notifications",
      tab: "all",
      mentions: { kind: "everyone" },
    });
  });

  test("going to a destination clears the surfaces stacked on the previous one", () => {
    const navigation = createNavigation();
    navigation.open(reader);
    navigation.go("search");
    expect(navigation.route.value.stack).toEqual([]);
  });

  test("a selected tab replaces the surface shown and is remembered by its destination", () => {
    const navigation = createNavigation();
    navigation.select(following);
    navigation.go("bookmarks");
    navigation.go("home");
    expect(shown(navigation)).toEqual(following);
  });

  test("a tab selected on a stacked surface replaces it without growing the stack", () => {
    const navigation = createNavigation();
    navigation.open(reader);
    navigation.select({ ...reader, tab: "media" });
    expect(navigation.route.value.stack).toEqual([{ ...reader, tab: "media" }]);
  });

  test("opening or selecting the surface already shown notifies nobody", () => {
    const navigation = createNavigation();
    let notified = 0;
    navigation.route.subscribe(() => (notified += 1));
    navigation.go("home");
    navigation.back();
    navigation.select({ tab: "forYou", kind: "home" });
    navigation.open({ kind: "home", tab: "forYou" });
    expect(notified).toBe(0);
  });
});
