import type { DigestSection, Entry, PostEntry } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { address, author, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";

const mara = author("mara", "Mara Ellison", "maraellison", true);
const letter = author("letter", "Local First Weekly", "localfirstweekly");

function section(kind: DigestSection["kind"], entries: readonly PostEntry[]): DigestSection {
  return { kind, entries: [...entries] };
}

const closely: PostEntry = entry(
  post(
    "followup",
    mara,
    "2026-12-12T13:30:00Z",
    [
      words(
        "Follow-up: the same trick works for the settings screen. Render the last saved state, then reconcile.",
      ),
    ],
    tally(22, 41, 730, 28000),
  ),
);

const topics: PostEntry = entry(
  post(
    "issue",
    letter,
    "2026-12-12T11:30:00Z",
    [
      words(
        "This week: conflict-free text editing without a server, and a reader question about storage limits. ",
      ),
      address("localfirstweekly.com/issue/112", "https://localfirstweekly.com/issue/112"),
    ],
    tally(3, 19, 210, 9000),
  ),
);

const sections: readonly DigestSection[] = [
  section("closely", [closely]),
  section("topics", [topics]),
  section("discussed", []),
  section("links", []),
  section("media", []),
  section("rest", []),
];

const entries: readonly Entry[] = sections.flatMap((group) =>
  group.entries.map((value) => ({ kind: "post" as const, ...value })),
);

export const digest: Artboard = {
  now,
  destination: "digest",
  summary:
    "Most of the talk was about startup time after Mara’s write-up on cold start. Kenji started a long thread on sync bugs, and two people you follow shared the same talk on local-first apps.",
  snapshot: {
    ...snapshot,
    feed: { status: "ready", entries: [...entries], filtered: [] },
    digest: { missed: 86, sections: [...sections] },
    preferences: {
      ...snapshot.preferences,
      disabledPlugins: ["bridge", "inspector"],
      assistant: { ...snapshot.preferences.assistant, localModel: "llama3.1", language: "en" },
      digest: {
        ...snapshot.preferences.digest,
        accounts: ["maraellison", "kenjimori"],
        keywords: ["#localfirst"],
      },
    },
  },
};
