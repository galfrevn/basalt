import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import type { Snapshot } from "@basalt/sdk";
import { createHost } from "./host";
import { createPreview, resumeDelay } from "./preview";

test("preview retains a pending restore across tab switches until acknowledged", async () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
  const preview = createPreview("signedIn", "online", storage);
  const entry = (await preview.snapshot()).feed.entries[4];
  if (!entry || entry.kind !== "post") throw new Error("missing post");
  const position = { identifier: entry.identifier, offset: 22 };
  await preview.rememberPosition({ kind: "home", tab: "forYou" }, [position]);
  const reopened = createPreview("signedIn", "online", storage);
  expect((await reopened.snapshot()).restorePosition).toEqual(position);
  await reopened.open({ kind: "home", tab: "following" });
  await reopened.open({ kind: "home", tab: "forYou" });
  expect((await reopened.snapshot()).restorePosition).toEqual(position);
  await reopened.acknowledgeRestore({ kind: "home", tab: "forYou" });
  await reopened.open({ kind: "home", tab: "following" });
  await reopened.open({ kind: "home", tab: "forYou" });
  expect((await reopened.snapshot()).restorePosition).toBeNull();
});

test("preview restores a saved home position after reopening", async () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  } as Storage;
  const first = createPreview("signedIn", "online", storage);
  const entry = (await first.snapshot()).feed.entries[4];
  if (!entry || entry.kind !== "post") throw new Error("missing post");
  await first.rememberPosition({ kind: "home", tab: "forYou" }, [
    { identifier: entry.identifier, offset: 22 },
  ]);
  const reopened = createPreview("signedIn", "online", storage);
  expect((await reopened.snapshot()).restorePosition).toEqual({
    identifier: entry.identifier,
    offset: 22,
  });
  expect((await reopened.snapshot()).leftOff).toBe(entry.identifier);
  await reopened.acknowledgeRestore({ kind: "home", tab: "forYou" });
  expect((await reopened.snapshot()).restorePosition).toBeNull();
});

test("preview falls back to the next saved row when the first is missing", async () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
  const preview = createPreview("signedIn", "online", storage);
  const entry = (await preview.snapshot()).feed.entries[4];
  if (!entry) throw new Error("missing post");
  const fallback = { identifier: entry.identifier, offset: -40 };
  values.set(
    "basalt-reading-forYou",
    JSON.stringify({ positions: [{ identifier: "missing-row", offset: 12 }, fallback] }),
  );
  expect((await createPreview("signedIn", "online", storage).snapshot()).restorePosition).toEqual(
    fallback,
  );
});

test("preview keeps position restoration disabled after reopening", async () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  } as Storage;
  const preview = createPreview("signedIn", "online", storage);
  const layout = (await preview.snapshot()).preferences.layout;
  await preview.setLayout({ ...layout, isReadingPositionRemembered: false });
  expect(
    (await createPreview("signedIn", "online", storage).snapshot()).preferences.layout
      .isReadingPositionRemembered,
  ).toBe(false);
});

test("preview hiding and muting can be undone", async () => {
  const preview = createPreview();
  const before = await preview.snapshot();
  const entry = before.feed.entries.find((item) => item.kind === "post");
  if (!entry || entry.kind !== "post") throw new Error("missing post");
  await preview.setHidden(entry.post.identifier, true);
  expect(
    (await preview.snapshot()).feed.filtered.some(
      (item) => item.reason.kind === "hidden" && item.entry.identifier === entry.identifier,
    ),
  ).toBe(true);
  await preview.setHidden(entry.post.identifier, false);
  expect((await preview.snapshot()).feed.entries).toEqual(before.feed.entries);
  await preview.setMuted(entry.post.author.handle, true);
  expect((await preview.snapshot()).preferences.muted.map((muted) => muted.handle)).toContain(
    entry.post.author.handle,
  );
  await preview.setMuted(entry.post.author.handle, false);
  expect(
    (await preview.snapshot()).feed.entries.some((item) => item.identifier === entry.identifier),
  ).toBe(true);
});
import { sampleEntries, sampleMoreReplies } from "../preview/snapshot";
test("preview keeps the sample thread when a reply is inserted among its posts", async () => {
  const preview = createPreview();
  await preview.open({ kind: "post", identifier: "just-now" });
  await preview.act({ kind: "reply", identifier: "just-now", text: "A new reply" });
  expect((await preview.snapshot()).thread?.map((post) => post.identifier)).toEqual([
    "just-now",
    "article-2",
    "article-3",
    "article-4",
    "article-5",
  ]);
});
test("preview exposes a five post author thread only on its conversation", async () => {
  const preview = createPreview();
  await preview.open({ kind: "post", identifier: "just-now" });
  const snapshot = await preview.snapshot();
  expect(snapshot.thread?.map((post) => post.identifier)).toEqual([
    "just-now",
    "article-2",
    "article-3",
    "article-4",
    "article-5",
  ]);
  expect(new Set(snapshot.thread?.map((post) => post.author.identifier)).size).toBe(1);
  await preview.loadMore();
  expect((await preview.snapshot()).thread).toHaveLength(5);
  await preview.open({ kind: "home", tab: "forYou" });
  expect((await preview.snapshot()).thread).toBeNull();
  await preview.open({ kind: "post", identifier: "just-now" });
  expect((await preview.snapshot()).thread).toHaveLength(5);
  await preview.setHidden("article-3", true);
  expect((await preview.snapshot()).thread).toBeNull();
});

test("preview exports sample post data as json", async () => {
  const preview = createPreview();
  const entry = (await preview.snapshot()).feed.entries.find((item) => item.kind === "post");
  if (!entry || entry.kind !== "post") throw new Error("missing post");
  expect(JSON.parse(await preview.export([entry.post.identifier], "json"))).toMatchObject({
    identifier: entry.post.identifier,
    author: { name: entry.post.author.name, handle: entry.post.author.handle },
  });
  expect(await preview.export([entry.post.identifier], "markdown")).toBe("Preview output");
});

test("preview exports a selected post after it is filtered", async () => {
  const preview = createPreview();
  const entry = (await preview.snapshot()).feed.entries.find((item) => item.kind === "post");
  if (!entry || entry.kind !== "post") throw new Error("Post unavailable");
  await preview.setHidden(entry.post.identifier, true);
  expect(JSON.parse(await preview.export([entry.post.identifier], "json"))).toMatchObject({
    identifier: entry.post.identifier,
  });
});

test("preview exports the current surface copy when a cached copy differs", async () => {
  const preview = createPreview();
  await preview.setHidden("just-now", true);
  await preview.open({ kind: "post", identifier: "just-now" });
  const before = postOf(await preview.snapshot(), "just-now");
  await preview.act({ kind: "like", identifier: "just-now" });
  const exported = JSON.parse(await preview.export(["just-now"], "json"));
  expect(exported.counts.likes).toBe(before.counts.likes + 1);
});

test("preview does not export a post found only on another surface", async () => {
  const preview = createPreview();
  await preview.open({ kind: "lists" });
  await expect(preview.export(["just-now"], "json")).rejects.toThrow("Post unavailable");
});

test("preview post routes use the requested timeline post as focal", () => {
  const timeline = sampleEntries({ kind: "home", tab: "forYou" }, 0);
  for (const identifier of ["just-now", "landscape"]) {
    const original = timeline.find(
      (entry) => entry.kind === "post" && entry.post.identifier === identifier,
    );
    const conversation = sampleEntries({ kind: "post", identifier }, 0);
    const focal = conversation.find((entry) => entry.kind === "post" && entry.line?.isFocal);
    expect(focal?.kind === "post" && focal.post).toEqual(
      original?.kind === "post" && original.post,
    );
  }
});

test("preview folds a branch of a conversation and shows the same rows again", async () => {
  const preview = createPreview("signedIn");
  await preview.open({ kind: "post", identifier: "three-photos" });
  const open = (await preview.snapshot()).feed.entries;
  const branch = open.find(
    (entry) =>
      entry.kind === "post" && entry.line !== null && !entry.line.isFocal && entry.line.replies > 2,
  );
  if (branch?.kind !== "post" || !branch.line) throw new Error("the sample has a branch");
  expect(open.some((entry) => entry.kind === "post" && entry.line?.rails.length === 4)).toBe(true);
  await preview.setCollapsed(branch.post.identifier, true);
  const folded = (await preview.snapshot()).feed.entries;
  expect(folded).toHaveLength(open.length - branch.line.replies);
  expect(folded.find((entry) => entry.identifier === branch.identifier)).toMatchObject({
    line: { isCollapsed: true, hasLineBelow: false },
  });
  await preview.setCollapsed(branch.post.identifier, false);
  const shown = (await preview.snapshot()).feed.entries;
  expect(shown).toEqual(open);
  expect(
    shown.filter((entry, position) => entry !== open[position]).map((entry) => entry.identifier),
  ).toEqual([branch.identifier]);
});

test("preview reply pages advance through the remaining samples and stop", () => {
  const first = sampleMoreReplies(1, 0);
  const second = sampleMoreReplies(2, 0);
  expect(first).toHaveLength(2);
  expect(second).toHaveLength(2);
  expect(first.map((entry) => entry.kind === "post" && entry.post.text)).not.toEqual(
    second.map((entry) => entry.kind === "post" && entry.post.text),
  );
  expect(sampleMoreReplies(3, 0)).toEqual([]);
});

test("preview starts with sample entries and appends distinct entries", async () => {
  const preview = createPreview("signedIn");
  const first = await preview.snapshot();
  const firstCount = first.feed.entries.length;
  expect(firstCount).toBeGreaterThan(20);
  expect(first.feed.filtered.map((item) => item.reason.kind)).toEqual(
    expect.arrayContaining(["promoted", "bait", "word"]),
  );
  await preview.loadMore();
  const next = await preview.snapshot();
  expect(next.feed.entries.length).toBeGreaterThan(firstCount);
  expect(next.feed.status).toBe("ready");
  expect(new Set(next.feed.entries.map((entry) => entry.identifier)).size).toBe(
    next.feed.entries.length,
  );
});

test("preview sign in and cancellation change the session", async () => {
  const preview = createPreview("signedOut");
  await preview.signIn();
  expect((await preview.snapshot()).session).toBe("signingIn");
  await preview.cancelSignIn();
  expect((await preview.snapshot()).session).toBe("signedOut");
});

test("preview opens a profile with its header and one pinned post", async () => {
  const preview = createPreview("signedIn");
  const profile = { kind: "profile", handle: "maravale", tab: "posts" } as const;
  await preview.open(profile);
  const opened = await preview.snapshot();
  expect(opened.header?.kind).toBe("profile");
  expect(
    opened.feed.entries.filter((entry) => entry.kind === "post" && entry.isPinned),
  ).toHaveLength(1);
  await preview.loadMore();
  const more = await preview.snapshot();
  expect(more.feed.entries.filter((entry) => entry.kind === "post" && entry.isPinned)).toHaveLength(
    1,
  );
});

test("preview opens every surface with sample posts and keeps them for going back", async () => {
  const preview = createPreview("signedIn");
  const search = { kind: "search", query: "calm", tab: "latest" } as const;
  await preview.open(search);
  const opened = await preview.snapshot();
  expect(opened.surface).toEqual(search);
  expect(opened.feed.status).toBe("ready");
  expect(opened.feed.entries.length).toBeGreaterThan(0);
  await preview.open({ kind: "home", tab: "forYou" });
  await preview.open(search);
  expect((await preview.snapshot()).feed.entries).toBe(opened.feed.entries);
});

test("the lists overview does not append posts when loading more", async () => {
  const preview = createPreview();
  await preview.open({ kind: "lists" });
  const before = await preview.snapshot();
  await preview.loadMore();
  const after = await preview.snapshot();
  expect(after.feed).toEqual(before.feed);
  expect(after.feed.entries.every((entry) => entry.kind === "list")).toBe(true);
});

test("preview home tabs keep their selections when switched by keyboard commands", async () => {
  const preview = createPreview("signedIn");
  const open = preview.open;
  let opening = Promise.resolve();
  preview.open = (surface) => (opening = open(surface));
  const host = createHost(preview);
  host.activate(plugins);
  await host.start();
  await opening;
  host.selection.move(1);
  const first = host.selection.current;
  expect(first).not.toBeNull();
  expect(host.commands.bound(">")?.identifier).toBe("tab.next");
  await host.commands.run("tab.next");
  await opening;
  expect(host.snapshot.surface).toEqual({ kind: "home", tab: "following" });
  expect(host.selection.current).toBeNull();
  host.selection.move(1);
  const following = host.selection.current;
  expect(following).not.toBeNull();
  expect(host.commands.bound("<")?.identifier).toBe("tab.previous");
  await host.commands.run("tab.previous");
  await opening;
  expect(host.snapshot.surface).toEqual({ kind: "home", tab: "forYou" });
  expect(host.selection.current).toBe(first);
  await host.commands.run("tab.next");
  await opening;
  expect(host.selection.current).toBe(following);
});

test("preview search pages append people on the people tab", async () => {
  const preview = createPreview();
  await preview.open({ kind: "search", query: "calm", tab: "people" });
  const initial = (await preview.snapshot()).feed.entries.length;
  await preview.loadMore();
  const entries = (await preview.snapshot()).feed.entries;
  expect(entries.length).toBeGreaterThan(initial);
  expect(entries.every((entry) => entry.kind === "person")).toBe(true);
  expect(new Set(entries.map((entry) => entry.identifier)).size).toBe(entries.length);
});

test("preview media search pages contain only posts with media", async () => {
  const preview = createPreview();
  await preview.open({ kind: "search", query: "calm", tab: "media" });
  const initialEntries = (await preview.snapshot()).feed.entries;
  expect(initialEntries.length).toBeGreaterThan(0);
  await preview.loadMore();
  const entries = (await preview.snapshot()).feed.entries;
  expect(entries.length).toBeGreaterThan(initialEntries.length);
  expect(entries.every((entry) => entry.kind === "post" && entry.post.media.length > 0)).toBe(true);
});

test("a page finishes loading for its own surface after switching tabs", async () => {
  const preview = createPreview("signedIn");
  const all = { kind: "notifications", tab: "all", mentions: { kind: "everyone" } } as const;
  const mentions = {
    kind: "notifications",
    tab: "mentions",
    mentions: { kind: "everyone" },
  } as const;
  await preview.open(all);
  const initialCount = (await preview.snapshot()).feed.entries.length;
  const loading = preview.loadMore();
  await preview.open(mentions);
  await loading;
  expect((await preview.snapshot()).surface).toEqual(mentions);
  await preview.open(all);
  const returned = await preview.snapshot();
  expect(returned.feed.status).toBe("ready");
  expect(returned.feed.entries.length).toBeGreaterThan(initialCount);
});

test("an initial page finishes loading after switching surfaces", async () => {
  const preview = createPreview("signedIn");
  const all = { kind: "notifications", tab: "all", mentions: { kind: "everyone" } } as const;
  const opening = preview.open(all);
  await preview.open({ kind: "home", tab: "forYou" });
  await opening;
  await preview.open(all);
  expect((await preview.snapshot()).feed.status).toBe("ready");
  expect((await preview.snapshot()).feed.entries.length).toBeGreaterThan(0);
});

test("returning while another tab is still loading more shows a ready feed", async () => {
  const preview = createPreview("signedIn");
  const all = { kind: "notifications", tab: "all", mentions: { kind: "everyone" } } as const;
  const home = { kind: "home", tab: "forYou" } as const;
  await preview.open(all);
  const loading = preview.loadMore();
  await preview.open(home);
  await preview.open(all);
  expect((await preview.snapshot()).feed.status).toBe("ready");
  await loading;
});

function postOf(snapshot: Snapshot, identifier: string) {
  for (const entry of snapshot.feed.entries)
    if (entry.kind === "post" && entry.post.identifier === identifier) return entry.post;
  throw new Error(`missing ${identifier}`);
}

test("preview actions change the post at once and settle after a moment", async () => {
  const preview = createPreview("signedIn");
  const before = postOf(await preview.snapshot(), "just-now");
  const acting = preview.act({ kind: "like", identifier: "just-now" });
  const pending = await preview.snapshot();
  expect(pending.pending).toEqual(["just-now"]);
  expect(postOf(pending, "just-now").isLiked).toBe(true);
  expect(postOf(pending, "just-now").counts.likes).toBe(before.counts.likes + 1);
  await acting;
  const settled = await preview.snapshot();
  expect(settled.pending).toEqual([]);
  expect(postOf(settled, "just-now").isLiked).toBe(true);
  expect(settled.notice).toBeNull();
});

test("every seventh preview action fails, reverts and leaves a notice", async () => {
  const preview = createPreview("signedIn");
  const kinds = ["like", "unlike"] as const;
  for (let count = 0; count < 6; count += 1)
    await preview.act({ kind: kinds[count % 2] ?? "like", identifier: "just-now" });
  const before = postOf(await preview.snapshot(), "just-now");
  await preview.act({ kind: "bookmark", identifier: "just-now" });
  const failed = await preview.snapshot();
  expect(postOf(failed, "just-now")).toEqual(before);
  expect(failed.notice?.text).toBe("Could not bookmark this post");
});

test("a preview reply appears under its parent in the conversation", async () => {
  const preview = createPreview("signedIn");
  const surface = { kind: "post", identifier: "just-now" } as const;
  await preview.open(surface);
  const replies = postOf(await preview.snapshot(), "just-now").counts.replies;
  await preview.act({ kind: "reply", identifier: "just-now", text: "Mine too" });
  const shown = await preview.snapshot();
  const position = shown.feed.entries.findIndex(
    (entry) => entry.kind === "post" && entry.post.identifier === "just-now",
  );
  const reply = shown.feed.entries[position + 1];
  expect(reply?.kind === "post" && reply.post.text).toEqual([{ kind: "text", text: "Mine too" }]);
  expect(postOf(shown, "just-now").counts.replies).toBe(replies + 1);
});

test("a second preview tap before the first settles withdraws it without a notice", async () => {
  const preview = createPreview("signedIn");
  const before = postOf(await preview.snapshot(), "just-now");
  const liking = preview.act({ kind: "like", identifier: "just-now" });
  await preview.act({ kind: "unlike", identifier: "just-now" });
  const withdrawn = await preview.snapshot();
  expect(postOf(withdrawn, "just-now")).toEqual(before);
  expect(withdrawn.pending).toEqual([]);
  await liking;
  const settled = await preview.snapshot();
  expect(postOf(settled, "just-now")).toEqual(before);
  expect(settled.notice).toBeNull();
});

test("a preview reply shows as sending under its parent until the real one arrives", async () => {
  const preview = createPreview("signedIn");
  await preview.open({ kind: "post", identifier: "just-now" });
  const sending = preview.act({ kind: "reply", identifier: "just-now", text: "On my way" });
  const draft = await preview.snapshot();
  expect(draft.outgoing).toEqual([{ target: "reply", entry: "draft-1", delivery: "sending" }]);
  const position = draft.feed.entries.findIndex((entry) => entry.identifier === "draft-1");
  expect(draft.feed.entries[position - 1]?.identifier).toBe("just-now");
  await sending;
  const settled = await preview.snapshot();
  expect(settled.outgoing).toEqual([]);
  expect(settled.feed.entries.some((entry) => entry.identifier === "draft-1")).toBe(false);
});

test("a preview conversation opened after an action shows the post as acted on", async () => {
  const preview = createPreview("signedIn");
  await preview.act({ kind: "like", identifier: "just-now" });
  await preview.open({ kind: "post", identifier: "just-now" });
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(postOf(await preview.snapshot(), "just-now").isLiked).toBe(true);
});

test("a resumed preview shows the cached home, then merges the live page above it", async () => {
  const preview = createPreview("resuming");
  const cached = await preview.snapshot();
  expect(cached.session).toBe("resuming");
  expect(cached.feed.status).toBe("cached");
  await new Promise((resolve) => setTimeout(resolve, resumeDelay + 50));
  const live = await preview.snapshot();
  expect(live.session).toBe("signedIn");
  expect(live.feed.status).toBe("ready");
  expect(live.feed.entries.length).toBeGreaterThan(cached.feed.entries.length);
  expect(live.feed.entries.slice(-cached.feed.entries.length)).toEqual(cached.feed.entries);
});

test("the dry run counts the posts the fixed rules would hide out of those examined", async () => {
  const preview = createPreview("signedIn");
  const snapshot = await preview.snapshot();
  const dryRun = await preview.filterPreview();
  expect(dryRun.examined).toBe(snapshot.feed.entries.length + snapshot.feed.filtered.length);
  expect(dryRun.total).toBe(dryRun.counts.reduce((sum, count) => sum + count.count, 0));
  expect(dryRun.counts.map((count) => count.rule)).toEqual(["ads", "bait", "words"]);
  expect(dryRun.total).toBeGreaterThan(0);
});

test("saving the rules keeps them in the preferences the preview reports", async () => {
  const preview = createPreview("signedIn");
  await preview.setFilters({ enabled: ["bait"], words: ["crypto"], isShownInline: false });
  const snapshot = await preview.snapshot();
  expect(snapshot.preferences.filters).toEqual({
    enabled: ["bait"],
    words: ["crypto"],
    isShownInline: false,
  });
});
