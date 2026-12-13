import type { Entry } from "@basalt/sdk";

import { photoImage, type Artboard } from "../artboard";
import { address, author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";
const theo = author("theo", "Theo Marsh", "theomarsh");
const mara = author("mara", "Mara Ellison", "maraellison", true);
const noor = author("noor", "Noor Haddad", "noorhaddad");
const sam = author("sam", "Sam Okafor", "samokafor");
const lena = author("lena", "Lena Ortiz", "lenaortiz");

const entries: readonly Entry[] = [
  {
    kind: "post",
    ...entry(
      post(
        "trail",
        theo,
        "2026-12-12T18:26:00Z",
        [
          words(
            "Rain all week, so I finally printed the trail map and pinned it above the desk. Next stop is the north ridge.",
          ),
        ],
        tally(12, 31, 402, 9100),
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
            "Wrote up how we cut cold start from 2.4s to 380ms. Most of it was not doing work we did not need yet. ",
          ),
          address("mara.dev/notes/cold-start", "https://mara.dev/notes/cold-start"),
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
        "2026-12-12T15:30:00Z",
        [
          words(
            "Every feature request is a request to make the product slightly worse for everyone else.",
          ),
        ],
        tally(21, 96, 1400, 52000),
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
];

export const accounts: Artboard = {
  now,
  destination: "home",
  selected: "coldstart",
  overlay: { kind: "accounts" },
  snapshot: {
    ...snapshot,
    feed: { status: "ready", entries: [...entries], filtered: baitEntries() },
    accounts: [
      {
        account: { identifier: "iris", handle: "iriscalder", name: "Iris Calder", avatar: null },
        unread: 0,
        isActive: true,
      },
      {
        account: { identifier: "notes", handle: "fieldnotes", name: "Field Notes", avatar: null },
        unread: 4,
        isActive: false,
      },
    ],
  },
};
