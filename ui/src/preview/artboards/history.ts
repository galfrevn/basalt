import type { Entry, Surface, Visit, VisitEntry } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { author, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00";

const mara = author("mara", "Mara Ellison", "maraellison", true);
const kenji = author("kenji", "Kenji Mori", "kenjimori");
const ada = author("ada", "Ada Brandt", "adabrandt");
const priya = author("priya", "Priya Nair", "priyanair");
const noor = author("noor", "Noor Haddad", "noorhaddad");

function visit(identifier: string, visitedAt: string, surface: Surface, value: Visit): Entry {
  const entry: VisitEntry = { identifier, visitedAt, surface, visit: value };
  return { kind: "visit", ...entry };
}

const maraPost = post(
  "coldstart",
  mara,
  "2026-12-12T09:52:00",
  [words("Wrote up how we cut cold start from 2.4s to 380ms.")],
  tally(0, 0, 0, null),
);
const kenjiPost = post(
  "syncbugs",
  kenji,
  "2026-12-12T09:30:00",
  [words("Every sync bug I have shipped, and the test that would have caught it")],
  tally(0, 0, 0, null),
);
const priyaPost = post(
  "spinners",
  priya,
  "2026-12-11T18:41:00",
  [words("Spinners are a promise you cannot keep.")],
  tally(0, 0, 0, null),
);
const noorPost = post(
  "review",
  noor,
  "2026-12-09T11:20:00",
  [words("The best design review question I know.")],
  tally(0, 0, 0, null),
);

const entries: readonly Entry[] = [
  visit(
    "visit-mara",
    "2026-12-12T09:52:00",
    { kind: "post", identifier: "coldstart" },
    {
      kind: "post",
      post: maraPost,
    },
  ),
  visit(
    "visit-kenji",
    "2026-12-12T09:30:00",
    { kind: "post", identifier: "syncbugs" },
    {
      kind: "article",
      post: kenjiPost,
      parts: 6,
    },
  ),
  visit(
    "visit-search",
    "2026-12-12T09:12:00",
    { kind: "search", query: "local-first", tab: "people" },
    { kind: "search", query: "local-first" },
  ),
  visit(
    "visit-ada",
    "2026-12-11T20:04:00",
    { kind: "profile", handle: "adabrandt", tab: "posts" },
    { kind: "profile", author: ada },
  ),
  visit(
    "visit-priya",
    "2026-12-11T18:41:00",
    { kind: "post", identifier: "spinners" },
    {
      kind: "post",
      post: priyaPost,
    },
  ),
  visit(
    "visit-noor",
    "2026-12-09T11:20:00",
    { kind: "post", identifier: "review" },
    {
      kind: "post",
      post: noorPost,
    },
  ),
];

export const history: Artboard = {
  now,
  destination: "history",
  selected: "visit-mara",
  overlay: { kind: "popover", trigger: "Clear" },
  snapshot: {
    ...snapshot,
    surface: { kind: "history" },
    feed: { status: "ready", entries: [...entries], filtered: [] },
  },
};
