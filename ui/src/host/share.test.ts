import { describe, expect, test } from "bun:test";
import type { Snapshot } from "@basalt/sdk";

import { snapshot } from "./double";
import { share } from "./share";

function copy(value: Snapshot): Snapshot {
  return structuredClone(value);
}

describe("share", () => {
  test("an equal snapshot keeps the previous one", () => {
    expect(share(snapshot, copy(snapshot))).toBe(snapshot);
  });

  test("a status change keeps every entry object", () => {
    const next = copy(snapshot);
    next.feed.status = "loadingMore";
    const shared = share(snapshot, next);
    expect(shared).not.toBe(snapshot);
    expect(shared.feed.status).toBe("loadingMore");
    expect(shared.feed.entries).toBe(snapshot.feed.entries);
  });

  test("prepended entries keep the identity of the entries already known", () => {
    const next = copy(snapshot);
    const [first] = next.feed.entries;
    if (!first) throw new Error("the double has entries");
    next.feed.entries.unshift({ ...first, identifier: "newest" });
    const shared = share(snapshot, next);
    expect(shared.feed.entries[1]).toBe(snapshot.feed.entries[0]);
    expect(shared.feed.entries[2]).toBe(snapshot.feed.entries[1]);
  });

  test("an entry whose counts changed is replaced and its neighbors are kept", () => {
    const next = copy(snapshot);
    const [first] = next.feed.entries;
    if (!first) throw new Error("the double has entries");
    first.post.counts.likes = 12;
    const shared = share(snapshot, next);
    expect(shared.feed.entries[0]).not.toBe(snapshot.feed.entries[0]);
    expect(shared.feed.entries[0]?.post.author).toBe(snapshot.feed.entries[0]?.post.author);
    expect(shared.feed.entries[0]?.post.counts.likes).toBe(12);
    expect(shared.feed.entries[1]).toBe(snapshot.feed.entries[1]);
  });
});
