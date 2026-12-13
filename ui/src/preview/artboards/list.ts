import type { List, Post } from "@basalt/sdk";

import { flatImage, type Artboard } from "../artboard";
import { address, author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";

const ada = author("ada", "Ada Brandt", "adabrandt");
const jonas = author("jonas", "Jonas Weber", "jonasweber");

const orderedEdits: Post = post(
  "orderedits",
  ada,
  "2026-12-12T17:30:00Z",
  [
    words("New post: why we stopped using timestamps to order edits, and what we use now. "),
    address("", "https://adabrandt.com/writing/ordering-edits"),
  ],
  tally(30, 74, 880, 41000),
);

const router: Post = post(
  "router",
  jonas,
  "2026-12-12T15:30:00Z",
  [
    words(
      "Unplugged the router mid-sync on four apps today. One of them came back with my data. Guess which.",
    ),
  ],
  tally(58, 33, 612, 22000),
);

const sync: List = {
  identifier: "19601",
  name: "Sync and storage",
  description: "People who build databases, sync engines and offline apps.",
  banner: flatImage("#1C2B38", 72, 72),
  members: 48,
  followers: 310,
  memberSummary: "48 members",
  followerSummary: "310 followers",
  memberAvatars: [],
  owner: { name: "Iris Calder", handle: "iriscalder", avatar: flatImage("#3A3F46", 16, 16) },
  isPrivate: false,
};

export const list: Artboard = {
  now,
  destination: "lists",
  pushed: true,
  snapshot: {
    ...snapshot,
    surface: { kind: "list", identifier: "19601" },
    header: { kind: "list", ...sync },
    feed: {
      status: "ready",
      entries: [
        { kind: "post", ...entry(orderedEdits) },
        { kind: "post", ...entry(router) },
      ],
      filtered: baitEntries(),
    },
    unreadNotifications: 3,
  },
};
