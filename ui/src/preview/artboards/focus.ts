import type { Entry } from "@basalt/sdk";

import { photoImage, type Artboard } from "../artboard";
import { author, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";

const kenji = author("kenji", "Kenji Mori", "kenjimori");
const priya = author("priya", "Priya Nair", "priyanair");
const noor = author("noor", "Noor Haddad", "noorhaddad");

const entries: readonly Entry[] = [
  {
    kind: "post",
    ...entry({
      ...post(
        "kenji",
        kenji,
        "2026-12-12T18:08:00Z",
        [
          words(
            "A list of every sync bug I have shipped, and the one test that would have caught each. None of them were exotic. All of them were about time.",
          ),
        ],
        tally(0, 0, 0, null),
      ),
      media: [
        {
          kind: "photo",
          source: photoImage("#2A2233", 1600, 900),
          original: photoImage("#2A2233", 1600, 900),
          width: 1600,
          height: 900,
          description: "A line chart of sync failures over time",
        },
      ],
    }),
  },
  {
    kind: "post",
    ...entry(
      post(
        "priya",
        priya,
        "2026-12-12T17:30:00Z",
        [
          words(
            "Spinners are a promise you cannot keep. Show the last thing you knew and say how old it is.",
          ),
        ],
        tally(0, 0, 0, null),
      ),
    ),
  },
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
        tally(0, 0, 0, null),
      ),
    ),
  },
];

export const focus: Artboard = {
  now,
  destination: "home",
  selected: "priya",
  snapshot: {
    ...snapshot,
    surface: { kind: "home", tab: "forYou" },
    feed: { status: "ready", entries: [...entries], filtered: [] },
    preferences: {
      ...snapshot.preferences,
      layout: { ...snapshot.preferences.layout, isFocusMode: true },
    },
  },
};
