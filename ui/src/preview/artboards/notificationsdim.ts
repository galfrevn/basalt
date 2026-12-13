import type { Entry } from "@basalt/sdk";

import { flatImage, type Artboard } from "../artboard";
import { author, baitEntries, post, snapshot, tally, words } from "./base";

function pictured(person: ReturnType<typeof author>, tone: string) {
  return { ...person, avatar: flatImage(tone, 48, 48) };
}

const now = "2026-12-12T18:30:00Z";
const mara = pictured(author("mara", "Mara Ellison", "maraellison", true), "#2B4A5E");
const theo = pictured(author("theo", "Theo Marsh", "theomarsh"), "#2F5246");
const noor = pictured(author("noor", "Noor Haddad", "noorhaddad"), "#5C3B3B");
const ada = pictured(author("ada", "Ada Brandt", "adabrandt"), "#2F5246");
const jonas = pictured(author("jonas", "Jonas Weber", "jonasweber"), "#5A4A2E");
const kenji = pictured(author("kenji", "Kenji Mori", "kenjimori"), "#4A3B5C");
const letter = pictured(author("letter", "Local First Weekly", "localfirstweekly"), "#2B4A5E");
const priya = pictured(author("priya", "Priya Nair", "priyanair"), "#5C3B3B");
const sam = pictured(author("sam", "Sam Okafor", "samokafor"), "#2B4A5E");
const iris = author("iris", "Iris Calder", "iriscalder");
const crowd = pictured(author("crowd", "18 others", "others"), "#4A3B5C");

const entries: readonly Entry[] = [
  {
    kind: "notification",
    identifier: "liked",
    notification: {
      identifier: "liked",
      kind: "liked",
      people: [mara, theo, crowd],
      peopleCount: 20,
      message: [words("Mara Ellison, Theo Marsh and 18 others liked your post")],
      createdAt: "2026-12-12T18:24:00Z",
      post: post(
        "quiet",
        iris,
        "2026-12-12T12:00:00Z",
        [
          words(
            "The quiet version of a feature is usually the right one. Hide it until someone asks.",
          ),
        ],
        tally(0, 0, 0, null),
      ),
      target: null,
      isUnread: true,
    },
  },
  {
    kind: "notification",
    identifier: "reposted",
    notification: {
      identifier: "reposted",
      kind: "reposted",
      people: [noor],
      peopleCount: 1,
      message: [words("Noor Haddad reposted your post")],
      createdAt: "2026-12-12T18:09:00Z",
      post: post(
        "spinner",
        iris,
        "2026-12-12T09:00:00Z",
        [words("Small apps, opened often, should never show a spinner on launch.")],
        tally(0, 0, 0, null),
      ),
      target: null,
      isUnread: true,
    },
  },
  {
    kind: "notification",
    identifier: "followed",
    notification: {
      identifier: "followed",
      kind: "followed",
      people: [ada, jonas],
      peopleCount: 2,
      message: [words("Ada Brandt and Jonas Weber followed you")],
      createdAt: "2026-12-12T17:30:00Z",
      post: null,
      target: null,
      isUnread: true,
    },
  },
  {
    kind: "notification",
    identifier: "quoted",
    notification: {
      identifier: "quoted",
      kind: "quoted",
      people: [kenji],
      peopleCount: 1,
      message: [words("Kenji Mori quoted your post")],
      createdAt: "2026-12-12T15:30:00Z",
      post: post(
        "reads",
        kenji,
        "2026-12-12T15:30:00Z",
        [words("This is the clearest explanation of read-your-writes I have seen.")],
        tally(0, 0, 0, null),
      ),
      target: null,
      isUnread: false,
    },
  },
  {
    kind: "notification",
    identifier: "mentioned",
    notification: {
      identifier: "mentioned",
      kind: "mentioned",
      people: [letter],
      peopleCount: 1,
      message: [words("Local First Weekly mentioned you")],
      createdAt: "2026-12-12T13:30:00Z",
      post: post(
        "sync",
        letter,
        "2026-12-12T13:30:00Z",
        [
          words(
            "@iriscalder thanks for the notes on the sync chapter, it is in this week’s letter.",
          ),
        ],
        tally(0, 0, 0, null),
      ),
      target: null,
      isUnread: false,
    },
  },
  {
    kind: "notification",
    identifier: "likedreply",
    notification: {
      identifier: "likedreply",
      kind: "liked",
      people: [priya, sam],
      peopleCount: 2,
      message: [words("Priya Nair and Sam Okafor liked your reply")],
      createdAt: "2026-12-10T12:00:00Z",
      post: post(
        "cache",
        iris,
        "2026-12-10T11:00:00Z",
        [words("Same here, the cache did most of the work.")],
        tally(0, 0, 0, null),
      ),
      target: null,
      isUnread: false,
    },
  },
];

export const notificationsdim: Artboard = {
  now,
  destination: "notifications",
  selected: "liked",
  snapshot: {
    ...snapshot,
    preferences: { ...snapshot.preferences, theme: "dim" },
    surface: { kind: "notifications", tab: "all", mentions: { kind: "everyone" } },
    feed: { status: "ready", entries: [...entries], filtered: baitEntries() },
    unreadNotifications: 0,
  },
};
