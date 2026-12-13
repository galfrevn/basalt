import type { Entry } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { author, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";
const nowSeconds = Date.parse(now) / 1000;

const theo = author("theo", "Theo Marsh", "theomarsh");
const priya = author("priya", "Priya Nair", "priyanair");
const noor = author("noor", "Noor Haddad", "noorhaddad");

const homeEntries: readonly Entry[] = [
  {
    kind: "post",
    ...entry(
      post(
        "theo",
        theo,
        "2026-12-12T18:26:00Z",
        [words("Rain all week, so I finally printed the trail map and pinned it above the desk.")],
        tally(12, 31, 402, 9100),
      ),
    ),
  },
  {
    kind: "post",
    ...entry(
      post(
        "priya",
        priya,
        "2026-12-12T17:30:00Z",
        [words("Spinners are a promise you cannot keep.")],
        tally(19, 142, 1700, 64000),
      ),
    ),
  },
];

const notificationEntries: readonly Entry[] = [
  {
    kind: "post",
    ...entry(
      post(
        "noor",
        noor,
        "2026-12-12T18:09:00Z",
        [words("Small apps, opened often, should never show a spinner on launch.")],
        tally(4, 12, 88, 2000),
      ),
    ),
  },
];

export const columns: Artboard = {
  now,
  destination: "home",
  selected: "theo",
  snapshot: {
    ...snapshot,
    surface: { kind: "home", tab: "forYou" },
    feed: { status: "ready", entries: [...homeEntries], filtered: [] },
    kept: [
      {
        surface: { kind: "notifications", tab: "all", mentions: { kind: "everyone" } },
        feed: { status: "ready", entries: [...notificationEntries], filtered: [] },
        title: null,
        updatedAt: nowSeconds - 300,
      },
    ],
    preferences: {
      ...snapshot.preferences,
      layout: {
        ...snapshot.preferences.layout,
        arrangement: "columns",
        columns: [
          { kind: "home", tab: "forYou" },
          { kind: "notifications", tab: "all", mentions: { kind: "everyone" } },
          { kind: "list", identifier: "sync" },
        ],
      },
    },
  },
};
