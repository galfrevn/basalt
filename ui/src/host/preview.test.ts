import { expect, test } from "bun:test";
import { createPreview } from "./preview";
import { sampleEntries, sampleMoreReplies } from "../preview/snapshot";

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
