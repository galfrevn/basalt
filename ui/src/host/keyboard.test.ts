import { describe, expect, test } from "bun:test";
import { definePlugin } from "@basalt/sdk";

import { createTransport } from "./double";
import { createHost } from "./host";
import { installKeyboard } from "./keyboard";

interface Pressed {
  readonly key: string;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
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
