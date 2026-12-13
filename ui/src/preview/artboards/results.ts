import type { Entry, Person } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { baitEntries, snapshot, words } from "./base";

const now = "2026-12-12T18:30:00Z";

function person(
  handle: string,
  name: string,
  bio: string,
  followers: number,
  isVerified = false,
): Person {
  return {
    identifier: handle,
    name,
    handle,
    permalink: `https://example.org/${handle}`,
    avatar: null,
    bio: [words(bio)],
    isVerified,
    followers,
    isFollowed: false,
    followsReader: false,
  };
}

const people: readonly Person[] = [
  person("adabrandt", "Ada Brandt", "Building sync engines. Local-first or bust.", 22100),
  person(
    "kenjimori",
    "Kenji Mori",
    "CRDTs, databases and long walks. Writing a book about offline apps.",
    9804,
  ),
  person(
    "localfirstweekly",
    "Local First Weekly",
    "A short letter every Friday about software that works without a server.",
    41000,
  ),
  person(
    "priyanair",
    "Priya Nair",
    "Designer at a small studio. Calm software, fewer spinners.",
    3120,
  ),
  person("jonasweber", "Jonas Weber", "I break sync protocols for a living.", 1447),
];

const entries: readonly Entry[] = people.map((found) => ({
  kind: "person",
  identifier: `person-${found.handle}`,
  person: found,
}));

export const results: Artboard = {
  now,
  destination: "search",
  selected: "person-adabrandt",
  snapshot: {
    ...snapshot,
    surface: { kind: "search", query: "local-first", tab: "people" },
    feed: { status: "ready", entries: [...entries], filtered: baitEntries() },
    unreadNotifications: 3,
  },
};
