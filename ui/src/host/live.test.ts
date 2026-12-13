import { describe, expect, test } from "bun:test";
import type { EntryIdentifier, Layout, Route, Snapshot, Surface } from "@basalt/sdk";

import { snapshot as base } from "./double";
import { createLive, paneDelay } from "./live";

const home: Surface = { kind: "home", tab: "forYou" };
const notifications: Surface = {
  kind: "notifications",
  tab: "all",
  mentions: { kind: "everyone" },
};

function setup(layout: Partial<Layout>) {
  let now = 0;
  const timers: { at: number; run: () => void }[] = [];
  const opened: Surface[] = [];
  const kept: (readonly Surface[])[] = [];
  const selections = new Map<string, EntryIdentifier | null>();
  let route: Route = { destination: "home", surface: home, stack: [] };
  let snapshot: Snapshot = {
    ...base,
    preferences: { ...base.preferences, layout: { ...base.preferences.layout, ...layout } },
  };
  const live = createLive({
    route: () => route,
    snapshot: () => snapshot,
    selection: (surface) => selections.get(JSON.stringify(surface)) ?? null,
    open: (surface) => void opened.push(surface),
    keep: (surfaces) => void kept.push(surfaces),
    schedule: (run, delay) => {
      const timer = { at: now + delay, run };
      timers.push(timer);
      return () => void timers.splice(timers.indexOf(timer), 1);
    },
  });
  live.navigate();
  return {
    live,
    opened,
    kept,
    select(surface: Surface, entry: EntryIdentifier | null) {
      selections.set(JSON.stringify(surface), entry);
      live.follow();
    },
    advance(duration: number) {
      now += duration;
      for (const timer of timers.filter((candidate) => candidate.at <= now)) {
        timers.splice(timers.indexOf(timer), 1);
        timer.run();
      }
    },
    go(next: Route) {
      route = next;
      live.navigate();
    },
    emit(next: Snapshot) {
      snapshot = next;
      live.refresh();
    },
    get snapshot() {
      return snapshot;
    },
  };
}

describe("the reading pane", () => {
  test("rapid selection changes open only the last selected post once the selection rests", () => {
    const view = setup({ arrangement: "split" });
    expect(view.opened).toEqual([home]);
    view.select(home, "first");
    view.advance(paneDelay / 5);
    view.select(home, "second");
    view.advance(paneDelay / 5);
    view.select(home, "first");
    view.advance(paneDelay - 1);
    expect(view.opened).toEqual([home]);
    expect(view.live.pane.value).toBeNull();
    view.advance(1);
    expect(view.opened).toEqual([home, { kind: "post", identifier: "first" }]);
    expect(view.live.pane.value).toBe("first");
    expect(view.kept.at(-1)).toEqual([home, { kind: "post", identifier: "first" }]);
  });

  test("focusing the pane and coming back keeps the same post without opening it again", () => {
    const view = setup({ arrangement: "split" });
    view.select(home, "second");
    view.advance(paneDelay);
    const post: Surface = { kind: "post", identifier: "second" };
    view.go({ destination: "home", surface: home, stack: [post] });
    view.go({ destination: "home", surface: home, stack: [] });
    expect(view.opened).toEqual([home, post]);
    expect(view.live.pane.value).toBe("second");
    expect(view.kept.at(-1)).toEqual([home, post]);
  });

  test("loading more beside the pane keeps the feed live until the selection moves on", () => {
    const view = setup({ arrangement: "split" });
    view.select(home, "first");
    view.advance(paneDelay);
    view.live.hold();
    expect(view.opened.at(-1)).toEqual(home);
    view.emit({
      ...view.snapshot,
      surface: { kind: "post", identifier: "first" },
      kept: [{ surface: home, feed: view.snapshot.feed, title: null, updatedAt: 1 }],
    });
    view.emit({
      ...view.snapshot,
      surface: home,
      feed: { ...view.snapshot.feed, status: "loadingMore" },
    });
    expect(view.opened.at(-1)).toEqual(home);
    view.select(home, "second");
    view.advance(paneDelay);
    expect(view.opened.at(-1)).toEqual(home);
    view.emit({ ...view.snapshot, feed: { ...view.snapshot.feed, status: "ready" } });
    view.select(home, "first");
    view.advance(paneDelay);
    expect(view.opened.at(-1)).toEqual({ kind: "post", identifier: "first" });
  });

  test("selection changes do nothing outside the reading pane layout", () => {
    const view = setup({ arrangement: "single" });
    view.select(home, "first");
    view.advance(paneDelay * 2);
    expect(view.opened).toEqual([home]);
    expect(view.kept).toEqual([[]]);
  });
});

describe("columns", () => {
  test("every column stays on screen and only the focused column is opened", () => {
    const view = setup({ arrangement: "columns", columns: [home, notifications] });
    expect(view.kept.at(-1)).toEqual([home, notifications]);
    view.go({ destination: "notifications", surface: notifications, stack: [] });
    expect(view.opened).toEqual([home, notifications]);
    expect(view.kept).toHaveLength(1);
  });

  test("a screen that is not a column leaves the columns and keeps nothing", () => {
    const view = setup({ arrangement: "columns", columns: [home, notifications] });
    view.go({ destination: "lists", surface: { kind: "lists" }, stack: [] });
    expect(view.kept.at(-1)).toEqual([]);
  });
});
