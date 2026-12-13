import type { Author, Entry, Post } from "@basalt/sdk";

import { flatImage, photoImage, type Artboard } from "../artboard";
import { address, author, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";

const theo = author("theo", "Theo Marsh", "theomarsh");
const kenji = author("kenji", "Kenji Mori", "kenjimori");
const mara = author("mara", "Mara Ellison", "maraellison", true);
const priya = author("priya", "Priya Nair", "priyanair");
const ada = author("ada", "Ada Brandt", "adabrandt");
const noor = author("noor", "Noor Haddad", "noorhaddad");
const jonas = author("jonas", "Jonas Weber", "jonasweber");
const sam = author("sam", "Sam Okafor", "samokafor");
const lena = author("lena", "Lena Ortiz", "lenaortiz");
const letter = author("letter", "Local First Weekly", "localfirstweekly");

function line(written: Post, tone: string, repostedBy: Author | null = null): Entry {
  return {
    kind: "post",
    ...entry({ ...written, author: { ...written.author, avatar: flatImage(tone, 28, 28) } }),
    repostedBy,
  };
}

const entries: readonly Entry[] = [
  line(
    post(
      "theo",
      theo,
      "2026-12-12T18:26:00Z",
      [words("Rain all week, so I finally printed the trail map and pinned it above the desk.")],
      tally(0, 0, 0, null),
    ),
    "#2F5246",
    lena,
  ),
  line(
    post(
      "kenji",
      kenji,
      "2026-12-12T18:08:00Z",
      [
        words(
          "A list of every sync bug I have shipped, and the one test that would have caught each.",
        ),
      ],
      tally(0, 0, 0, null),
    ),
    "#4A3B5C",
  ),
  line(
    post(
      "mara",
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
    "#2B4A5E",
  ),
  line(
    post(
      "priya",
      priya,
      "2026-12-12T17:30:00Z",
      [words("Spinners are a promise you cannot keep. Show the last thing you knew.")],
      tally(0, 0, 0, null),
    ),
    "#5C3B3B",
  ),
  line(
    {
      ...post("ada", ada, "2026-12-12T17:20:00Z", [], tally(0, 0, 0, null)),
      media: [
        {
          kind: "photo",
          source: photoImage("#1E2D27", 1600, 900),
          original: photoImage("#1E2D27", 1600, 900),
          width: 1600,
          height: 900,
          description: null,
        },
      ],
    },
    "#2F5246",
  ),
  line(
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
    "#5C3B3B",
  ),
  line(
    post(
      "jonas",
      jonas,
      "2026-12-12T15:30:00Z",
      [
        words(
          "Unplugged the router mid-sync on four apps today. One of them came back with my data.",
        ),
      ],
      tally(0, 0, 0, null),
    ),
    "#5A4A2E",
  ),
  line(
    post(
      "sam",
      sam,
      "2026-12-12T14:30:00Z",
      [
        words(
          "Every feature request is a request to make the product slightly worse for everyone else.",
        ),
      ],
      tally(0, 0, 0, null),
    ),
    "#4A3B5C",
    lena,
  ),
  line(
    post(
      "lena",
      lena,
      "2026-12-12T13:30:00Z",
      [words("New camera, same three photos of the neighbor’s cat.")],
      tally(0, 0, 0, null),
    ),
    "#2B4A5E",
  ),
  line(
    post(
      "letter",
      letter,
      "2026-12-12T11:30:00Z",
      [words("This week: conflict-free text editing without a server.")],
      tally(0, 0, 0, null),
    ),
    "#2B4A5E",
  ),
];

export const compact: Artboard = {
  now,
  destination: "home",
  selected: "mara",
  expanded: ["mara"],
  snapshot: {
    ...snapshot,
    surface: { kind: "home", tab: "following" },
    feed: { status: "ready", entries: [...entries], filtered: [] },
    preferences: {
      ...snapshot.preferences,
      layout: { ...snapshot.preferences.layout, density: "compact" },
    },
  },
};
