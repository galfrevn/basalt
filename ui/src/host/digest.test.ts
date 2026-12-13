import { describe, expect, test } from "bun:test";
import { definePlugin, type Digest, type PostEntry } from "@basalt/sdk";
import { plugins } from "@basalt/plugins";

import { createTransport, snapshot } from "./double";
import { createHost } from "./host";

function missed(identifier: string): PostEntry {
  const first = snapshot.feed.entries[0];
  if (first?.kind !== "post") throw new Error("the double needs a post");
  return {
    identifier,
    post: { ...first.post, identifier },
    repostedBy: null,
    isPromoted: false,
    isPinned: false,
    line: null,
  };
}

const digest: Digest = {
  missed: 24,
  sections: [
    { kind: "closely", entries: [missed("third")] },
    { kind: "links", entries: [missed("fourth")] },
  ],
};

async function started() {
  const connection = createTransport();
  const host = createHost(connection);
  host.activate(plugins);
  await host.start();
  return { connection, host };
}

describe("digest", () => {
  test("its key sequence opens it in the core and leaving it closes it", async () => {
    const { connection, host } = await started();
    expect(host.commands.bound("g m")?.identifier).toBe("digest.open");
    await host.commands.run("digest.open");
    expect(host.navigation.current.destination).toBe("digest");
    host.navigation.open({ kind: "post", identifier: "third" });
    host.navigation.back();
    expect(connection.digestRequests).toEqual(["open"]);
    host.navigation.go("home");
    expect(connection.digestRequests).toEqual(["open", "close"]);
  });

  test("a disabled digest cannot be opened and closes when it is turned off", async () => {
    const { connection, host } = await started();
    await host.plugins.setEnabled("digest", false);
    expect(host.commands.bound("g m")).toBeUndefined();
    host.navigation.go("digest");
    expect(host.navigation.current.destination).toBe("home");
    await host.plugins.setEnabled("digest", true);
    host.navigation.go("digest");
    await host.plugins.setEnabled("digest", false);
    expect(host.navigation.current.destination).toBe("home");
    expect(connection.digestRequests).toEqual(["open", "close"]);
  });

  test("keys move through the digest posts and post commands act on them", async () => {
    const { connection, host } = await started();
    connection.emit({ ...snapshot, digest });
    host.navigation.go("digest");
    host.selection.move(1);
    expect(host.selection.current).toBe("third");
    host.selection.move(1);
    expect(host.selection.current).toBe("fourth");
    await host.commands.run("post.like");
    expect(connection.acted).toEqual([{ kind: "like", identifier: "fourth" }]);
    host.navigation.go("home");
    expect(host.selection.current).toBeNull();
  });

  test("marking all as seen tells the core, returns home and shows the newest posts", async () => {
    const { connection, host } = await started();
    host.navigation.go("digest");
    const request = host.feed.request;
    await host.commands.run("digest.seen");
    expect(connection.digestRequests).toEqual(["open", "seen", "close"]);
    expect(host.navigation.current.destination).toBe("home");
    expect(host.feed.request).toBe(request + 1);
  });

  test("a rule change shows at once and sends the whole rules to the core", async () => {
    const { connection, host } = await started();
    await host.digest.setRules({ keywords: ["rust"] });
    expect(host.snapshot.preferences.digest.keywords).toEqual(["rust"]);
    expect(connection.digestRules).toEqual([
      { ...snapshot.preferences.digest, keywords: ["rust"] },
    ]);
  });

  test("a summarizer is offered while its plugin runs and its failures become rejections", async () => {
    const host = createHost(createTransport());
    host.activate([
      ...plugins.filter((plugin) => plugin.identifier !== "assistant"),
      definePlugin({
        identifier: "summaries",
        title: "Summaries",
        setup(context) {
          context.digest.summarize(() => {
            throw new Error("no summary");
          });
        },
      }),
    ]);
    await host.start();
    const summarizer = host.digest.summarizer;
    if (!summarizer) throw new Error("the summarizer was not offered");
    await expect(summarizer(digest, new AbortController().signal)).rejects.toThrow("no summary");
    await host.plugins.setEnabled("summaries", false);
    expect(host.digest.summarizer).toBeNull();
  });

  test("a stopped plugin cannot mark the digest as seen", async () => {
    const connection = createTransport();
    const host = createHost(connection);
    let markSeen: (() => Promise<void>) | undefined;
    host.activate([
      ...plugins,
      definePlugin({
        identifier: "other",
        title: "Other",
        setup(context) {
          markSeen = () => context.digest.markSeen();
        },
      }),
    ]);
    await host.start();
    await host.plugins.setEnabled("other", false);
    await markSeen?.();
    await host.plugins.setEnabled("other", true);
    await host.plugins.setEnabled("digest", false);
    await markSeen?.();
    expect(connection.digestRequests).toEqual([]);
  });
});
