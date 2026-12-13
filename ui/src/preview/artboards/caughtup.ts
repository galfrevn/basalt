import type { Entry } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";
const noor = author("noor", "Noor Haddad", "noorhaddad");
const sam = author("sam", "Sam Okafor", "samokafor");

const entries: readonly Entry[] = [
  {
    kind: "post",
    ...entry(
      post(
        "review",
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
        "feature",
        sam,
        "2026-12-11T18:00:00Z",
        [
          words(
            "Every feature request is a request to make the product slightly worse for everyone else.",
          ),
        ],
        tally(12, 31, 402, 9100),
      ),
    ),
  },
];

export const caughtup: Artboard = {
  now,
  destination: "home",
  snapshot: {
    ...snapshot,
    surface: { kind: "home", tab: "following" },
    feed: { status: "ready", entries: [...entries], filtered: baitEntries() },
    caughtUp: {
      tab: "following",
      entry: "feature",
      since: "2026-12-11T18:00:00Z",
      counters: { readingMinutes: 134, postsRead: 186, filtered: 67, saved: 9 },
    },
  },
};
