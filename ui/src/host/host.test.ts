import { describe, expect, test } from "bun:test";
import type { Snapshot } from "@basalt/sdk";
import { createHost } from "./host";
import { installKeyboard } from "./keyboard";
import type { Transport } from "./transport";

const snapshot: Snapshot = {
  session: "signedIn",
  preferences: { theme: "light" },
  feed: {
    status: "ready",
    entries: ["first", "second"].map((identifier) => ({
      identifier,
      isPromoted: false,
      repostedBy: null,
      post: {
        identifier,
        author: { identifier, name: "Reader", handle: "reader", avatar: null, isVerified: false },
        createdAt: "2026-01-01T00:00:00Z",
        text: [],
        media: [],
        counts: { replies: 0, reposts: 0, quotes: 0, likes: 0, bookmarks: 0, views: null },
        quote: null,
        permalink: "https://example.com",
      },
    })),
    filtered: [],
  },
};

function transport(): Transport {
  return {
    snapshot: async () => snapshot,
    listen: async () => () => {},
    signIn: async () => {},
    cancelSignIn: async () => {},
    loadMore: async () => {},
    open: async () => {},
    openLink: async () => {},
    setTheme: async () => {},
    setWords: async () => {},
  };
}

describe("host", () => {
  test("links open through the transport and report failures", async () => {
    const addresses: string[] = [];
    const connection = transport();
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
    const host = createHost(transport());
    await host.start();
    host.selection.move(1);
    expect(host.selection.current).toBe("first");
    host.selection.move(10);
    expect(host.selection.current).toBe("second");
    host.selection.move(-10);
    expect(host.selection.current).toBe("first");
  });

  test("a registered command runs from its key", async () => {
    const host = createHost(transport());
    const events = new EventTarget();
    let calls = 0;
    host.commands.register({
      identifier: "next",
      title: "Next",
      keys: ["j"],
      run: () => {
        calls += 1;
      },
    });
    const keyboard = installKeyboard(host, events);
    const event = Object.assign(new Event("keydown"), {
      key: "j",
      metaKey: false,
      ctrlKey: false,
      altKey: false,
    });
    events.dispatchEvent(event);
    expect(calls).toBe(1);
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
      const host = createHost(transport());
      const events = new EventTarget();
      let calls = 0;
      host.commands.register({
        identifier: "next",
        title: "Next",
        keys: ["j"],
        run: () => {
          calls += 1;
        },
      });
      const keyboard = installKeyboard(host, events);
      const event = Object.assign(new Event("keydown"), {
        key: "j",
        metaKey: false,
        ctrlKey: false,
        altKey: false,
      });
      Object.defineProperty(event, "target", { value: new Input() });
      events.dispatchEvent(event);
      expect(calls).toBe(0);
      keyboard.dispose();
    } finally {
      Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: previous });
    }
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
      const host = createHost(transport());
      host.themes.register({ identifier: "night", title: "Night", appearance: "dark" });
      await host.themes.apply("night");
      expect(root.dataset.theme).toBe("dark");
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: previous });
    }
  });

  test("plugin registrations are disposed when the plugin is deactivated", () => {
    const host = createHost(transport());
    const activation = host.activate([
      {
        identifier: "sample",
        title: "Sample",
        activate: (current) =>
          current.commands.register({ identifier: "sample", title: "Sample", run: () => {} }),
      },
    ]);
    expect(host.commands.list()).toHaveLength(1);
    activation.dispose();
    expect(host.commands.list()).toHaveLength(0);
  });
});
