import type { Entry, Line, PostEntry } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { address, author, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";

const theo = author("theo", "Theo Marsh", "theomarsh");
const mara = author("mara", "Mara Ellison", "maraellison", true);
const noor = author("noor", "Noor Haddad", "noorhaddad");
const priya = author("priya", "Priya Nair", "priyanair");

const focalLine: Line = {
  hasLineAbove: false,
  hasLineBelow: true,
  isFocal: true,
  rails: [],
  parent: null,
  ordinal: 1,
  replies: 1,
  isCollapsed: false,
  hasMore: false,
};

const replyLine: Line = {
  hasLineAbove: true,
  hasLineBelow: false,
  isFocal: false,
  rails: [],
  parent: "mara",
  ordinal: 2,
  replies: 0,
  isCollapsed: false,
  hasMore: false,
};

const maraPost = post(
  "mara",
  mara,
  "2026-12-12T09:41:00Z",
  [
    words(
      "Wrote up how we cut cold start from 2.4s to 380ms. Most of it was not doing work we did not need yet. ",
    ),
    address("mara.dev/notes/cold-start", "https://mara.dev/notes/cold-start"),
  ],
  tally(64, 210, 2814, 141000),
);

const feedMara = post(
  "mara",
  mara,
  "2026-12-12T17:52:00Z",
  [words("Wrote up how we cut cold start from 2.4s to 380ms.")],
  tally(64, 210, 2800, 141000),
);

const theoReply: PostEntry = {
  ...entry(
    post(
      "theoreply",
      theo,
      "2026-12-12T17:59:00Z",
      [words("Which part moved the number most? Lazy routes or the cache?")],
      tally(0, 0, 0, null),
    ),
  ),
  line: replyLine,
};

const feedEntries: readonly Entry[] = [
  {
    kind: "post",
    ...entry(
      post(
        "theo",
        theo,
        "2026-12-12T18:26:00Z",
        [words("Rain all week, so I finally printed the trail map and pinned it above the desk.")],
        tally(12, 31, 402, 9100),
      ),
    ),
  },
  { kind: "post", ...entry({ ...feedMara, isLiked: true }) },
  {
    kind: "post",
    ...entry(
      post(
        "noor",
        noor,
        "2026-12-12T16:30:00Z",
        [
          words(
            "The best design review question I know: what would you remove if this had to ship tomorrow?",
          ),
        ],
        tally(88, 540, 6100, 320000),
      ),
    ),
  },
  {
    kind: "post",
    ...entry(
      post(
        "priya",
        priya,
        "2026-12-12T15:30:00Z",
        [words("Spinners are a promise you cannot keep.")],
        tally(19, 142, 1700, 64000),
      ),
    ),
  },
];

const paneEntries: readonly Entry[] = [
  { kind: "post", ...entry(maraPost), line: focalLine },
  { kind: "post", ...theoReply },
];

export const split: Artboard = {
  now,
  destination: "home",
  selected: "mara",
  reading: "mara",
  snapshot: {
    ...snapshot,
    surface: { kind: "home", tab: "forYou" },
    feed: { status: "ready", entries: [...feedEntries], filtered: [] },
    kept: [
      {
        surface: { kind: "post", identifier: "mara" },
        feed: { status: "ready", entries: [...paneEntries], filtered: [] },
        title: null,
        updatedAt: 0,
      },
    ],
    preferences: {
      ...snapshot.preferences,
      layout: { ...snapshot.preferences.layout, arrangement: "split" },
    },
  },
};
