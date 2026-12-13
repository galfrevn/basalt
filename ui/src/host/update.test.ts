import { describe, expect, test } from "bun:test";
import type { Entry, Feed, FeedChange, Published, Update } from "@basalt/sdk";
import { sampleSnapshot } from "../preview/snapshot";
import { applyUpdate } from "./update";

function published(): Published {
  return { revision: 4, snapshot: sampleSnapshot(0) };
}

function identifiers(entries: readonly Entry[]): string[] {
  return entries.map((entry) => entry.identifier);
}

describe("applyUpdate", () => {
  test("an appended page reuses every entry the reader already has", () => {
    const current = published();
    const entries = current.snapshot.feed.entries;
    const appended = { ...entries[0]!, identifier: "appended" };
    const update: Update = {
      base: 4,
      revision: 5,
      changes: [
        {
          field: "feed",
          value: {
            status: "ready",
            order: [...identifiers(entries), "appended"],
            entries: [appended],
            filtered: null,
          },
        },
      ],
    };
    const applied = applyUpdate(current, update);
    if (typeof applied === "string") throw new Error(`update not applied: ${applied}`);
    expect(applied.revision).toBe(5);
    expect(identifiers(applied.snapshot.feed.entries)).toEqual([
      ...identifiers(entries),
      "appended",
    ]);
    entries.forEach((entry, position) =>
      expect(applied.snapshot.feed.entries[position]).toBe(entry),
    );
    expect(applied.snapshot.preferences).toBe(current.snapshot.preferences);
    expect(applied.snapshot.feed.filtered).toBe(current.snapshot.feed.filtered);
  });

  test("a changed entry replaces the one with its identifier", () => {
    const current = published();
    const [first, second] = current.snapshot.feed.entries;
    if (!first || !second) throw new Error("missing entries");
    const changed = { ...second };
    const applied = applyUpdate(current, {
      base: 4,
      revision: 5,
      changes: [
        {
          field: "feed",
          value: { status: "ready", order: null, entries: [changed], filtered: [] },
        },
      ],
    });
    if (typeof applied === "string") throw new Error(`update not applied: ${applied}`);
    expect(applied.snapshot.feed.entries[0]).toBe(first);
    expect(applied.snapshot.feed.entries[1]).toBe(changed);
    expect(applied.snapshot.feed.entries).toHaveLength(current.snapshot.feed.entries.length);
    expect(applied.snapshot.feed.filtered).toEqual([]);
  });

  test("a status change keeps the same list of entries", () => {
    const current = published();
    const applied = applyUpdate(current, {
      base: 4,
      revision: 5,
      changes: [
        {
          field: "feed",
          value: { status: "loadingMore", order: null, entries: [], filtered: null },
        },
      ],
    });
    if (typeof applied === "string") throw new Error(`update not applied: ${applied}`);
    expect(applied.snapshot.feed.status).toBe("loadingMore");
    expect(applied.snapshot.feed.entries).toBe(current.snapshot.feed.entries);
  });

  test("an update for another revision is stale or leaves a gap", () => {
    const current = published();
    const session: Update["changes"] = [{ field: "session", value: "signedOut" }];
    expect(applyUpdate(current, { base: 3, revision: 4, changes: session })).toBe("stale");
    expect(applyUpdate(current, { base: 5, revision: 6, changes: session })).toBe("gap");
    const applied = applyUpdate(current, { base: 4, revision: 5, changes: session });
    if (typeof applied === "string") throw new Error(`update not applied: ${applied}`);
    expect(applied.snapshot.session).toBe("signedOut");
    expect(applied.snapshot.feed).toBe(current.snapshot.feed);
  });

  test("the missed counter and the digest arrive as their own changes", () => {
    const current = published();
    const digest = { missed: 24, sections: [] };
    const applied = applyUpdate(current, {
      base: 4,
      revision: 5,
      changes: [
        { field: "missed", value: 24 },
        { field: "digest", value: digest },
      ],
    });
    if (typeof applied === "string") throw new Error(`update not applied: ${applied}`);
    expect(applied.snapshot.missed).toBe(24);
    expect(applied.snapshot.digest).toBe(digest);
    expect(applied.snapshot.feed).toBe(current.snapshot.feed);
  });

  test("switching to a kept feed rebuilds both feeds from the ones the reader holds", () => {
    const current = published();
    const home = current.snapshot.feed;
    const [first] = home.entries;
    if (!first) throw new Error("missing entries");
    const bookmarks: Feed = {
      status: "ready",
      entries: [{ ...first, identifier: "bookmarked" }],
      filtered: [],
    };
    const holding: Published = {
      revision: 4,
      snapshot: {
        ...current.snapshot,
        kept: [{ surface: { kind: "bookmarks" }, feed: bookmarks, title: null, updatedAt: 1 }],
      },
    };
    const unchanged: FeedChange = { status: "ready", order: null, entries: [], filtered: null };
    const applied = applyUpdate(holding, {
      base: 4,
      revision: 5,
      changes: [
        { field: "surface", value: { kind: "bookmarks" } },
        { field: "feed", value: unchanged },
        {
          field: "kept",
          value: [
            { surface: current.snapshot.surface, feed: unchanged, title: null, updatedAt: 2 },
          ],
        },
      ],
    });
    if (typeof applied === "string") throw new Error(`update not applied: ${applied}`);
    expect(applied.snapshot.feed.entries).toBe(bookmarks.entries);
    expect(applied.snapshot.kept).toHaveLength(1);
    expect(applied.snapshot.kept[0]?.feed.entries).toBe(home.entries);
    expect(applied.snapshot.kept[0]?.feed.filtered).toBe(home.filtered);
    expect(applied.snapshot.kept[0]?.updatedAt).toBe(2);
  });

  test("an order that names an unknown entry asks for the whole snapshot", () => {
    const update: Update = {
      base: 4,
      revision: 5,
      changes: [
        {
          field: "feed",
          value: { status: "ready", order: ["missing"], entries: [], filtered: null },
        },
      ],
    };
    expect(applyUpdate(published(), update)).toBe("gap");
  });
});
