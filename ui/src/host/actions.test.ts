import { describe, expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import type { Snapshot } from "@basalt/sdk";

import { createTransport, snapshot } from "./double";
import { createHost } from "./host";
import { installKeyboard } from "./keyboard";

function liked(identifier: string): Snapshot {
  return {
    ...snapshot,
    feed: {
      ...snapshot.feed,
      entries: snapshot.feed.entries.map((entry) =>
        entry.kind === "post" && entry.post.identifier === identifier
          ? { ...entry, post: { ...entry.post, isLiked: true, isBookmarked: true } }
          : entry,
      ),
    },
  };
}

async function started(next: Snapshot = snapshot) {
  const transport = createTransport();
  const host = createHost(transport);
  await host.start();
  transport.emit(next);
  host.activate(plugins);
  return { transport, host };
}

describe("actions", () => {
  test("a toggle asks for the opposite of what the post shows", async () => {
    const { transport, host } = await started(liked("first"));
    await host.actions.like("first");
    await host.actions.like("second");
    await host.actions.bookmark("first");
    await host.actions.repost("second");
    expect(transport.acted).toEqual([
      { kind: "unlike", identifier: "first" },
      { kind: "like", identifier: "second" },
      { kind: "removeBookmark", identifier: "first" },
      { kind: "repost", identifier: "second" },
    ]);
  });

  test("a post that is no longer shown asks for nothing", async () => {
    const { transport, host } = await started();
    await host.actions.like("missing");
    expect(transport.acted).toEqual([]);
  });

  test("a reply sends its text for its parent", async () => {
    const { transport, host } = await started();
    await host.actions.reply("first", "calm");
    expect(transport.acted).toEqual([{ kind: "reply", identifier: "first", text: "calm" }]);
  });

  test("the action keys act on the selected post", async () => {
    const { transport, host } = await started();
    host.selection.set("second");
    await host.commands.run("post.like");
    await host.commands.run("post.repost");
    await host.commands.run("post.bookmark");
    expect(transport.acted.map((action) => action.kind)).toEqual(["like", "repost", "bookmark"]);
    expect(host.commands.bound("shift+r")?.identifier).toBe("post.repost");
    expect(host.commands.bound("l")?.identifier).toBe("post.like");
    expect(host.commands.bound("b")?.identifier).toBe("post.bookmark");
  });

  test("the reply key opens the composer for the selected post", async () => {
    const { host } = await started();
    host.selection.set("first");
    await host.commands.run("post.reply");
    expect(host.actions.composing).toBe("first");
    host.actions.close();
    expect(host.actions.composing).toBeNull();
  });

  test("no shortcut runs while the composer is open", async () => {
    const { transport, host } = await started();
    const target = new EventTarget();
    const keyboard = installKeyboard(host, target);
    host.selection.set("first");
    host.actions.compose("first");
    const press = Object.assign(new Event("keydown", { cancelable: true }), {
      key: "l",
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
    });
    target.dispatchEvent(press);
    await Promise.resolve();
    expect(transport.acted).toEqual([]);
    keyboard.dispose();
  });
});
