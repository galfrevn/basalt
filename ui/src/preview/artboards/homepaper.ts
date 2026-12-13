import type { Entry } from "@basalt/sdk";

import { flatImage, photoImage, type Artboard } from "../artboard";
import { address, author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";
const theo = author("theo", "Theo Marsh", "theomarsh");
const lena = author("lena", "Lena Ortiz", "lenaortiz");
const mara = author("mara", "Mara Ellison", "maraellison", true);
const noor = author("noor", "Noor Haddad", "noorhaddad");
const sam = author("sam", "Sam Okafor", "samokafor");

const trail = post(
  "trail",
  theo,
  "2026-12-12T18:26:00Z",
  [
    words(
      "Rain all week, so I finally printed the trail map and pinned it above the desk. Next stop is the north ridge, once the snow line moves up.",
    ),
  ],
  tally(12, 31, 402, 9100),
);
const coldStart = post(
  "coldstart",
  mara,
  "2026-12-12T17:52:00Z",
  [
    words(
      "Wrote up how we cut cold start from 2.4s to 380ms. Most of it was not doing work we did not need yet. ",
    ),
    address("mara.dev/notes/cold-start", "https://mara.dev/notes/cold-start"),
  ],
  tally(64, 210, 2800, 141000),
);
const review = post(
  "review",
  noor,
  "2026-12-12T16:30:00Z",
  [
    words(
      "The best design review question I know: what would you remove if this had to ship tomorrow?",
    ),
  ],
  tally(88, 540, 6100, 320000),
);

const arrivalTones = ["#BFE0CF", "#EBC4C4", "#D6C8EA"];
const arrived: readonly Entry[] = Array.from({ length: 12 }, (_, position) => ({
  kind: "post",
  ...entry(
    post(
      `arrival${position}`,
      {
        ...author(`arrival${position}`, `Arrived ${position}`, `arrived${position}`),
        avatar: flatImage(arrivalTones[position % arrivalTones.length] ?? "#BFE0CF", 44, 44),
      },
      "2026-12-12T18:29:00Z",
      [words("A post that landed while the reader was away.")],
      tally(0, 0, 0, null),
    ),
  ),
}));

const entries: readonly Entry[] = [
  {
    kind: "post",
    ...entry({
      ...trail,
      media: [
        {
          kind: "photo",
          source: photoImage("#D7E6DD", 1600, 900),
          original: photoImage("#D7E6DD", 1600, 900),
          width: 1600,
          height: 900,
          description: null,
        },
      ],
    }),
    repostedBy: lena,
  },
  { kind: "post", ...entry({ ...coldStart, isLiked: true }) },
  {
    kind: "post",
    ...entry({
      ...review,
      isBookmarked: true,
      quote: post(
        "feature",
        sam,
        "2026-12-11T18:30:00Z",
        [
          words(
            "Every feature request is a request to make the product slightly worse for everyone else.",
          ),
        ],
        tally(0, 0, 0, null),
      ),
    }),
  },
];

export const homepaper: Artboard = {
  now,
  destination: "home",
  selected: "coldstart",
  arrivals: 12,
  snapshot: {
    ...snapshot,
    preferences: { ...snapshot.preferences, theme: "paper", accent: "orange" },
    feed: { status: "ready", entries: [...arrived, ...entries], filtered: baitEntries() },
    restorePosition: { identifier: "trail", offset: 0 },
    leftOff: "review",
    missed: 86,
    unreadNotifications: 3,
    filteredThisWeek: { total: 14, counts: [{ rule: "bait", count: 14 }] },
  },
};
