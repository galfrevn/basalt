import type { Filtered, Reason } from "@basalt/sdk";

import { flatImage, type Artboard } from "../artboard";
import { author, entry, post, tally, words } from "./base";
import { home } from "./home";

interface Draft {
  readonly identifier: string;
  readonly name: string;
  readonly handle: string;
  readonly tone: string;
  readonly createdAt: string;
  readonly text: string;
  readonly reason: Reason;
}

function hidden(draft: Draft): Filtered {
  return {
    entry: {
      kind: "post",
      ...entry(
        post(
          draft.identifier,
          {
            ...author(draft.identifier, draft.name, draft.handle),
            avatar: flatImage(draft.tone, 32, 32),
          },
          draft.createdAt,
          [words(draft.text)],
          tally(0, 0, 0, null),
        ),
      ),
    },
    reason: draft.reason,
  };
}

const drafts: readonly Draft[] = [
  {
    identifier: "growfaster",
    name: "Grow Faster",
    handle: "growfaster",
    tone: "#5A4A2E",
    createdAt: "2026-12-12T17:30:00Z",
    text: "Ten tools every founder needs this year. The seventh one will change how you work.",
    reason: { kind: "promoted" },
  },
  {
    identifier: "dailymotiv",
    name: "Daily Motivation",
    handle: "dailymotiv",
    tone: "#4A3B5C",
    createdAt: "2026-12-12T16:30:00Z",
    text: "Like if you agree. Repost if you want your friends to see this today.",
    reason: { kind: "bait", phrase: "like if you" },
  },
  {
    identifier: "coindrops",
    name: "Coin Drops",
    handle: "coindrops",
    tone: "#5C3B3B",
    createdAt: "2026-12-12T15:30:00Z",
    text: "Free airdrop for the first 500 wallets. Link in bio.",
    reason: { kind: "word", word: "airdrop", source: "words" },
  },
  {
    identifier: "threadguy",
    name: "Thread Guy",
    handle: "threadguy",
    tone: "#2B4A5E",
    createdAt: "2026-12-12T13:30:00Z",
    text: "Nobody is talking about this. Read that again.",
    reason: { kind: "bait", phrase: "nobody is talking about" },
  },
  {
    identifier: "scalemax",
    name: "Scale Max",
    handle: "scalemax",
    tone: "#2F5246",
    createdAt: "2026-12-12T11:30:00Z",
    text: "The one automation every founder should set up before the weekend.",
    reason: { kind: "promoted" },
  },
  {
    identifier: "hustlecrew",
    name: "Hustle Crew",
    handle: "hustlecrew",
    tone: "#5A4A2E",
    createdAt: "2026-12-12T10:30:00Z",
    text: "Drop a word and I will reply with the link to the full guide.",
    reason: { kind: "bait", phrase: "drop a word" },
  },
  {
    identifier: "cloudbill",
    name: "Cloud Bill",
    handle: "cloudbill",
    tone: "#4A3B5C",
    createdAt: "2026-12-12T09:30:00Z",
    text: "Cut your cloud spend in half with one quiet dashboard.",
    reason: { kind: "promoted" },
  },
  {
    identifier: "dailyalpha",
    name: "Daily Alpha",
    handle: "dailyalpha",
    tone: "#2F5246",
    createdAt: "2026-12-12T08:30:00Z",
    text: "The next giveaway closes tonight. Follow for the airdrop instructions.",
    reason: { kind: "word", word: "giveaway", source: "words" },
  },
  {
    identifier: "replyguy",
    name: "Reply Guy",
    handle: "replyguy",
    tone: "#5C3B3B",
    createdAt: "2026-12-12T07:30:00Z",
    text: "Tag three people who need to see this before it disappears.",
    reason: { kind: "bait", phrase: "tag three people" },
  },
  {
    identifier: "paperclip",
    name: "Paperclip Pro",
    handle: "paperclippro",
    tone: "#2B4A5E",
    createdAt: "2026-12-12T06:30:00Z",
    text: "The stationery bundle everyone is ordering this month.",
    reason: { kind: "promoted" },
  },
  {
    identifier: "growthloop",
    name: "Growth Loop",
    handle: "growthloop",
    tone: "#5A4A2E",
    createdAt: "2026-12-12T05:30:00Z",
    text: "Save this before it disappears, you will need it later.",
    reason: { kind: "bait", phrase: "save this before it disappears" },
  },
  {
    identifier: "deskcrate",
    name: "Desk Crate",
    handle: "deskcrate",
    tone: "#4A3B5C",
    createdAt: "2026-12-12T04:30:00Z",
    text: "Every desk needs one of these. Shop the winter drop.",
    reason: { kind: "promoted" },
  },
  {
    identifier: "bootcamp",
    name: "Bootcamp Now",
    handle: "bootcampnow",
    tone: "#2F5246",
    createdAt: "2026-12-12T03:30:00Z",
    text: "Enrolment closes Friday. Six weeks to your first offer.",
    reason: { kind: "promoted" },
  },
  {
    identifier: "growthhacks",
    name: "Growth Hacks",
    handle: "growthhacks",
    tone: "#5C3B3B",
    createdAt: "2026-12-12T18:00:00Z",
    text: "Ten growth loops you can copy this week.",
    reason: { kind: "muted" },
  },
];

export const filtered: Artboard = {
  ...home,
  overlay: { kind: "panel", panel: "filtered" },
  snapshot: {
    ...home.snapshot,
    feed: { ...home.snapshot.feed, filtered: drafts.map(hidden) },
    preferences: {
      ...home.snapshot.preferences,
      muted: [{ handle: "growthhacks", mutedAt: "2026-12-09T18:30:00Z" }],
    },
  },
};
