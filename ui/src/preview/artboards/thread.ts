import type { Line, Post, PostEntry } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { address, author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T09:58:00Z";

const mara = author("mara", "Mara Ellison", "maraellison", true);
const theo = author("theo", "Theo Marsh", "theomarsh");
const noor = author("noor", "Noor Haddad", "noorhaddad");

function line(ordinal: number, fields: Partial<Line> & Pick<Line, "parent" | "replies">): Line {
  return {
    hasLineAbove: false,
    hasLineBelow: false,
    isFocal: false,
    rails: [],
    isCollapsed: false,
    hasMore: false,
    ordinal,
    ...fields,
  };
}

const coldStart: Post = {
  ...post(
    "coldstart",
    mara,
    "2026-12-12T09:41:00Z",
    [
      words(
        "Wrote up how we cut cold start from 2.4s to 380ms. Most of it was not doing work we did not need yet. ",
      ),
      address("mara.dev/notes/cold-start", "https://mara.dev/notes/cold-start"),
    ],
    { ...tally(64, 210, 2814, 141000), quotes: 18, bookmarks: 903 },
  ),
  isLiked: true,
};

const question: Post = post(
  "question",
  theo,
  "2026-12-12T09:27:00Z",
  [words("Which part moved the number most? Lazy routes or the cache?")],
  tally(2, 0, 48, 3200),
);

const answer: Post = post(
  "answer",
  mara,
  "2026-12-12T09:34:00Z",
  [
    words(
      "The cache. Opening from the last snapshot made the first paint instant, everything else was a rounding error.",
    ),
  ],
  tally(1, 4, 96, 2900),
);

const saving: Post = {
  ...post(
    "saving",
    noor,
    "2026-12-12T09:46:00Z",
    [words("Saving this for the next performance review at work.")],
    tally(0, 0, 7, 640),
  ),
  isBookmarked: true,
};

const entries: readonly PostEntry[] = [
  { ...entry(coldStart), line: line(1, { parent: null, replies: 12, isFocal: true }) },
  { ...entry(question), line: line(2, { parent: "coldstart", replies: 0, hasLineBelow: true }) },
  { ...entry(answer), line: line(3, { parent: "question", replies: 0, rails: [false] }) },
  {
    ...entry(saving),
    line: line(4, { parent: "coldstart", replies: 4, hasMore: true, isCollapsed: true }),
  },
];

export const thread: Artboard = {
  now,
  destination: "home",
  pushed: true,
  selected: "answer",
  snapshot: {
    ...snapshot,
    surface: { kind: "post", identifier: "coldstart" },
    feed: {
      status: "ready",
      entries: entries.map((written) => ({ kind: "post", ...written })),
      filtered: baitEntries(),
    },
    thread: [coldStart, question, answer, saving],
    unreadNotifications: 3,
  },
};
