import { describe, expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import type { Entry, Surface } from "@basalt/sdk";

import { columnOf, splitOf } from "./arrangement";
import { createTransport, snapshot } from "./double";
import { createHost } from "./host";
import { installKeyboard } from "./keyboard";

const home: Surface = { kind: "home", tab: "forYou" };
const following: Surface = { kind: "home", tab: "following" };
const notifications: Surface = {
  kind: "notifications",
  tab: "all",
  mentions: { kind: "everyone" },
};
const post: Surface = { kind: "post", identifier: "first" };

function renamed(identifier: string): Entry {
  const [entry] = snapshot.feed.entries;
  if (entry?.kind !== "post") throw new Error("the double has a post");
  return { ...entry, identifier, post: { ...entry.post, identifier } };
}

async function columns(surfaces: readonly Surface[] = [home, notifications]) {
  const connection = createTransport();
  const host = createHost(connection);
  host.activate(plugins);
  await host.start();
  await host.layout.update({ arrangement: "columns", columns: [...surfaces] });
  const target = new EventTarget();
  installKeyboard(host, target);
  const press = (key: string, ctrlKey = false) =>
    target.dispatchEvent(
      Object.assign(new Event("keydown", { cancelable: true }), {
        key,
        metaKey: false,
        ctrlKey,
        altKey: false,
        shiftKey: false,
      }),
    );
  return { connection, host, press };
}

describe("arrangement", () => {
  test("a post opened from a feed reads beside that feed in the split view", () => {
    expect(splitOf({ destination: "home", surface: home, stack: [post] })).toEqual({
      base: home,
      depth: 0,
      reading: post,
    });
    expect(splitOf({ destination: "lists", surface: { kind: "lists" }, stack: [] })).toBeNull();
    expect(
      columnOf({ destination: "notifications", surface: notifications, stack: [post] }, [
        home,
        notifications,
      ]),
    ).toBe(1);
  });

  test("ctrl and a number focuses that column and j moves only that column's selection", async () => {
    const { connection, host, press } = await columns();
    connection.emit({
      ...snapshot,
      preferences: host.snapshot.preferences,
      kept: [
        {
          surface: notifications,
          feed: { ...snapshot.feed, entries: [renamed("mention"), renamed("reply")] },
          title: null,
          updatedAt: 1,
        },
      ],
    });
    host.selection.set("second");
    press("2", true);
    expect(host.navigation.current.surface).toEqual(notifications);
    expect(connection.opened.at(-1)).toEqual(notifications);
    press("j");
    press("j");
    expect(host.selection.forSurface(notifications)).toBe("reply");
    expect(host.selection.forSurface(home)).toBe("second");
    expect(connection.kept.at(-1)).toEqual([home, notifications]);
  });

  test("switching tabs inside a focused column saves the tab as that column", async () => {
    const { connection, host } = await columns();
    host.navigation.select(following);
    expect(host.navigation.current.surface).toEqual(following);
    expect(connection.layouts.at(-1)?.columns).toEqual([following, notifications]);
  });

  test("adding the shown screen as a column switches to columns and focuses it", async () => {
    const { connection, host } = await columns();
    await host.layout.update({ arrangement: "single" });
    host.navigation.go("bookmarks");
    await host.commands.run("column.add");
    expect(connection.layouts.at(-1)?.arrangement).toBe("columns");
    expect(connection.layouts.at(-1)?.columns).toEqual([
      home,
      notifications,
      { kind: "bookmarks" },
    ]);
    expect(host.navigation.current.surface).toEqual({ kind: "bookmarks" });
  });

  test("adding a screen that is already a column only focuses it", async () => {
    const { connection, host } = await columns();
    host.navigation.go("notifications");
    await host.commands.run("column.add");
    expect(connection.layouts.at(-1)?.columns).toEqual([home, notifications]);
    expect(host.navigation.current.surface).toEqual(notifications);
  });

  test("a column added to a full set replaces the last column", async () => {
    const { connection, host } = await columns([home, notifications, { kind: "bookmarks" }]);
    host.navigation.go("lists", { kind: "list", identifier: "42" });
    await host.commands.run("column.add");
    expect(connection.layouts.at(-1)?.columns).toEqual([
      home,
      notifications,
      { kind: "list", identifier: "42" },
    ]);
  });

  test("removing the focused column focuses the one before it and never leaves fewer than two", async () => {
    const { connection, host, press } = await columns([home, notifications, { kind: "bookmarks" }]);
    press("2", true);
    await host.commands.run("column.remove");
    expect(connection.layouts.at(-1)?.columns).toEqual([home, { kind: "bookmarks" }]);
    expect(host.navigation.current.surface).toEqual(home);
    await host.commands.run("column.remove");
    expect(connection.layouts.at(-1)?.columns).toEqual([home, { kind: "bookmarks" }]);
  });
});

describe("compact density", () => {
  test("enter expands the selected post in place and a second enter opens it", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    await host.layout.update({ density: "compact" });
    host.selection.set("first");
    await host.commands.run("post.open");
    expect(host.selection.isExpanded("first")).toBe(true);
    expect(host.navigation.current.stack).toEqual([]);
    await host.commands.run("post.open");
    expect(host.navigation.current.stack).toEqual([post]);
  });

  test("space folds the selected post and pages only when nothing is selected", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    await host.layout.update({ density: "compact" });
    const pages: string[] = [];
    host.feed.subscribeReading((direction) => void pages.push(direction));
    await host.commands.run("feed.pageDown");
    expect(pages).toEqual(["down"]);
    host.selection.set("second");
    await host.commands.run("feed.pageDown");
    expect(host.selection.isExpanded("second")).toBe(true);
    await host.commands.run("feed.pageDown");
    expect(host.selection.isExpanded("second")).toBe(false);
    expect(pages).toEqual(["down"]);
  });

  test("beside the reading pane enter moves into the pane instead of expanding the line", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    await host.layout.update({ density: "compact", arrangement: "split" });
    host.selection.set("first");
    await host.commands.run("post.open");
    expect(host.selection.isExpanded("first")).toBe(false);
    expect(host.navigation.current.stack).toEqual([post]);
  });
});
