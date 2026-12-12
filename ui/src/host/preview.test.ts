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
