import { expect, test } from "bun:test";
import type { Author, Entry, Surface } from "@basalt/sdk";

import { createNotices } from "./notice";

const home: Surface = { kind: "home", tab: "forYou" };
const following: Surface = { kind: "home", tab: "following" };

function author(identifier: string): Author {
  return { identifier, name: identifier, handle: identifier, avatar: null, isVerified: false };
}

function post(identifier: string, authorIdentifier = identifier): Entry {
  return {
    kind: "post",
    identifier,
    isPromoted: false,
    isPinned: false,
    repostedBy: null,
    line: null,
    post: {
      identifier,
      author: author(authorIdentifier),
      createdAt: "2026-01-01T00:00:00Z",
      text: [],
      media: [],
      preview: null,
      poll: null,
      counts: { replies: 0, reposts: 0, quotes: 0, likes: 0, bookmarks: 0, views: null },
      quote: null,
      isQuoteUnavailable: false,
      permalink: "https://example.com",
      language: null,
      isSensitive: false,
      isLiked: false,
      isReposted: false,
      isBookmarked: false,
    },
  };
}

function reading(entries: () => readonly Entry[], surface: () => Surface) {
  return createNotices(() => ({ surface: surface(), entries: entries() }));
}

test("a reader away from the top counts the posts that arrived above them", () => {
  let entries = ["a", "b", "c"].map((identifier) => post(identifier));
  const notices = reading(
    () => entries,
    () => home,
  );
  notices.report({ surface: home, firstVisible: "a", isAtTop: true });
  expect(notices.current.count).toBe(0);
  notices.report({ surface: home, firstVisible: "c", isAtTop: false });
  expect(notices.current.count).toBe(0);
  entries = [post("x"), post("y"), ...entries];
  notices.report({ surface: home, firstVisible: "c", isAtTop: false });
  expect(notices.current.count).toBe(2);
  expect(notices.current.authors.map((entry) => entry.identifier)).toEqual(["x", "y"]);
});

test("a reader at the top sees new posts without a notice", () => {
  let entries = ["a", "b"].map((identifier) => post(identifier));
  const notices = reading(
    () => entries,
    () => home,
  );
  notices.report({ surface: home, firstVisible: "a", isAtTop: true });
  entries = [post("x"), ...entries];
  notices.report({ surface: home, firstVisible: "x", isAtTop: true });
  expect(notices.current.count).toBe(0);
});

test("posts that arrive above a reader at the top count until the feed shows the top again", () => {
  let entries = ["a", "b"].map((identifier) => post(identifier));
  const notices = reading(
    () => entries,
    () => home,
  );
  notices.report({ surface: home, firstVisible: "a", isAtTop: true });
  entries = [post("x"), post("y"), ...entries];
  notices.sync();
  expect(notices.current.count).toBe(2);
  notices.report({ surface: home, firstVisible: "a", isAtTop: false });
  expect(notices.current.count).toBe(2);
  notices.report({ surface: home, firstVisible: "x", isAtTop: true });
  expect(notices.current.count).toBe(0);
});

test("scrolling further down keeps the count of the posts above", () => {
  let entries = ["a", "b", "c", "d"].map((identifier) => post(identifier));
  const notices = reading(
    () => entries,
    () => home,
  );
  notices.report({ surface: home, firstVisible: "a", isAtTop: true });
  notices.report({ surface: home, firstVisible: "c", isAtTop: false });
  entries = [post("x"), ...entries];
  notices.report({ surface: home, firstVisible: "c", isAtTop: false });
  expect(notices.current.count).toBe(1);
  notices.report({ surface: home, firstVisible: "d", isAtTop: false });
  expect(notices.current.count).toBe(1);
});

test("only the first three distinct authors are kept for the avatars", () => {
  let entries = [post("a")];
  const notices = reading(
    () => entries,
    () => home,
  );
  notices.report({ surface: home, firstVisible: "a", isAtTop: true });
  notices.report({ surface: home, firstVisible: "a", isAtTop: false });
  entries = [post("x", "one"), post("y", "two"), post("z", "three"), post("w", "four"), ...entries];
  notices.report({ surface: home, firstVisible: "a", isAtTop: false });
  expect(notices.current.count).toBe(4);
  expect(notices.current.authors.map((entry) => entry.identifier)).toEqual(["one", "two", "three"]);
});

test("clearing hides the notice and a later post counts again", () => {
  let entries = ["a", "b"].map((identifier) => post(identifier));
  const notices = reading(
    () => entries,
    () => home,
  );
  notices.report({ surface: home, firstVisible: "a", isAtTop: true });
  notices.report({ surface: home, firstVisible: "b", isAtTop: false });
  entries = [post("x"), ...entries];
  notices.report({ surface: home, firstVisible: "b", isAtTop: false });
  expect(notices.current.count).toBe(1);
  notices.clear();
  expect(notices.current.count).toBe(0);
  entries = [post("y"), ...entries];
  notices.report({ surface: home, firstVisible: "b", isAtTop: false });
  expect(notices.current.count).toBe(1);
  expect(notices.current.authors.map((entry) => entry.identifier)).toEqual(["y"]);
});

test("a report for a surface that is not shown is ignored", () => {
  const entries = [post("a")];
  const notices = reading(
    () => entries,
    () => home,
  );
  notices.report({ surface: following, firstVisible: "a", isAtTop: false });
  expect(notices.current.count).toBe(0);
});

test("returning to a surface keeps the posts that arrived while it was away", () => {
  let entries = ["a", "b"].map((identifier) => post(identifier));
  let surface: Surface = home;
  const notices = reading(
    () => entries,
    () => surface,
  );
  notices.report({ surface: home, firstVisible: "a", isAtTop: true });
  notices.report({ surface: home, firstVisible: "b", isAtTop: false });
  entries = [post("x"), ...entries];
  notices.report({ surface: home, firstVisible: "b", isAtTop: false });
  expect(notices.current.count).toBe(1);
  surface = following;
  notices.sync();
  expect(notices.current.count).toBe(0);
  surface = home;
  notices.sync();
  expect(notices.current.count).toBe(1);
});

test("another surface starts with no notice", () => {
  let entries = ["a", "b"].map((identifier) => post(identifier));
  let surface: Surface = home;
  const notices = reading(
    () => entries,
    () => surface,
  );
  notices.report({ surface: home, firstVisible: "a", isAtTop: true });
  notices.report({ surface: home, firstVisible: "b", isAtTop: false });
  entries = [post("x"), ...entries];
  notices.report({ surface: home, firstVisible: "b", isAtTop: false });
  expect(notices.current.count).toBe(1);
  surface = following;
  notices.sync();
  expect(notices.current.count).toBe(0);
});

test("filtering the old head preserves other unseen posts", () => {
  let entries = [post("a"), post("b")];
  const notices = reading(
    () => entries,
    () => home,
  );
  notices.report({ surface: home, firstVisible: "b", isAtTop: false });
  entries = [post("x"), post("y"), ...entries];
  notices.sync();
  expect(notices.current.count).toBe(2);
  entries = entries.filter((entry) => entry.identifier !== "a");
  notices.sync();
  expect(notices.current.count).toBe(2);
  entries = entries.filter((entry) => entry.identifier !== "x");
  notices.sync();
  expect(notices.current.count).toBe(1);
  expect(notices.current.authors.map((entry) => entry.identifier)).toEqual(["y"]);
});

test("non-home surfaces do not accumulate notices", () => {
  let entries = [post("a")];
  const surface: Surface = { kind: "bookmarks" };
  const notices = reading(
    () => entries,
    () => surface,
  );
  notices.report({ surface, firstVisible: "a", isAtTop: false });
  entries = [post("x"), ...entries];
  notices.sync();
  expect(notices.current.count).toBe(0);
});

test("unseen posts remain until the feed reports reaching the top", () => {
  let entries = [post("a"), post("b")];
  const notices = reading(
    () => entries,
    () => home,
  );
  notices.report({ surface: home, firstVisible: "b", isAtTop: false });
  entries = [post("x"), post("y"), ...entries];
  notices.sync();
  notices.report({ surface: home, firstVisible: "x", isAtTop: false });
  expect(notices.current.count).toBe(2);
  notices.report({ surface: home, firstVisible: "x", isAtTop: true });
  expect(notices.current.count).toBe(0);
});
