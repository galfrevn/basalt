import { expect, test } from "bun:test";
import { plugins } from "@basalt/plugins";
import { createHost } from "./host";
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
