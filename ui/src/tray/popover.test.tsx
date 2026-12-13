import type { Snapshot, Tray } from "@basalt/sdk";
import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { sampleSnapshot } from "@/preview/snapshot";
import { Popover } from "./popover";
import type { Source } from "./source";

const source: Source = {
  snapshot: () => Promise.resolve(sampleSnapshot()),
  listen: () => Promise.resolve(() => {}),
  show: () => Promise.resolve(),
  pause: () => Promise.resolve(),
  resume: () => Promise.resolve(),
  quit: () => Promise.resolve(),
  dismiss: () => Promise.resolve(),
};

function shown(tray: Partial<Tray>, unread = 0): Snapshot {
  const snapshot = sampleSnapshot();
  return {
    ...snapshot,
    unreadNotifications: unread,
    tray: { ...snapshot.tray, ...tray },
  };
}

test("the popover lists the waiting notifications with the count nobody has read", () => {
  const snapshot = shown({}, 7);
  const markup = renderToStaticMarkup(<Popover snapshot={snapshot} source={source} />);
  expect(markup).toContain("Notifications");
  expect(markup).toContain("7 new");
  expect(snapshot.tray.notifications.length).toBeGreaterThan(0);
});

test("the notifications section is absent when nothing is waiting", () => {
  const markup = renderToStaticMarkup(
    <Popover snapshot={shown({ notifications: [] })} source={source} />,
  );
  expect(markup).not.toContain("Notifications");
  expect(markup).toContain("Open Basalt");
});

test("the posts waiting at home are counted beside it", () => {
  const markup = renderToStaticMarkup(
    <Popover snapshot={shown({ newPosts: 12 })} source={source} />,
  );
  expect(markup).toContain("12 new posts");
});

test("a single waiting post is counted in the singular", () => {
  const markup = renderToStaticMarkup(
    <Popover snapshot={shown({ newPosts: 1 })} source={source} />,
  );
  expect(markup).toContain("1 new post<");
});

test("what the reader missed is offered only when there is something to catch up on", () => {
  const withDigest = renderToStaticMarkup(
    <Popover snapshot={shown({ missed: 86 })} source={source} />,
  );
  expect(withDigest).toContain("What I missed");
  expect(withDigest).toContain("86");
  const without = renderToStaticMarkup(
    <Popover snapshot={shown({ missed: null })} source={source} />,
  );
  expect(without).not.toContain("What I missed");
});

test("the pause row offers to resume while the updates are paused", () => {
  const running = renderToStaticMarkup(
    <Popover snapshot={shown({ pausedUntil: null })} source={source} />,
  );
  expect(running).toContain("Pause for an hour");
  const paused = renderToStaticMarkup(
    <Popover snapshot={shown({ pausedUntil: 1 })} source={source} />,
  );
  expect(paused).toContain("Resume updates");
  expect(paused).not.toContain("Pause for an hour");
});

test("the rows name the shortcuts that reach them without the popover", () => {
  const markup = renderToStaticMarkup(<Popover snapshot={shown({})} source={source} />);
  expect(markup).toContain("⌥Space");
  expect(markup).toContain("⌘Q");
});
