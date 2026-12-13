import { describe, expect, test } from "bun:test";
import { definePlugin, type Context, type Plugin, type Post, type Snapshot } from "@basalt/sdk";
import { plugins } from "@basalt/plugins";

import { createTransport, snapshot } from "./double";
import { createHost } from "./host";

function reporting() {
  const reports: string[] = [];
  const report = (message: string) => void reports.push(message);
  return { reports, report };
}

function command(identifier: string, keys: readonly string[] = []) {
  return { identifier, title: identifier, keys, run: () => {} };
}

type Entries = Snapshot["feed"]["entries"];

function notificationEntry(
  identifier: string,
  kind: "mentioned" | "followed",
  handle: string,
  post: Post | null,
): Entries[number] {
  return {
    kind: "notification",
    identifier,
    notification: {
      identifier,
      kind,
      people: [{ identifier: handle, name: handle, handle, avatar: null, isVerified: false }],
      peopleCount: 1,
      message: [],
      createdAt: "2026-01-01T00:00:00Z",
      post,
      target: null,
      isUnread: false,
    },
  };
}

const mentioned = snapshot.feed.entries[0];
const mentionNotification = notificationEntry(
  "mention",
  "mentioned",
  "writer",
  mentioned?.kind === "post" ? { ...mentioned.post, identifier: "mentioned" } : null,
);
const followNotification = notificationEntry("follow", "followed", "newfollower", null);

describe("host", () => {
  test("the focus command toggles the saved layout and can be disabled", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    await host.layout.update({ isContextOpen: true });
    expect(host.commands.bound("z")?.identifier).toBe("focus.toggle");
    await host.commands.run("focus.toggle");
    expect(connection.layouts.at(-1)?.isFocusMode).toBe(true);
    expect(connection.layouts.at(-1)?.isContextOpen).toBe(true);
    await host.commands.run("focus.toggle");
    expect(connection.layouts.at(-1)?.isFocusMode).toBe(false);
    await host.plugins.setEnabled("focus", false);
    expect(host.commands.bound("z")).toBeUndefined();
  });
  test("adding this screen as a column is offered only where it can become one", async () => {
    const host = createHost(createTransport());
    host.activate(plugins);
    await host.start();
    const isOffered = () =>
      host.commands.list().some((listed) => listed.identifier === "column.add");
    expect(isOffered()).toBe(true);
    host.navigation.go("lists");
    expect(isOffered()).toBe(false);
    host.navigation.go("history");
    expect(isOffered()).toBe(false);
    host.navigation.go("home");
    expect(isOffered()).toBe(true);
    host.navigation.open({ kind: "post", identifier: "1" });
    expect(isOffered()).toBe(false);
  });
  test("hover cards start with their plugin, on by default, and stop when it is turned off", async () => {
    const host = createHost(createTransport());
    let listening = 0;
    host.hover.start = () => {
      listening += 1;
      return { dispose: () => void (listening -= 1) };
    };
    await host.start();
    host.activate(plugins);
    expect(listening).toBe(1);
    await host.plugins.setEnabled("hover", false);
    expect(listening).toBe(0);
    await host.plugins.setEnabled("hover", true);
    expect(listening).toBe(1);
  });

  test("a plugin that stopped before it asked for hover cards does not start them", async () => {
    const host = createHost(createTransport());
    let starts = 0;
    host.hover.start = () => {
      starts += 1;
      return { dispose: () => {} };
    };
    let resume!: () => void;
    const waiting = new Promise<void>((resolve) => (resume = resolve));
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    host.activate([
      definePlugin({
        identifier: "later-hover",
        title: "Later hover",
        async setup(context) {
          await waiting;
          context.hover.start();
          finish();
        },
      }),
    ]);
    await host.plugins.setEnabled("later-hover", false);
    resume();
    await finished;
    expect(starts).toBe(0);
  });

  test("the inspector command toggles only for a selected post and stops when disabled", async () => {
    const host = createHost(createTransport());
    host.activate(plugins);
    await host.start();
    await host.plugins.setEnabled("inspector", true);
    expect(host.commands.bound("i")?.identifier).toBe("inspector.toggle");
    await host.commands.run("inspector.toggle");
    expect(host.inspector.isOpen).toBe(false);
    host.selection.set("first");
    await host.commands.run("inspector.toggle");
    expect(host.inspector.isOpen).toBe(true);
    await host.commands.run("inspector.toggle");
    expect(host.inspector.isOpen).toBe(false);
    await host.commands.run("inspector.toggle");
    await host.plugins.setEnabled("inspector", false);
    expect(host.inspector.isOpen).toBe(false);
    expect(host.commands.bound("i")).toBeUndefined();
  });
  test("another plugin cannot open the reader while it is disabled", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    let toggle: (() => void) | undefined;
    host.activate([
      ...plugins,
      definePlugin({
        identifier: "other",
        title: "Other",
        setup(context) {
          toggle = context.reader.toggle;
        },
      }),
    ]);
    await host.start();
    const posts = snapshot.feed.entries.flatMap((entry) =>
      entry.kind === "post" ? [entry.post] : [],
    );
    const surface = { kind: "post" as const, identifier: "first" };
    host.navigation.open(surface);
    connection.emit({ ...snapshot, surface, thread: posts });
    await host.plugins.setEnabled("reader", false);
    expect(toggle).toBeDefined();
    toggle?.();
    expect(host.reader.isOpen).toBe(false);
  });
  test("article selection requests preserve the conversation selection after closing", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    const posts = snapshot.feed.entries.flatMap((entry) =>
      entry.kind === "post" ? [entry.post] : [],
    );
    const surface = { kind: "post" as const, identifier: "first" };
    host.navigation.open(surface);
    connection.emit({ ...snapshot, surface, thread: posts });
    host.selection.set("first");
    host.reader.toggle();
    host.selection.set("second");
    host.reader.close();
    expect(host.selection.current).toBe("first");
  });
  test("post commands cannot use the hidden conversation selection in an article", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    const posts = snapshot.feed.entries.flatMap((entry) =>
      entry.kind === "post" ? [entry.post] : [],
    );
    host.navigation.open({ kind: "post", identifier: "first" });
    connection.emit({ ...snapshot, surface: { kind: "post", identifier: "first" }, thread: posts });
    host.selection.set("first");
    host.reader.toggle();
    expect(host.selection.current).toBeNull();
    await host.commands.run("post.like");
    await host.commands.run("post.reply");
    await host.commands.run("post.repost");
    await host.commands.run("post.bookmark");
    await host.commands.run("quiet.hide");
    await host.commands.run("quiet.mute");
    expect(connection.acted).toEqual([]);
    expect(connection.hidden).toEqual([]);
    expect(connection.muted).toEqual([]);
    expect(host.actions.composing).toBeNull();
  });
  test("the reader command opens only an available thread and can be disabled", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    expect(host.commands.bound("shift+u")?.identifier).toBe("reader.toggle");
    await host.commands.run("reader.toggle");
    expect(host.reader.isOpen).toBe(false);
    const posts = snapshot.feed.entries.flatMap((entry) =>
      entry.kind === "post" ? [entry.post] : [],
    );
    host.navigation.open({ kind: "post", identifier: "first" });
    connection.emit({ ...snapshot, surface: { kind: "post", identifier: "first" }, thread: posts });
    await host.commands.run("reader.toggle");
    expect(host.reader.isOpen).toBe(true);
    connection.emit({ ...snapshot, surface: { kind: "post", identifier: "first" }, thread: null });
    expect(host.reader.isOpen).toBe(false);
    connection.emit({ ...snapshot, surface: { kind: "post", identifier: "first" }, thread: posts });
    await host.commands.run("reader.toggle");
    host.navigation.back();
    expect(host.reader.isOpen).toBe(false);
    await host.plugins.setEnabled("reader", false);
    expect(host.commands.bound("shift+u")).toBeUndefined();
  });
  test("only the bridge plugin receives listener control", async () => {
    const host = createHost(createTransport());
    let hasBridge = true;
    host.activate([
      definePlugin({
        identifier: "other",
        title: "Other",
        setup(context) {
          hasBridge = "bridge" in context;
        },
      }),
    ]);
    expect(hasBridge).toBe(false);
  });
  test("quiet commands hide the selected post and mute its author", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    host.selection.set("first");
    await host.commands.run("quiet.hide");
    await host.commands.run("quiet.mute");
    expect(connection.hidden).toEqual([["first", true]]);
    expect(connection.muted).toEqual([["reader", true]]);
  });

  test("disabling the quiet plugin removes its keyboard commands", async () => {
    const host = createHost(createTransport());
    host.activate(plugins);
    expect(host.commands.bound("x")?.identifier).toBe("quiet.hide");
    await host.plugins.setEnabled("quiet", false);
    expect(host.commands.bound("x")).toBeUndefined();
    expect(host.commands.bound("m")).toBeUndefined();
  });
  test("reading commands request a page and the end of the feed", async () => {
    const host = createHost(createTransport());
    host.activate(plugins);
    const requests: string[] = [];
    host.feed.subscribeReading((request) => requests.push(request));
    await host.commands.run("feed.pageDown");
    await host.commands.run("feed.pageUp");
    await host.commands.run("feed.toBottom");
    expect(requests).toEqual(["down", "up", "bottom"]);
  });
  test("opening media clamps the requested position to the new list", () => {
    const host = createHost(createTransport());
    const items = [
      {
        kind: "photo" as const,
        source: "a",
        original: "a",
        width: 1,
        height: 1,
        description: null,
      },
    ];
    host.media.open(items, 3);
    expect(host.media.current?.position).toBe(0);
  });

  test("opening a different media set creates a fresh viewer request at its requested item", () => {
    const host = createHost(createTransport());
    const photo = {
      kind: "photo" as const,
      source: "a",
      original: "a",
      width: 1,
      height: 1,
      description: null,
    };
    host.media.open([photo], 0);
    const previous = host.media.current;
    host.media.open([photo, { ...photo, source: "b" }], 1);
    expect(host.media.current?.position).toBe(1);
    expect(host.media.current?.revision).not.toBe(previous?.revision);
  });
  test("the media command opens the selected post's media", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    const first = snapshot.feed.entries[0];
    if (!first || first.kind !== "post") throw new Error("missing post");
    const media = [
      {
        kind: "photo" as const,
        source: "https://example.com/photo",
        original: "https://example.com/original",
        width: 100,
        height: 50,
        description: null,
      },
    ];
    connection.emit({
      ...snapshot,
      feed: { ...snapshot.feed, entries: [{ ...first, post: { ...first.post, media } }] },
    });
    host.selection.set(first.identifier);
    await host.commands.run("media.open");
    expect(host.media.current).toEqual({ items: media, position: 0, revision: 1 });
    host.media.close();
    expect(host.media.current).toBeNull();
  });

  test("exported posts and conversations start clipboard writes before export completes", async () => {
    const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const previousItem = Object.getOwnPropertyDescriptor(globalThis, "ClipboardItem");
    const writes: Promise<Blob>[] = [];
    const exports: ((text: string) => void)[] = [];
    class Item {
      readonly data: Promise<Blob>;
      constructor(data: { "text/plain": Promise<Blob> }) {
        this.data = data["text/plain"];
      }
    }
    Object.defineProperty(globalThis, "ClipboardItem", { configurable: true, value: Item });
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        clipboard: {
          write: (items: Item[]) => {
            writes.push(items[0]!.data);
            return Promise.resolve();
          },
        },
      },
    });
    try {
      const connection = createTransport();
      connection.export = () => new Promise((resolve) => exports.push(resolve));
      const host = createHost(connection);
      host.activate(plugins);
      await host.start();
      host.selection.set("first");
      const post = host.commands.run("share.markdown");
      expect(writes).toHaveLength(1);
      exports[0]!("post text");
      await post;
      expect(await (await writes[0]!).text()).toBe("post text");
      host.navigation.open({ kind: "post", identifier: "first" });
      connection.emit({ ...snapshot, surface: { kind: "post", identifier: "first" } });
      const conversation = host.commands.run("share.conversation");
      expect(writes).toHaveLength(2);
      exports[1]!("conversation text");
      await conversation;
      expect(await (await writes[1]!).text()).toBe("conversation text");
    } finally {
      if (previousNavigator) Object.defineProperty(globalThis, "navigator", previousNavigator);
      else Reflect.deleteProperty(globalThis, "navigator");
      if (previousItem) Object.defineProperty(globalThis, "ClipboardItem", previousItem);
      else Reflect.deleteProperty(globalThis, "ClipboardItem");
    }
  });

  test("a stopped plugin cannot export or copy posts", async () => {
    const connection = createTransport();
    let exports = 0;
    connection.export = async () => {
      exports += 1;
      return "text";
    };
    let resume!: () => void;
    let finish!: () => void;
    const waiting = new Promise<void>((resolve) => {
      resume = resolve;
    });
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const host = createHost(connection);
    host.activate([
      definePlugin({
        identifier: "later-share",
        title: "Later share",
        async setup(context) {
          await waiting;
          await context.share.copy(await context.share.export(["first"], "markdown"));
          finish();
        },
      }),
    ]);
    await host.plugins.setEnabled("later-share", false);
    resume();
    await Promise.race([
      finished,
      new Promise((_, reject) => setTimeout(() => reject(new Error("plugin did not finish")), 50)),
    ]);
    expect(exports).toBe(0);
    expect(host.copied.value).toBe(false);
  });

  test("a stopped plugin cannot start the local bridge", async () => {
    const connection = createTransport();
    let starts = 0;
    connection.setBridgeEnabled = async (isEnabled) => {
      if (isEnabled) starts += 1;
    };
    let resume!: () => void;
    let finish!: () => void;
    const waiting = new Promise<void>((resolve) => {
      resume = resolve;
    });
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const host = createHost(connection);
    host.activate([
      definePlugin({
        identifier: "later-bridge",
        title: "Later bridge",
        async setup(context) {
          await waiting;
          context.bridge?.start();
          finish();
        },
      }),
    ]);
    await host.plugins.setEnabled("later-bridge", false);
    resume();
    await finished;
    await host.bridge.settled();
    expect(starts).toBe(0);
  });
  test("share commands copy the selected post and the conversation in reading order", async () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const copied: string[] = [];
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        clipboard: {
          writeText: async (text: string) => {
            copied.push(text);
          },
        },
      },
    });
    try {
      const connection = createTransport();
      const requests: { identifiers: readonly string[]; format: string }[] = [];
      connection.export = async (identifiers, format) => {
        requests.push({ identifiers, format });
        return `exported ${format}`;
      };
      const host = createHost(connection);
      host.activate(plugins);
      await host.start();
      host.selection.set("first");
      await host.commands.run("share.link");
      await host.commands.run("share.markdown");
      await host.commands.run("share.json");
      host.navigation.open({ kind: "post", identifier: "first" });
      connection.emit({ ...snapshot, surface: { kind: "post", identifier: "first" } });
      await host.commands.run("share.conversation");
      expect(host.copied.value).toBe(true);
      expect(copied).toEqual([
        "https://example.com",
        "exported markdown",
        "exported json",
        "exported markdown",
      ]);
      expect(requests).toEqual([
        { identifiers: ["first"], format: "markdown" },
        { identifiers: ["first"], format: "json" },
        { identifiers: ["first", "second"], format: "markdown" },
      ]);
    } finally {
      if (previous) Object.defineProperty(globalThis, "navigator", previous);
      else Reflect.deleteProperty(globalThis, "navigator");
    }
  });
  test("the five most recent commands are kept in most recent order", async () => {
    const host = createHost(createTransport());
    host.activate(plugins);
    for (const identifier of [
      "go.home",
      "go.lists",
      "go.bookmarks",
      "go.notifications",
      "go.search",
      "go.profile",
      "go.lists",
    ]) {
      await host.commands.run(identifier);
    }
    expect(host.commands.recent).toEqual([
      "go.lists",
      "go.profile",
      "go.search",
      "go.notifications",
      "go.bookmarks",
    ]);
  });
  test("the palette command opens and toggles the palette", async () => {
    const host = createHost(createTransport());
    host.activate(plugins);
    await host.commands.run("palette.toggle");
    expect(host.palette.isOpen).toBe(true);
    await host.commands.run("palette.toggle");
    expect(host.palette.isOpen).toBe(false);
  });

  test("an older snapshot cannot undo a pending plugin toggle", async () => {
    const connection = createTransport();
    const saved: string[][] = [];
    connection.setDisabledPlugins = async (disabled) => {
      saved.push([...disabled]);
    };
    const host = createHost(connection);
    await host.start();
    host.activate(
      ["first", "second"].map((identifier) =>
        definePlugin({
          identifier,
          title: identifier,
          setup: (context) => void context.commands.register(command(identifier)),
        }),
      ),
    );
    await host.plugins.setEnabled("first", false);
    connection.emit(snapshot);
    await host.plugins.setEnabled("second", false);
    expect(host.commands.list()).toHaveLength(0);
    expect(saved.at(-1)).toEqual(["first", "second"]);
    expect(host.snapshot.preferences.disabledPlugins).toEqual(["first", "second"]);
  });

  test("a snapshot before a queued reversal cannot acknowledge that reversal", async () => {
    const connection = createTransport();
    let finish!: () => void;
    const waiting = new Promise<void>((resolve) => {
      finish = resolve;
    });
    let writes = 0;
    connection.setDisabledPlugins = async () => {
      writes += 1;
      if (writes === 1) await waiting;
    };
    const host = createHost(connection);
    await host.start();
    host.activate([
      definePlugin({
        identifier: "first",
        title: "First",
        setup: (context) => void context.commands.register(command("first")),
      }),
    ]);
    const disabling = host.plugins.setEnabled("first", false);
    await Promise.resolve();
    const enabling = host.plugins.setEnabled("first", true);
    connection.emit(snapshot);
    connection.emit({
      ...snapshot,
      preferences: { ...snapshot.preferences, disabledPlugins: ["first"] },
    });
    expect(host.commands.list()).toHaveLength(1);
    expect(host.snapshot.preferences.disabledPlugins).toEqual([]);
    finish();
    await disabling;
    await enabling;
  });

  test("an asynchronous plugin cannot act after it is disabled", async () => {
    const connection = createTransport();
    const actions: string[] = [];
    connection.loadMore = async () => {
      actions.push("load");
    };
    connection.browse = async () => {
      actions.push("browse");
    };
    connection.setTheme = async () => {
      actions.push("theme");
    };
    const host = createHost(connection);
    await host.start();
    let resume!: () => void;
    const waiting = new Promise<void>((resolve) => {
      resume = resolve;
    });
    host.activate([
      definePlugin({
        identifier: "later",
        title: "Later",
        async setup(context) {
          await waiting;
          context.subscribe(() => actions.push("snapshot"));
          context.commands.register(command("late"));
          context.themes.register({ identifier: "late", title: "Late", appearance: "dark" });
          await context.themes.apply("light");
          context.filter.contribute(["late"]);
          await context.feed.loadMore();
          await context.feed.browse("first");
          context.feed.toTop();
          context.selection.set("first");
          context.selection.move(1);
          context.panels.toggle("settings");
          context.navigation.go("bookmarks");
          context.navigation.open({ kind: "post", identifier: "first" });
          context.navigation.select({ kind: "home", tab: "following" });
          context.navigation.back();
          await context.layout.update({ isSidebarCollapsed: true });
        },
      }),
    ]);
    await host.plugins.setEnabled("later", false);
    resume();
    await new Promise((resolve) => setTimeout(resolve, 0));
    connection.emit(snapshot);
    expect(actions).toEqual([]);
    expect(host.commands.list()).toHaveLength(0);
    expect(host.themes.list()).toHaveLength(0);
    expect(connection.words.size).toBe(0);
    expect(host.feed.request).toBe(0);
    expect(host.selection.current).toBeNull();
    expect(host.panels.open).toBeNull();
    expect(host.navigation.current.destination).toBe("home");
    expect(connection.layouts).toHaveLength(0);
  });

  test("disabling the active theme provider applies and saves dark", async () => {
    const connection = createTransport();
    const saved: string[] = [];
    connection.setTheme = async (theme) => {
      saved.push(theme);
    };
    const host = createHost(connection);
    await host.start();
    host.activate([
      definePlugin({
        identifier: "custom",
        title: "Custom",
        setup(context) {
          context.themes.register({ identifier: "light", title: "Light", appearance: "light" });
        },
      }),
    ]);
    await host.plugins.setEnabled("custom", false);
    expect(host.snapshot.preferences.theme).toBe("dark");
    expect(saved).toEqual(["dark"]);
  });

  test("an unknown saved theme falls back to dark when applied at startup", async () => {
    const connection = createTransport();
    connection.snapshot = async () => ({
      ...snapshot,
      preferences: { ...snapshot.preferences, theme: "missing" },
    });
    const saved: string[] = [];
    connection.setTheme = async (theme) => {
      saved.push(theme);
    };
    const host = createHost(connection);
    await host.start();
    host.activate(plugins);
    await host.themes.apply(host.snapshot.preferences.theme);
    expect(host.snapshot.preferences.theme).toBe("dark");
    expect(saved).toEqual(["dark"]);
  });
  test("disabling a plugin disposes its commands and enabling restores them", async () => {
    const host = createHost(createTransport());
    await host.start();
    host.activate([
      definePlugin({
        identifier: "optional",
        title: "Optional",
        description: "An optional plugin",
        setup: (context) => {
          context.commands.register(command("optional.command"));
        },
      }),
    ]);
    expect(host.commands.list().some((item) => item.identifier === "optional.command")).toBe(true);
    await host.plugins.setEnabled("optional", false);
    expect(host.commands.list().some((item) => item.identifier === "optional.command")).toBe(false);
    await host.plugins.setEnabled("optional", true);
    expect(host.commands.list().some((item) => item.identifier === "optional.command")).toBe(true);
  });

  test("a required plugin cannot be disabled", async () => {
    const host = createHost(createTransport());
    await host.start();
    host.activate([
      definePlugin({
        identifier: "required",
        title: "Required",
        isRequired: true,
        setup: (context) => {
          context.commands.register(command("required.command"));
        },
      }),
    ]);
    await host.plugins.setEnabled("required", false);
    expect(host.commands.list().some((item) => item.identifier === "required.command")).toBe(true);
    expect(host.snapshot.preferences.disabledPlugins).not.toContain("required");
  });

  test("settings keep their keyboard command when optional panels are disabled", async () => {
    const host = createHost(createTransport());
    await host.start();
    host.activate(plugins);
    await host.plugins.setEnabled("panels", false);
    expect(host.commands.bound("mod+,")?.identifier).toBe("panel.settings");
    await host.commands.run("panel.settings");
    expect(host.panels.open).toBe("settings");
  });

  test("a saved disabled plugin does not start", async () => {
    const connection = createTransport();
    connection.snapshot = async () => ({
      ...snapshot,
      preferences: { ...snapshot.preferences, disabledPlugins: ["optional"] },
    });
    const host = createHost(connection);
    await host.start();
    host.activate([
      definePlugin({
        identifier: "optional",
        title: "Optional",
        setup: (context) => {
          context.commands.register(command("optional.command"));
        },
      }),
    ]);
    expect(host.commands.list().some((item) => item.identifier === "optional.command")).toBe(false);
  });

  test("a plugin activated before saved preferences arrives is stopped when disabled", async () => {
    const connection = createTransport();
    connection.snapshot = async () => ({
      ...snapshot,
      preferences: { ...snapshot.preferences, disabledPlugins: ["optional"] },
    });
    const host = createHost(connection);
    host.activate([
      definePlugin({
        identifier: "optional",
        title: "Optional",
        setup: (context) => {
          context.commands.register(command("optional.command"));
        },
      }),
    ]);
    await host.start();
    expect(host.commands.list().some((item) => item.identifier === "optional.command")).toBe(false);
  });

  test("a failed plugin is not restarted by unrelated snapshots", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    let attempts = 0;
    host.activate([
      definePlugin({
        identifier: "broken",
        title: "Broken",
        setup: () => {
          attempts += 1;
          throw new Error("failed");
        },
      }),
    ]);
    await host.start();
    connection.emit(snapshot);
    expect(attempts).toBe(1);
  });
  test("changing text size applies it and sends it to the core", async () => {
    const previous = globalThis.document;
    const root = {
      dataset: {} as Record<string, string>,
      style: { setProperty() {} },
    };
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { documentElement: root },
    });
    try {
      const connection = createTransport();
      let saved = "";
      connection.setTextSize = async (textSize) => {
        saved = textSize;
      };
      const host = createHost(connection);
      await host.start();
      await host.appearance.setTextSize("large");
      expect(root.dataset.textSize).toBe("large");
      expect(saved).toBe("large");
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: previous });
    }
  });
  test("changing the fonts updates the font variables and sends them to the core", async () => {
    const previous = globalThis.document;
    const properties = new Map<string, string>();
    const root = {
      dataset: {} as Record<string, string>,
      style: {
        setProperty(name: string, value: string) {
          properties.set(name, value);
        },
      },
    };
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { documentElement: root },
    });
    try {
      const connection = createTransport();
      const saved: string[] = [];
      connection.setFont = async (font) => {
        saved.push(font);
      };
      connection.setCodeFont = async (codeFont) => {
        saved.push(codeFont);
      };
      const host = createHost(connection);
      await host.start();
      await host.appearance.setFont("Iowan Old Style");
      expect(properties.get("--font-body")).toStartWith('"Iowan Old Style", ');
      await host.appearance.setCodeFont("mono");
      expect(properties.get("--font-code")).toBe("var(--font-choice-mono)");
      await host.appearance.setFont("serif");
      expect(properties.get("--font-body")).toBe("var(--font-choice-serif)");
      expect(properties.get("--font-code")).toBe("var(--font-choice-mono)");
      expect(saved).toEqual(["Iowan Old Style", "mono", "serif"]);
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: previous });
    }
  });
  test("changing the accent applies it and sends it to the core", async () => {
    const previous = globalThis.document;
    const root = {
      dataset: {} as Record<string, string>,
      style: { setProperty() {} },
    };
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { documentElement: root },
    });
    try {
      const connection = createTransport();
      let saved = "";
      connection.setAccent = async (accent) => {
        saved = accent;
      };
      const host = createHost(connection);
      await host.start();
      await host.appearance.setAccent("violet");
      expect(root.dataset.accent).toBe("violet");
      expect(saved).toBe("violet");
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: previous });
    }
  });
  test("the built in themes can be selected with their own color palettes", async () => {
    const previous = globalThis.document;
    const root = {
      dataset: {} as Record<string, string>,
      style: { setProperty() {}, removeProperty() {} },
    };
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { documentElement: root },
    });
    try {
      const host = createHost(createTransport());
      host.activate(plugins);
      for (const identifier of ["light", "dark", "dim", "midnight", "paper", "slate"]) {
        expect(host.themes.list().some((theme) => theme.identifier === identifier)).toBe(true);
        await host.themes.apply(identifier);
        expect(root.dataset.theme).toBe(identifier);
      }
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: previous });
    }
  });

  test("requesting the top keeps unseen posts until the feed reaches it", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    const surface = snapshot.surface;
    host.notice.report({ surface, firstVisible: "second", isAtTop: false });
    const first = snapshot.feed.entries[0];
    if (!first) throw new Error("missing entry");
    connection.emit({
      ...snapshot,
      feed: {
        ...snapshot.feed,
        entries: [{ ...first, identifier: "new" }, ...snapshot.feed.entries],
      },
    });
    expect(host.notice.current.count).toBe(1);
    host.feed.toTop();
    expect(host.notice.current.count).toBe(1);
    host.notice.report({ surface, firstVisible: "new", isAtTop: true });
    expect(host.notice.current.count).toBe(0);
  });

  test("an arriving viewer opens the previously empty profile destination", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    host.navigation.go("profile");
    expect(host.navigation.current.surface).toBeNull();
    connection.emit({ ...snapshot, viewer: "reader" });
    expect(host.navigation.current.surface).toEqual({
      kind: "profile",
      handle: "reader",
      tab: "posts",
    });
    expect(connection.opened.at(-1)).toEqual({ kind: "profile", handle: "reader", tab: "posts" });
  });

  test("an arriving viewer fills the profile destination beneath an open post", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    host.navigation.go("profile");
    host.navigation.open({ kind: "post", identifier: "1" });
    connection.emit({ ...snapshot, viewer: "reader" });
    expect(host.navigation.current.stack).toEqual([{ kind: "post", identifier: "1" }]);
    host.navigation.back();
    expect(host.navigation.current.surface).toEqual({
      kind: "profile",
      handle: "reader",
      tab: "posts",
    });
  });

  test("opening the selected focal post browses it while a reply opens in the app", async () => {
    const connection = createTransport();
    const browsed: string[] = [];
    connection.browse = async (identifier) => {
      browsed.push(identifier);
    };
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    host.navigation.open({ kind: "post", identifier: "first" });
    connection.emit({ ...snapshot, surface: { kind: "post", identifier: "first" } });
    host.selection.set("first");
    await host.commands.run("post.open");
    expect(browsed).toEqual(["first"]);
    host.selection.set("second");
    await host.commands.run("post.open");
    expect(connection.opened).toContainEqual({ kind: "post", identifier: "second" });
  });

  test("opening a selected notification opens its post, or the profile of a follow", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    host.navigation.go("notifications");
    connection.emit({
      ...snapshot,
      surface: { kind: "notifications", tab: "all", mentions: { kind: "everyone" } },
      feed: { ...snapshot.feed, entries: [mentionNotification, followNotification] },
    });
    host.selection.set("mention");
    await host.commands.run("post.open");
    expect(connection.opened).toContainEqual({ kind: "post", identifier: "mentioned" });
    host.navigation.back();
    host.selection.set("follow");
    await host.commands.run("post.open");
    expect(connection.opened).toContainEqual({
      kind: "profile",
      handle: "newfollower",
      tab: "posts",
    });
  });

  test("links open through the transport and report failures", async () => {
    const addresses: string[] = [];
    const connection = createTransport();
    connection.openLink = async (address) => {
      addresses.push(address);
      if (address.endsWith("failure")) throw new Error("failed");
    };
    const host = createHost(connection);
    await host.links.open("https://example.com/page");
    expect(addresses).toEqual(["https://example.com/page"]);
    await host.links.open("https://example.com/failure");
    expect(host.failure.value).toBe("The link could not be opened.");
  });

  test("selection moves through entries and clamps at the ends", async () => {
    const host = createHost(createTransport());
    await host.start();
    host.selection.move(1);
    expect(host.selection.current).toBe("first");
    host.selection.move(10);
    expect(host.selection.current).toBe("second");
    host.selection.move(-10);
    expect(host.selection.current).toBe("first");
  });

  test("applying a theme sets its appearance on the document", async () => {
    const previous = globalThis.document;
    const root = {
      dataset: {} as Record<string, string>,
      style: { setProperty() {}, removeProperty() {} },
    };
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { documentElement: root },
    });
    try {
      const host = createHost(createTransport());
      host.activate([
        definePlugin({
          identifier: "night",
          title: "Night",
          setup: (context) =>
            void context.themes.register({
              identifier: "night",
              title: "Night",
              appearance: "dark",
            }),
        }),
      ]);
      await host.themes.apply("night");
      expect(root.dataset.theme).toBe("dark");
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: previous });
    }
  });

  test("the current theme follows the saved preference", async () => {
    const host = createHost(createTransport());
    let current: string | undefined;
    host.activate([
      definePlugin({
        identifier: "themes",
        title: "Themes",
        setup(context) {
          context.themes.register({ identifier: "light", title: "Light", appearance: "light" });
          current = context.themes.current?.identifier;
        },
      }),
    ]);
    expect(current).toBeUndefined();
    await host.start();
    expect(host.themes.current?.identifier).toBe("light");
  });

  test("commands are listed with the plugin title as their default group", () => {
    const host = createHost(createTransport());
    host.activate([
      definePlugin({
        identifier: "reading",
        title: "Reading",
        setup(context) {
          context.commands.register(command("first"));
          context.commands.register({ ...command("second"), group: "Panels" });
        },
      }),
    ]);
    expect(host.commands.list().map((listed) => listed.group)).toEqual(["Reading", "Panels"]);
  });

  test("everything a plugin registered is disposed when it is deactivated", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    const seen: string[] = [];
    const activation = host.activate([
      definePlugin({
        identifier: "sample",
        title: "Sample",
        setup(context) {
          context.commands.register(command("sample", ["s"]));
          context.themes.register({ identifier: "sample", title: "Sample", appearance: "dark" });
          context.filter.contribute(["spoiler"]);
          context.subscribe((next) => void seen.push(next.session));
        },
      }),
    ]);
    expect(host.commands.list()).toHaveLength(1);
    expect(connection.words.get("sample")).toEqual(["spoiler"]);
    activation.dispose();
    expect(host.commands.list()).toHaveLength(0);
    expect(host.commands.bound("s")).toBeUndefined();
    expect(host.themes.list()).toHaveLength(0);
    expect(connection.words.has("sample")).toBe(false);
    await host.start();
    expect(seen).toEqual([]);
  });

  test("filter words from one plugin are merged under its identifier", () => {
    const connection = createTransport();
    const host = createHost(connection);
    let second = { dispose: () => {} };
    host.activate([
      definePlugin({
        identifier: "quiet",
        title: "Quiet",
        setup(context) {
          context.filter.contribute(["spoiler", "leak"]);
          second = context.filter.contribute(["leak", "finale"]);
        },
      }),
    ]);
    expect(connection.words.get("quiet")).toEqual(["spoiler", "leak", "finale"]);
    second.dispose();
    second.dispose();
    expect(connection.words.get("quiet")).toEqual(["spoiler", "leak"]);
  });

  test("a key already bound by another plugin is reported and keeps its first command", () => {
    const { reports, report } = reporting();
    const host = createHost(createTransport(), report);
    host.activate([
      definePlugin({
        identifier: "first",
        title: "First",
        setup: (context) => void context.commands.register(command("first.next", ["j"])),
      }),
      definePlugin({
        identifier: "second",
        title: "Second",
        setup: (context) => void context.commands.register(command("second.next", ["J", "j", "n"])),
      }),
    ]);
    expect(host.commands.bound("j")?.identifier).toBe("first.next");
    expect(host.commands.bound("n")?.identifier).toBe("second.next");
    expect(
      host.commands.list().find((listed) => listed.identifier === "second.next")?.keys,
    ).toEqual(["n"]);
    expect(reports).toEqual([
      'The key "J" of the command "second.next" was ignored: write "shift+j" or "j".',
      'The key "j" of the command "second.next" was ignored: it already runs "first.next".',
    ]);
  });

  test("a taken command identifier is reported and does not replace the first command", () => {
    const { reports, report } = reporting();
    const host = createHost(createTransport(), report);
    let runs = 0;
    host.activate([
      definePlugin({
        identifier: "both",
        title: "Both",
        setup(context) {
          context.commands.register({ ...command("same"), run: () => void (runs += 1) });
          context.commands.register(command("same")).dispose();
        },
      }),
    ]);
    expect(reports).toEqual(['The command "same" was ignored: that identifier is already taken.']);
    void host.commands.run("same");
    expect(runs).toBe(1);
  });

  test("a plugin that throws during setup is stopped and the others still start", () => {
    const { reports, report } = reporting();
    const host = createHost(createTransport(), report);
    const broken: Plugin = {
      identifier: "broken",
      title: "Broken",
      setup(context) {
        context.commands.register(command("broken.partial", ["b"]));
        throw new Error("broken");
      },
    };
    const working = definePlugin({
      identifier: "working",
      title: "Working",
      setup: (context) => void context.commands.register(command("working", ["w"])),
    });
    host.activate([broken, working]);
    expect(host.commands.list().map((listed) => listed.identifier)).toEqual(["working"]);
    expect(reports).toEqual(['The plugin "broken" failed to start and was stopped.']);
  });

  test("a plugin whose asynchronous setup rejects is stopped", async () => {
    const { reports, report } = reporting();
    const host = createHost(createTransport(), report);
    host.activate([
      definePlugin({
        identifier: "later",
        title: "Later",
        async setup(context) {
          context.commands.register(command("later"));
          await Promise.resolve();
          throw new Error("later");
        },
      }),
    ]);
    expect(host.commands.list()).toHaveLength(1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(host.commands.list()).toHaveLength(0);
    expect(reports).toEqual(['The plugin "later" failed to start and was stopped.']);
  });

  test("a plugin identifier that is already active is reported and skipped", () => {
    const { reports, report } = reporting();
    const host = createHost(createTransport(), report);
    const plugin = definePlugin({
      identifier: "twice",
      title: "Twice",
      setup: (context) => void context.commands.register(command("twice")),
    });
    host.activate([plugin, plugin]);
    expect(host.commands.list()).toHaveLength(1);
    expect(reports).toEqual(['The plugin "twice" was ignored: it is already active.']);
  });

  test("a command that throws shows a failure and other commands keep working", async () => {
    const host = createHost(createTransport());
    let runs = 0;
    host.activate([
      definePlugin({
        identifier: "mixed",
        title: "Mixed",
        setup(context) {
          context.commands.register({
            ...command("failing"),
            run: () => {
              throw new Error("failing");
            },
          });
          context.commands.register({ ...command("working"), run: () => void (runs += 1) });
        },
      }),
    ]);
    await host.commands.run("failing");
    expect(host.failure.value).toBe("That command did not finish.");
    await host.commands.run("working");
    expect(runs).toBe(1);
  });

  test("a snapshot listener that throws does not stop the other listeners", () => {
    const connection = createTransport();
    const { reports, report } = reporting();
    const host = createHost(connection, report);
    const received: string[] = [];
    host.activate([
      definePlugin({
        identifier: "throwing",
        title: "Throwing",
        setup: (context) =>
          void context.subscribe(() => {
            throw new Error("listener");
          }),
      }),
      definePlugin({
        identifier: "listening",
        title: "Listening",
        setup: (context) => void context.subscribe((next) => void received.push(next.session)),
      }),
    ]);
    void host.start();
    connection.emit(snapshot);
    expect(received).toEqual(["signedIn"]);
    expect(reports).toEqual(['A snapshot listener of the plugin "throwing" failed.']);
  });

  test("a layout change shows at once, is saved whole and keeps the feed reference", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    const feed = host.snapshot.feed;
    await host.layout.update({ isSidebarCollapsed: true });
    expect(host.snapshot.preferences.layout.isSidebarCollapsed).toBe(true);
    expect(host.snapshot.feed).toBe(feed);
    expect(connection.layouts).toEqual([
      { ...snapshot.preferences.layout, isSidebarCollapsed: true },
    ]);
  });

  test("a snapshot equal to the current one keeps the references of its feed", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    const feed = host.snapshot.feed;
    connection.emit(structuredClone(host.snapshot));
    expect(host.snapshot.feed).toBe(feed);
  });

  test("plugins navigate through their context", () => {
    const host = createHost(createTransport());
    host.activate([
      definePlugin({
        identifier: "places",
        title: "Places",
        setup: (context) => {
          context.navigation.go("bookmarks");
          context.navigation.open({ kind: "post", identifier: "first" });
        },
      }),
    ]);
    expect(host.navigation.current).toEqual({
      destination: "bookmarks",
      surface: { kind: "bookmarks" },
      stack: [{ kind: "post", identifier: "first" }],
    });
  });

  test("the surface shown is opened at start and whenever the route changes it", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    host.navigation.select({ kind: "home", tab: "following" });
    host.navigation.go("search");
    host.navigation.open({ kind: "profile", handle: "reader", tab: "posts" });
    host.navigation.back();
    expect(connection.opened).toEqual([
      { kind: "home", tab: "forYou" },
      { kind: "home", tab: "following" },
      { kind: "profile", handle: "reader", tab: "posts" },
    ]);
  });
});

describe("history", () => {
  const posts = snapshot.feed.entries.flatMap((entry) =>
    entry.kind === "post" ? [entry.post] : [],
  );

  test("history answers to its keys and leaves for home when its plugin is turned off", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    expect(host.commands.bound("7")?.identifier).toBe("go.history");
    expect(host.commands.bound("g y")?.identifier).toBe("go.history");
    await host.commands.run("go.history");
    expect(host.navigation.current.destination).toBe("history");
    expect(connection.opened.at(-1)).toEqual({ kind: "history" });
    await host.plugins.setEnabled("history", false);
    expect(host.navigation.current.destination).toBe("home");
    expect(host.commands.bound("g y")).toBeUndefined();
  });

  test("a snapshot that turns history off leaves the history screen", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    host.navigation.go("history");
    connection.emit({
      ...snapshot,
      preferences: { ...snapshot.preferences, disabledPlugins: ["history"] },
    });
    expect(host.navigation.current.destination).toBe("home");
  });

  test("history commands pause, resume and clear through the core", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    await host.commands.run("history.pause");
    expect(host.snapshot.preferences.isHistoryPaused).toBe(true);
    await host.commands.run("history.pause");
    expect(host.snapshot.preferences.isHistoryPaused).toBe(false);
    await host.commands.run("history.clear");
    expect(connection.history).toEqual(["pause", "resume", "clear"]);
  });

  test("another plugin cannot clear or pause history while it is disabled", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    let history: Context["history"] | undefined;
    host.activate([
      ...plugins,
      definePlugin({
        identifier: "other",
        title: "Other",
        setup(context) {
          history = context.history;
        },
      }),
    ]);
    await host.start();
    await host.plugins.setEnabled("history", false);
    await history?.clear();
    await history?.setPaused(true);
    expect(history).toBeDefined();
    expect(connection.history).toEqual([]);
  });

  test("the history filter is sent to the core and kept for the next visit", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    await host.history.filter("calm");
    expect(host.history.query).toBe("calm");
    expect(connection.history).toEqual(["filter calm"]);
  });

  test("a requested article opens once its thread arrives and is recorded as read", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    const surface = { kind: "post" as const, identifier: "first" };
    host.navigation.open(surface);
    host.reader.request();
    expect(host.reader.isOpen).toBe(false);
    connection.emit({ ...snapshot, surface, thread: posts });
    expect(host.reader.isOpen).toBe(true);
    expect(connection.history).toEqual(["read"]);
    host.reader.close();
    connection.emit({ ...snapshot, surface, thread: posts });
    expect(host.reader.isOpen).toBe(false);
  });

  test("an article request is dropped when the reader leaves before the thread arrives", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    const surface = { kind: "post" as const, identifier: "first" };
    host.navigation.open(surface);
    host.reader.request();
    host.navigation.back();
    host.navigation.open(surface);
    connection.emit({ ...snapshot, surface, thread: posts });
    expect(host.reader.isOpen).toBe(false);
    expect(connection.history).toEqual([]);
  });
});
