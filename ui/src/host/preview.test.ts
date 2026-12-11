import { expect, test } from "bun:test";
import { createPreview } from "./preview";

test("preview starts with sample entries and appends distinct entries", async () => {
  const preview = createPreview("signedIn");
  const first = await preview.snapshot();
  expect(first.feed.entries).toHaveLength(20);
  expect(first.feed.filtered).toHaveLength(3);
  await preview.loadMore();
  const next = await preview.snapshot();
  expect(next.feed.entries.length).toBeGreaterThan(20);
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
