import { describe, expect, test } from "bun:test";
import { definePlugin } from "@basalt/sdk";
import { destinations } from "../../../plugins/destinations";
import { navigation } from "../../../plugins/navigation";
import { tabs } from "../../../plugins/tabs";
import { plugins } from "@basalt/plugins";

import { createTransport, snapshot } from "./double";
import { createHost } from "./host";
import { installKeyboard } from "./keyboard";

interface Pressed {
  readonly key: string;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
  readonly repeat?: boolean;
}

function press(target: EventTarget, pressed: Pressed): Event {
  const event = Object.assign(new Event("keydown", { cancelable: true }), {
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    ...pressed,
  });
  target.dispatchEvent(event);
  return event;
}

function recording() {
  const runs: string[] = [];
  const plugin = definePlugin({
    identifier: "recording",
    title: "Recording",
    setup(context) {
      context.commands.register({
        identifier: "next",
        title: "Next",
        keys: ["j"],
        run: () => void runs.push("next"),
      });
      context.commands.register({
        identifier: "search",
        title: "Search",
        keys: ["mod+k"],
        run: () => void runs.push("search"),
      });
    },
  });
  const host = createHost(createTransport());
  host.activate([plugin]);
  const target = new EventTarget();
  const keyboard = installKeyboard(host, target);
  return { host, runs, target, keyboard };
}

describe("keyboard", () => {
  test("escape leaves focus mode before navigating back", async () => {
    const host = createHost(createTransport());
    host.activate(plugins);
    await host.start();
    host.navigation.open({ kind: "post", identifier: "first" });
    await host.commands.run("focus.toggle");
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    expect(press(target, { key: "Escape" }).defaultPrevented).toBe(true);
    expect(host.snapshot.preferences.layout.isFocusMode).toBe(false);
    expect(host.navigation.current.stack).toHaveLength(1);
    keyboard.dispose();
  });
  test("inspector controls keep their keys instead of running global shortcuts", () => {
    const previous = globalThis.HTMLElement;
    class InspectorControl {
      isContentEditable = false;
      constructor(readonly kind: "summary" | "button") {}
      closest(selector: string) {
        return selector.includes("Post inspector") && selector.includes(this.kind) ? this : null;
      }
    }
    Object.defineProperty(globalThis, "HTMLElement", {
      configurable: true,
      value: InspectorControl,
    });
    try {
      const { host, runs, target, keyboard } = recording();
      host.activate([
        definePlugin({
          identifier: "activation",
          title: "Activation",
          setup(context) {
            context.commands.register({
              identifier: "activation.enter",
              title: "Enter",
              keys: ["enter"],
              run: () => void runs.push("enter"),
            });
            context.commands.register({
              identifier: "activation.space",
              title: "Space",
              keys: ["space"],
              run: () => void runs.push("space"),
            });
          },
        }),
      ]);
      for (const kind of ["summary", "button"] as const) {
        for (const key of ["Enter", " ", "j"]) {
          const event = Object.assign(new Event("keydown", { cancelable: true }), {
            key,
            metaKey: false,
            ctrlKey: false,
            altKey: false,
            shiftKey: false,
          });
          Object.defineProperty(event, "target", { value: new InspectorControl(kind) });
          target.dispatchEvent(event);
          expect(event.defaultPrevented).toBe(false);
        }
      }
      expect(runs).toEqual([]);
      keyboard.dispose();
    } finally {
      Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: previous });
    }
  });
  test("the inspector follows keyboard selection and escape closes it", async () => {
    const host = createHost(createTransport());
    host.activate(plugins);
    await host.start();
    await host.plugins.setEnabled("inspector", true);
    host.selection.set("first");
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    press(target, { key: "i" });
    expect(host.inspector.isOpen).toBe(true);
    press(target, { key: "j" });
    expect(host.selection.current).toBe("second");
    press(target, { key: "Escape" });
    expect(host.inspector.isOpen).toBe(false);
    keyboard.dispose();
  });
  test("the article copy shortcut uses the thread export instead of the selected post", async () => {
    const connection = createTransport();
    connection.exportThread = async () => "thread markdown";
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    host.navigation.open({ kind: "post", identifier: "first" });
    const thread = snapshot.feed.entries.flatMap((entry) =>
      entry.kind === "post" ? [entry.post] : [],
    );
    connection.emit({ ...snapshot, surface: { kind: "post", identifier: "first" }, thread });
    expect(host.commands.bound("mod+shift+c")?.identifier).toBe("share.json");
    host.reader.toggle();
    expect(host.commands.bound("mod+shift+c")?.identifier).toBe("reader.copy");
    expect(
      host.commands.list().find((command) => command.identifier === "reader.copy")?.keys,
    ).toEqual(["mod+shift+c"]);
    expect(
      host.commands.list().find((command) => command.identifier === "share.json")?.keys,
    ).toEqual([]);
    let copied = "";
    host.share.copy = async (text) => {
      copied = await text;
    };
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    expect(press(target, { key: "C", metaKey: true, shiftKey: true }).defaultPrevented).toBe(true);
    await Promise.resolve();
    expect(copied).toBe("thread markdown");
    host.reader.close();
    expect(host.commands.bound("mod+shift+c")?.identifier).toBe("share.json");
    keyboard.dispose();
  });
  test("escape returns from the article without leaving its post", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    await host.start();
    host.navigation.open({ kind: "post", identifier: "first" });
    const thread = snapshot.feed.entries.flatMap((entry) =>
      entry.kind === "post" ? [entry.post] : [],
    );
    connection.emit({ ...snapshot, surface: { kind: "post", identifier: "first" }, thread });
    host.reader.toggle();
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    expect(host.reader.isOpen).toBe(true);
    expect(press(target, { key: "Escape" }).defaultPrevented).toBe(true);
    expect(host.reader.isOpen).toBe(false);
    expect(host.navigation.current.stack).toHaveLength(1);
    keyboard.dispose();
  });
  test("escape closes a linked article before leaving the open post", () => {
    const host = createHost(createTransport());
    host.navigation.open({ kind: "post", identifier: "first" });
    host.links.read("https://journal.example.com/essays/quiet");
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    expect(press(target, { key: "Escape" }).defaultPrevented).toBe(true);
    expect(host.links.current).toBeNull();
    expect(host.navigation.current.stack).toHaveLength(1);
    keyboard.dispose();
  });
  test("repeated keydowns neither run shortcuts nor complete a sequence", () => {
    const { host, runs, target, keyboard } = recording();
    host.activate([navigation]);
    press(target, { key: "j", repeat: true });
    expect(runs).toEqual([]);
    press(target, { key: "g" });
    press(target, { key: "g", repeat: true });
    expect(host.feed.request).toBe(0);
    expect(host.pendingKeys.value).toBe("g");
    press(target, { key: "g" });
    expect(host.feed.request).toBe(1);
    keyboard.dispose();
  });
  test("the tab aliases select the next and previous tabs", () => {
    const host = createHost(createTransport());
    host.activate([tabs]);
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    press(target, { key: "n" });
    expect(host.navigation.current.surface).toEqual({ kind: "home", tab: "following" });
    press(target, { key: "p" });
    expect(host.navigation.current.surface).toEqual({ kind: "home", tab: "forYou" });
    keyboard.dispose();
  });

  test("the newest posts alias works on home only", () => {
    const host = createHost(createTransport());
    host.activate([navigation]);
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    press(target, { key: "u" });
    expect(host.feed.request).toBe(1);
    host.navigation.go("bookmarks");
    press(target, { key: "u" });
    expect(host.feed.request).toBe(1);
    keyboard.dispose();
  });

  test("the top sequence reveals the top of the current feed", () => {
    const host = createHost(createTransport());
    host.activate([navigation]);
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    press(target, { key: "g" });
    press(target, { key: "g" });
    expect(host.feed.request).toBe(1);
    keyboard.dispose();
  });

  test("opening the palette cancels a pending sequence", () => {
    const { host, target, keyboard } = recording();
    host.activate([destinations]);
    press(target, { key: "g" });
    host.palette.toggle();
    press(target, { key: "h" });
    expect(host.pendingKeys.value).toBeNull();
    host.palette.close();
    press(target, { key: "n" });
    expect(host.navigation.current.destination).toBe("home");
    keyboard.dispose();
  });

  test("escape clears the selection when there is no page to go back to", () => {
    const host = createHost(createTransport());
    host.activate([destinations]);
    host.selection.set("post");
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    press(target, { key: "Escape" });
    expect(host.selection.current).toBeNull();
    keyboard.dispose();
  });
  test("a destination sequence opens its destination", () => {
    const host = createHost(createTransport());
    host.activate([destinations]);
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    press(target, { key: "g" });
    press(target, { key: "n" });
    expect(host.navigation.current.destination).toBe("notifications");
    keyboard.dispose();
  });
  test("a sequence runs only after its two keys are pressed", () => {
    const { host, runs, target, keyboard } = recording();
    host.activate([
      definePlugin({
        identifier: "sequence",
        title: "Sequence",
        setup(context) {
          context.commands.register({
            identifier: "home",
            title: "Home",
            keys: ["g h"],
            run: () => void runs.push("home"),
          });
        },
      }),
    ]);
    expect(press(target, { key: "g" }).defaultPrevented).toBe(true);
    expect(runs).toEqual([]);
    press(target, { key: "h" });
    expect(runs).toEqual(["home"]);
    keyboard.dispose();
  });

  test("a mismatched second key can still run its own command", () => {
    const { host, runs, target, keyboard } = recording();
    host.activate([
      definePlugin({
        identifier: "sequence",
        title: "Sequence",
        setup(context) {
          context.commands.register({
            identifier: "home",
            title: "Home",
            keys: ["g h"],
            run: () => void runs.push("home"),
          });
        },
      }),
    ]);
    press(target, { key: "g" });
    press(target, { key: "j" });
    expect(runs).toEqual(["next"]);
    keyboard.dispose();
  });

  test("a pending sequence expires before a later second key", async () => {
    const { host, runs, target, keyboard } = recording();
    host.activate([
      definePlugin({
        identifier: "sequence",
        title: "Sequence",
        setup(context) {
          context.commands.register({
            identifier: "home",
            title: "Home",
            keys: ["g h"],
            run: () => void runs.push("home"),
          });
        },
      }),
    ]);
    press(target, { key: "g" });
    expect(host.pendingKeys.value).toBe("g");
    await Bun.sleep(1100);
    expect(host.pendingKeys.value).toBeNull();
    press(target, { key: "h" });
    expect(runs).toEqual([]);
    keyboard.dispose();
  });

  test("a single key and a sequence cannot claim the same prefix", () => {
    const reports: string[] = [];
    const host = createHost(createTransport(), (message) => reports.push(message));
    host.activate([
      definePlugin({
        identifier: "conflicts",
        title: "Conflicts",
        setup(context) {
          context.commands.register({
            identifier: "single",
            title: "Single",
            keys: ["g"],
            run: () => {},
          });
          context.commands.register({
            identifier: "sequence",
            title: "Sequence",
            keys: ["g h"],
            run: () => {},
          });
        },
      }),
    ]);
    expect(host.commands.bound("g")?.identifier).toBe("single");
    expect(host.commands.bound("g h")).toBeUndefined();
    expect(reports).toHaveLength(1);
  });

  test("single key shortcuts do not run while the palette is open", () => {
    const { host, runs, target, keyboard } = recording();
    host.palette.toggle();
    press(target, { key: "j" });
    expect(runs).toEqual([]);
    keyboard.dispose();
  });

  test("both palette shortcuts close an open palette", () => {
    const host = createHost(createTransport());
    host.activate([
      definePlugin({
        identifier: "palette",
        title: "Palette",
        setup(context) {
          context.commands.register({
            identifier: "palette.toggle",
            title: "Open palette",
            keys: ["mod+k", "mod+shift+p"],
            run: context.palette.toggle,
          });
        },
      }),
    ]);
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    for (const pressed of [
      { key: "k", metaKey: true },
      { key: "p", metaKey: true, shiftKey: true },
    ]) {
      host.palette.toggle();
      host.panels.toggle("filtered");
      const event = press(target, pressed);
      expect(host.palette.isOpen).toBe(false);
      expect(event.defaultPrevented).toBe(true);
      host.panels.toggle("filtered");
    }
    keyboard.dispose();
  });
  test("a registered command runs from its key and the key's default is prevented", () => {
    const { runs, target, keyboard } = recording();
    const event = press(target, { key: "j" });
    expect(runs).toEqual(["next"]);
    expect(event.defaultPrevented).toBe(true);
    keyboard.dispose();
  });

  test("a chord with a modifier runs only with that modifier", () => {
    const { runs, target, keyboard } = recording();
    press(target, { key: "k" });
    press(target, { key: "j", metaKey: true });
    expect(runs).toEqual([]);
    press(target, { key: "k", metaKey: true });
    expect(runs).toEqual(["search"]);
    keyboard.dispose();
  });

  test("an unbound key is left to the system", () => {
    const { target, keyboard } = recording();
    const event = press(target, { key: "c", metaKey: true });
    expect(event.defaultPrevented).toBe(false);
    keyboard.dispose();
  });

  test("escape closes the open panel", () => {
    const { host, target, keyboard } = recording();
    host.panels.toggle("filtered");
    press(target, { key: "Escape" });
    expect(host.panels.open).toBeNull();
    keyboard.dispose();
  });

  test("shortcuts are ignored while typing in an input", () => {
    const previous = globalThis.HTMLElement;
    class Input {
      isContentEditable = false;
      closest() {
        return this;
      }
    }
    Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: Input });
    try {
      const { runs, target, keyboard } = recording();
      const event = Object.assign(new Event("keydown"), {
        key: "j",
        metaKey: false,
        ctrlKey: false,
        altKey: false,
      });
      Object.defineProperty(event, "target", { value: new Input() });
      target.dispatchEvent(event);
      expect(runs).toEqual([]);
      keyboard.dispose();
    } finally {
      Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: previous });
    }
  });

  test("shortcuts are ignored while a menu holds the focus", () => {
    const previous = globalThis.HTMLElement;
    class Item {
      isContentEditable = false;
      closest(selector: string) {
        return selector === '[role="menu"]' ? this : null;
      }
    }
    Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: Item });
    try {
      const { runs, target, keyboard } = recording();
      const event = Object.assign(new Event("keydown"), {
        key: "j",
        metaKey: false,
        ctrlKey: false,
        altKey: false,
      });
      Object.defineProperty(event, "target", { value: new Item() });
      target.dispatchEvent(event);
      expect(runs).toEqual([]);
      keyboard.dispose();
    } finally {
      Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: previous });
    }
  });

  test("the palette shortcut works while typing in an input", () => {
    const previous = globalThis.HTMLElement;
    class Input {
      isContentEditable = false;
      closest() {
        return this;
      }
    }
    Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: Input });
    try {
      const host = createHost(createTransport());
      host.activate([
        definePlugin({
          identifier: "palette",
          title: "Commands",
          setup(context) {
            context.commands.register({
              identifier: "palette.toggle",
              title: "Open palette",
              keys: ["mod+k"],
              run: context.palette.toggle,
            });
          },
        }),
      ]);
      const target = new EventTarget();
      const keyboard = installKeyboard(host, target);
      const event = Object.assign(new Event("keydown", { cancelable: true }), {
        key: "k",
        metaKey: true,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
      });
      Object.defineProperty(event, "target", { value: new Input() });
      target.dispatchEvent(event);
      expect(host.palette.isOpen).toBe(true);
      keyboard.dispose();
    } finally {
      Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: previous });
    }
  });

  test("while hints are shown letters build the prefix instead of running shortcuts", () => {
    const { host, runs, target, keyboard } = recording();
    host.hints.toggle();
    press(target, { key: "j" });
    press(target, { key: "k" });
    expect(host.hints.state.value).toEqual({ isActive: true, prefix: "jk" });
    expect(runs).toEqual([]);
    press(target, { key: "Backspace" });
    expect(host.hints.state.value.prefix).toBe("j");
    press(target, { key: "Escape" });
    expect(host.hints.state.value).toEqual({ isActive: false, prefix: "" });
    press(target, { key: "j" });
    expect(runs).toEqual(["next"]);
    keyboard.dispose();
  });

  test("a key that something else already handled is not a shortcut", () => {
    const { runs, target } = recording();
    const event = Object.assign(new Event("keydown", { cancelable: true }), {
      key: "j",
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
    });
    Object.defineProperty(event, "defaultPrevented", { value: true });
    target.dispatchEvent(event);
    expect(runs).toEqual([]);
  });
});
