import { expect, test } from "bun:test";
import { createPreview } from "./preview";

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

test("a page finishes loading for its own surface after switching tabs", async () => {
  const preview = createPreview("signedIn");
  const all = { kind: "notifications", tab: "all" } as const;
  const mentions = { kind: "notifications", tab: "mentions" } as const;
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
  const all = { kind: "notifications", tab: "all" } as const;
  const opening = preview.open(all);
  await preview.open({ kind: "home", tab: "forYou" });
  await opening;
  await preview.open(all);
  expect((await preview.snapshot()).feed.status).toBe("ready");
  expect((await preview.snapshot()).feed.entries.length).toBeGreaterThan(0);
});

test("returning while another tab is still loading more shows a ready feed", async () => {
  const preview = createPreview("signedIn");
  const all = { kind: "notifications", tab: "all" } as const;
  const home = { kind: "home", tab: "forYou" } as const;
  await preview.open(all);
  const loading = preview.loadMore();
  await preview.open(home);
  await preview.open(all);
  expect((await preview.snapshot()).feed.status).toBe("ready");
  await loading;
});
