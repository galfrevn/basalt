import { describe, expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import type { Entry, Line, Snapshot } from "@basalt/sdk";

import { createTransport, snapshot } from "./double";
import { createHost } from "./host";
import { installKeyboard } from "./keyboard";

const template = snapshot.feed.entries[0];

function row(identifier: string, line: Partial<Line>): Entry {
  if (template?.kind !== "post") throw new Error("the double has no post");
  return {
    ...template,
    identifier,
    post: { ...template.post, identifier },
    line: {
      hasLineAbove: false,
      hasLineBelow: false,
      isFocal: false,
      rails: [],
      parent: "focal",
      ordinal: 0,
      replies: 0,
      isCollapsed: false,
      hasMore: false,
      ...line,
    },
  };
}

function conversation(isFolded = false): Snapshot {
  const entries = [
    row("focal", { isFocal: true, parent: null, ordinal: 1, replies: 3 }),
    row("answer", { ordinal: 2, replies: 1, hasLineBelow: !isFolded, isCollapsed: isFolded }),
    row("follow", { ordinal: 3, parent: "answer", hasLineAbove: true }),
    row("open", { ordinal: 4, hasMore: true }),
  ].filter((entry) => !isFolded || entry.identifier !== "follow");
  return {
    ...snapshot,
    surface: { kind: "post", identifier: "focal" },
    feed: { ...snapshot.feed, entries },
  };
}

function press(target: EventTarget, key: string, shiftKey = false) {
  const event = Object.assign(new Event("keydown", { cancelable: true }), {
    key,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey,
  });
  target.dispatchEvent(event);
}

async function reading(next: Snapshot) {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  host.activate(plugins);
  host.navigation.open(next.surface);
  transport.emit(next);
  const target = new EventTarget();
  const keyboard = installKeyboard(host, target);
  return { transport, host, target, keyboard };
}

describe("conversation", () => {
  test("fold keys leave a conversation alone while another screen is shown", async () => {
    const { transport, host, target, keyboard } = await reading(conversation());
    host.navigation.go("home");
    host.selection.set("answer");
    press(target, "h");
    press(target, "ArrowRight");
    expect(transport.collapsed).toEqual([]);
    keyboard.dispose();
  });

  test("the fold key hides the replies of the selected reply, then steps to its parent", async () => {
    const { transport, host, target, keyboard } = await reading(conversation());
    host.selection.set("answer");
    press(target, "h");
    expect(transport.collapsed).toEqual([["answer", true]]);
    transport.emit(conversation(true));
    press(target, "ArrowLeft");
    expect(host.selection.current).toBe("focal");
    keyboard.dispose();
  });

  test("the right arrow shows folded replies, then steps into the first one", async () => {
    const { transport, host, target, keyboard } = await reading(conversation(true));
    host.selection.set("answer");
    press(target, "ArrowRight");
    expect(transport.collapsed).toEqual([["answer", false]]);
    transport.emit(conversation());
    press(target, "ArrowRight");
    expect(host.selection.current).toBe("follow");
    keyboard.dispose();
  });

  test("the right arrow opens a reply whose own replies are not loaded here", async () => {
    const { host, target, keyboard } = await reading(conversation());
    host.selection.set("open");
    press(target, "ArrowRight");
    expect(host.navigation.current.stack.at(-1)).toEqual({ kind: "post", identifier: "open" });
    keyboard.dispose();
  });

  test("the parent key selects the post a reply answers", async () => {
    const { host, target, keyboard } = await reading(conversation());
    host.selection.set("follow");
    press(target, "P", true);
    expect(host.selection.current).toBe("answer");
    keyboard.dispose();
  });

  test("the focal post is never folded, and the keys do nothing once the plugin is off", async () => {
    const { transport, host, target, keyboard } = await reading(conversation());
    host.selection.set("focal");
    press(target, "h");
    expect(transport.collapsed).toEqual([]);
    await host.plugins.setEnabled("conversation", false);
    host.selection.set("answer");
    press(target, "h");
    expect(transport.collapsed).toEqual([]);
    keyboard.dispose();
  });
});
