import type { Entry } from "@basalt/sdk";

import { photoImage, type Artboard } from "../artboard";
import { author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";
const start = Date.parse(now);

const theo = author("theo", "Theo Marsh", "theomarsh");
const mara = author("mara", "Mara Ellison", "maraellison", true);
const noor = author("noor", "Noor Haddad", "noorhaddad");
const lena = author("lena", "Lena Ortiz", "lenaortiz");
const sam = author("sam", "Sam Okafor", "samokafor");

const visible: readonly Entry[] = [
  {
    kind: "post",
    ...entry(
      post(
        "fine",
        theo,
        "2026-12-12T18:26:00Z",
        [
          words(
            "Our app’s cold start is fine on my machine, which is the most dangerous sentence in software.",
          ),
        ],
        tally(3, 8, 120, 4000),
      ),
    ),
  },
  {
    kind: "post",
    ...entry({
      ...post(
        "coldstart",
        mara,
        "2026-12-12T17:52:00Z",
        [
          words(
            "Wrote up how we cut cold start from 2.4s to 380ms. Most of it was not doing work we did not need yet.",
          ),
        ],
        tally(64, 210, 2800, 141000),
      ),
      isLiked: true,
    }),
  },
  {
    kind: "post",
    ...entry(
      post(
        "laptop",
        noor,
        "2026-12-12T16:30:00Z",
        [words("Measured cold start on the oldest laptop in the office. Humbling.")],
        tally(8, 22, 410, 12000),
      ),
    ),
  },
  {
    kind: "post",
    ...entry({
      ...post(
        "ridge",
        lena,
        "2026-12-12T14:30:00Z",
        [words("First light on the north ridge. Worth the 4 AM alarm.")],
        tally(18, 64, 1100, 30000),
      ),
      media: [
        {
          kind: "photo",
          source: photoImage("#1C2B38", 1600, 900),
          original: photoImage("#1C2B38", 1600, 900),
          width: 1600,
          height: 900,
          description: null,
        },
      ],
    }),
  },
  {
    kind: "post",
    ...entry(
      post(
        "feature",
        sam,
        "2026-12-12T13:30:00Z",
        [
          words(
            "Every feature request is a request to make the product slightly worse for everyone else.",
          ),
        ],
        tally(21, 96, 1400, 52000),
      ),
    ),
  },
];

function filler(index: number, hasCold: boolean): Entry {
  return {
    kind: "post",
    ...entry(
      post(
        `filler${index}`,
        author(`filler${index}`, "Quiet Reader", `quietreader${index}`),
        new Date(start - (6 * 3600 + index * 180) * 1000).toISOString(),
        [
          words(
            hasCold
              ? "A note on cold storage for the archive."
              : "A quiet note about reading slowly.",
          ),
        ],
        tally(0, 0, 0, 1),
      ),
    ),
  };
}

const entries: readonly Entry[] = [
  ...visible,
  ...Array.from({ length: 175 }, (_, position) => {
    const index = position + visible.length;
    return filler(index, index === 25 || index === 50);
  }),
];

export const find: Artboard = {
  now,
  destination: "home",
  selected: "coldstart",
  overlay: { kind: "find", query: "cold", position: 1 },
  snapshot: {
    ...snapshot,
    feed: { status: "ready", entries: [...entries], filtered: baitEntries() },
    unreadNotifications: 3,
  },
};
