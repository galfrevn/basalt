import type { Entry, Line, Post } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { address, author, baitEntries, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";

const mara = author("mara", "Mara Ellison", "maraellison", true);
const theo = author("theo", "Theo Marsh", "theomarsh");
const noor = author("noor", "Noor Haddad", "noorhaddad");

const focal: Post = {
  ...post(
    "coldstart",
    mara,
    "2026-12-12T17:52:00Z",
    [
      words(
        "Wrote up how we cut cold start from 2.4s to 380ms. Most of it was not doing work we did not need yet. ",
      ),
      address("mara.dev/notes/cold-start", "https://mara.dev/notes/cold-start"),
    ],
    { replies: 64, reposts: 210, quotes: 18, likes: 2814, bookmarks: 903, views: 141000 },
  ),
  isLiked: true,
};

const theoReply = post(
  "reply-theo",
  theo,
  "2026-12-12T17:59:00Z",
  [words("Which part moved the number most? Lazy routes or the cache?")],
  tally(2, 0, 48, 3200),
);

const maraReply = post(
  "reply-mara",
  mara,
  "2026-12-12T18:06:00Z",
  [
    words(
      "The cache. Opening from the last snapshot made the first paint instant, everything else was a rounding error.",
    ),
  ],
  tally(1, 4, 96, 2900),
);

const noorReply: Post = {
  ...post(
    "reply-noor",
    noor,
    "2026-12-12T18:18:00Z",
    [words("Saving this for the next performance review at work.")],
    tally(0, 0, 7, 640),
  ),
  isBookmarked: true,
};

function line(
  identifier: string,
  ordinal: number,
  options: { isFocal?: boolean; depth?: number; hasLineAbove?: boolean } = {},
): Line {
  const depth = options.depth ?? 0;
  return {
    hasLineAbove: options.hasLineAbove ?? false,
    hasLineBelow: false,
    isFocal: options.isFocal ?? false,
    rails: Array.from({ length: depth }, () => false),
    parent: options.isFocal ? null : "coldstart",
    ordinal,
    replies: options.isFocal ? 3 : 0,
    isCollapsed: false,
    hasMore: false,
  };
}

const entries: readonly Entry[] = [
  {
    kind: "post",
    identifier: "coldstart",
    post: focal,
    repostedBy: null,
    isPromoted: false,
    isPinned: false,
    line: line("coldstart", 1, { isFocal: true }),
  },
  {
    kind: "post",
    identifier: "reply-theo",
    post: theoReply,
    repostedBy: null,
    isPromoted: false,
    isPinned: false,
    line: line("reply-theo", 2),
  },
  {
    kind: "post",
    identifier: "reply-mara",
    post: maraReply,
    repostedBy: null,
    isPromoted: false,
    isPinned: false,
    line: line("reply-mara", 3, { depth: 1, hasLineAbove: true }),
  },
  {
    kind: "post",
    identifier: "reply-noor",
    post: noorReply,
    repostedBy: null,
    isPromoted: false,
    isPinned: false,
    line: line("reply-noor", 4),
  },
];

export const composer: Artboard = {
  now,
  destination: "home",
  selected: "reply-mara",
  overlay: {
    kind: "composer",
    post: "coldstart",
    text: "Great write-up. Did the snapshot ever show stale counts long enough for people to notice?",
  },
  snapshot: {
    ...snapshot,
    surface: { kind: "post", identifier: "coldstart" },
    feed: { status: "ready", entries: [...entries], filtered: baitEntries() },
    thread: [focal, theoReply, maraReply, noorReply],
  },
};
