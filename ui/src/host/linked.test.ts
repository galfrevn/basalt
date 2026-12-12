import { describe, expect, test } from "bun:test";
import { definePlugin, type Article, type Context, type Entry, type Snapshot } from "@basalt/sdk";
import { plugins } from "@basalt/plugins";

import { createTransport, linkedArticle, snapshot } from "./double";
import { createHost } from "./host";

const address = "https://journal.example.com/essays/quiet";

function withLink(target: string): Snapshot {
  const entries = snapshot.feed.entries.map((entry): Entry => {
    if (entry.kind !== "post" || entry.identifier !== "first") return entry;
    return {
      ...entry,
      post: {
        ...entry.post,
        text: [
          { kind: "text", text: "Worth reading: " },
          { kind: "link", label: "journal.example.com/essays/qu…", target },
        ],
      },
    };
  });
  return { ...snapshot, feed: { ...snapshot.feed, entries } };
}

async function started(target = address) {
  const connection = createTransport();
  const host = createHost(connection);
  host.activate(plugins);
  await host.start();
  connection.emit(withLink(target));
  return { connection, host };
}

describe("links", () => {
  test("the links command reads the selected post's link and closes on the next press", async () => {
    const { connection, host } = await started();
    expect(host.commands.bound("shift+o")?.identifier).toBe("links.toggle");
    host.selection.set("first");
    await host.commands.run("links.toggle");
    await Promise.resolve();
    expect(connection.readArticles).toEqual([address]);
    expect(host.links.current).toEqual({
      status: "ready",
      address,
      article: linkedArticle(address),
    });
    await host.commands.run("links.toggle");
    expect(host.links.current).toBeNull();
  });

  test("the links command reads the address of the post's preview card", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    host.activate(plugins);
    await host.start();
    const previewed = "https://journal.example.com/essays/carded";
    const linked = withLink(address);
    connection.emit({
      ...linked,
      feed: {
        ...linked.feed,
        entries: linked.feed.entries.map((entry): Entry =>
          entry.kind === "post" && entry.identifier === "first"
            ? {
                ...entry,
                post: {
                  ...entry.post,
                  preview: {
                    target: previewed,
                    domain: "journal.example.com",
                    title: "Carded",
                    description: null,
                    image: null,
                  },
                },
              }
            : entry,
        ),
      },
    });
    host.selection.set("first");
    await host.commands.run("links.toggle");
    expect(connection.readArticles).toEqual([previewed]);
  });

  test("a post without a web link reads nothing", async () => {
    const { connection, host } = await started("mailto:someone@example.com");
    host.selection.set("first");
    await host.commands.run("links.toggle");
    host.selection.set("second");
    await host.commands.run("links.toggle");
    expect(connection.readArticles).toEqual([]);
    expect(host.links.current).toBeNull();
  });

  test("an open article hides the feed selection until it closes", async () => {
    const { host } = await started();
    host.selection.set("first");
    host.links.read(address);
    expect(host.selection.current).toBeNull();
    host.selection.move(1);
    host.selection.set("second");
    host.links.close();
    expect(host.selection.current).toBe("first");
  });

  test("changing the route or disabling the plugin closes the article", async () => {
    const { host } = await started();
    host.links.read(address);
    host.navigation.go("search");
    expect(host.links.current).toBeNull();
    host.links.read(address);
    await host.plugins.setEnabled("links", false);
    expect(host.links.current).toBeNull();
    host.links.read(address);
    expect(host.links.current).toBeNull();
    expect(host.links.isEnabled).toBe(false);
  });

  test("a failed read keeps the reason so the reader can open the page in the browser", async () => {
    const { host } = await started();
    host.links.read("https://unreachable.example.com/");
    expect(host.links.current?.status).toBe("loading");
    await Promise.resolve();
    expect(host.links.current).toEqual({
      status: "failed",
      address: "https://unreachable.example.com/",
      reason: "The site could not be reached.",
    });
  });

  test("an older answer never replaces the article read after it", async () => {
    const { connection, host } = await started();
    const answers: (() => void)[] = [];
    connection.readArticle = (requested) =>
      new Promise<Article>((resolve) => answers.push(() => resolve(linkedArticle(requested))));
    host.links.read("https://first.example.com/");
    host.links.read("https://second.example.com/");
    answers[1]!();
    answers[0]!();
    await Promise.resolve();
    await Promise.resolve();
    expect(host.links.current?.address).toBe("https://second.example.com/");
    expect(host.links.current?.status).toBe("ready");
    host.links.read("https://third.example.com/");
    host.links.close();
    answers[2]!();
    await Promise.resolve();
    expect(host.links.current).toBeNull();
  });

  test("copying an open article exports it through the core", async () => {
    const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const written: string[] = [];
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { clipboard: { writeText: async (text: string) => void written.push(text) } },
    });
    try {
      const { connection, host } = await started();
      await host.commands.run("links.copy");
      expect(connection.exportedArticles).toEqual([]);
      host.links.read(address);
      await Promise.resolve();
      await host.commands.run("links.copy");
      expect(connection.exportedArticles).toEqual([address]);
      expect(written).toEqual([`# A linked article\n\n${address}\n`]);
    } finally {
      if (previousNavigator) Object.defineProperty(globalThis, "navigator", previousNavigator);
      else Reflect.deleteProperty(globalThis, "navigator");
    }
  });

  test("another plugin cannot read links while the links plugin is disabled", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    let context: Context | undefined;
    host.activate([
      ...plugins,
      definePlugin({
        identifier: "other",
        title: "Other",
        setup(received) {
          context = received;
        },
      }),
    ]);
    await host.start();
    connection.emit(withLink(address));
    await host.plugins.setEnabled("links", false);
    host.selection.set("first");
    context?.links.toggle();
    await Promise.resolve();
    expect(connection.readArticles).toEqual([]);
    expect(host.commands.bound("shift+o")).toBeUndefined();
  });
});
