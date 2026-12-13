import type { Media, Post } from "@basalt/sdk";

import { photoImage, type Artboard } from "../artboard";
import { address, author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";

const kenji = author("kenji", "Kenji Mori", "kenjimori");
const priya = author("priya", "Priya Nair", "priyanair");
const ada = author("ada", "Ada Brandt", "adabrandt");

function video(tone: string, durationSeconds: number): Media {
  return {
    kind: "video",
    source: photoImage(tone, 16, 9),
    variants: [],
    poster: photoImage(tone, 1600, 900),
    width: 1600,
    height: 900,
    durationSeconds,
    isLooping: false,
  };
}

const syncBugs: Post = {
  ...post(
    "synctest",
    kenji,
    "2026-12-09T09:12:00Z",
    [
      words(
        "A list of every sync bug I have shipped, and the one test that would have caught each. Thread below.",
      ),
    ],
    tally(41, 388, 3900, 201000),
  ),
  isBookmarked: true,
  media: [
    {
      kind: "photo",
      source: photoImage("#2A2233", 1600, 900),
      original: photoImage("#2A2233", 1600, 900),
      width: 1600,
      height: 900,
      description: "A row of failing sync tests on a screen",
    },
  ],
};

const spinners: Post = {
  ...post(
    "spinners",
    priya,
    "2026-12-04T15:40:00Z",
    [
      words(
        "Spinners are a promise you cannot keep. Show the last thing you knew and say how old it is.",
      ),
    ],
    tally(19, 142, 1700, 64000),
  ),
  isBookmarked: true,
};

const talk: Post = {
  ...post(
    "thetalk",
    ada,
    "2026-11-28T11:05:00Z",
    [
      words(
        "The talk is up. Forty minutes on why your app should open in the time it takes to blink. ",
      ),
      address("youtube.com/watch", "youtube.com/watch"),
    ],
    tally(22, 96, 1100, 58000),
  ),
  isBookmarked: true,
  media: [video("#1E2D27", 42)],
};

export const bookmarks: Artboard = {
  now,
  destination: "bookmarks",
  selected: "synctest",
  snapshot: {
    ...snapshot,
    surface: { kind: "bookmarks" },
    feed: {
      status: "ready",
      entries: [
        { kind: "post", ...entry(syncBugs) },
        { kind: "post", ...entry(spinners) },
        { kind: "post", ...entry(talk) },
      ],
      filtered: baitEntries(),
    },
    savedPosts: 214,
    unreadNotifications: 3,
  },
};
