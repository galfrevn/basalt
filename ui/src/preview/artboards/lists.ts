import type { Entry, List } from "@basalt/sdk";

import { flatImage, type Artboard } from "../artboard";
import { baitEntries, snapshot } from "./base";

const now = "2026-12-12T18:30:00Z";

const iris = { name: "Iris Calder", handle: "iriscalder", avatar: flatImage("#3A3F46", 16, 16) };
const kenji = { name: "Kenji Mori", handle: "kenjimori", avatar: flatImage("#4A3B5C", 16, 16) };
const priya = { name: "Priya Nair", handle: "priyanair", avatar: flatImage("#5C3B3B", 16, 16) };

function list(
  identifier: string,
  name: string,
  owner: List["owner"],
  summary: string,
  tone: string,
  isPrivate: boolean,
): List {
  return {
    identifier,
    name,
    description: null,
    banner: flatImage(tone, 44, 44),
    members: null,
    followers: null,
    memberSummary: summary,
    followerSummary: null,
    memberAvatars: [],
    owner,
    isPrivate,
  };
}

const entries: readonly Entry[] = [
  {
    kind: "list",
    identifier: "list-sync",
    list: list("19601", "Sync and storage", iris, "48 members", "#1C2B38", false),
    section: "Your lists",
  },
  {
    kind: "list",
    identifier: "list-close",
    list: list("19602", "Close friends", iris, "12 members", "#2A2233", true),
    section: "Your lists",
  },
  {
    kind: "list",
    identifier: "list-design",
    list: list("19603", "Design people", iris, "96 members", "#33291F", false),
    section: "Your lists",
  },
  {
    kind: "list",
    identifier: "list-rust",
    list: list(
      "19604",
      "Rust weekly voices",
      kenji,
      "220 members · 4.1K followers",
      "#1E2D27",
      false,
    ),
    section: "Lists you follow",
  },
  {
    kind: "list",
    identifier: "list-type",
    list: list("19605", "Typography", priya, "64 members · 880 followers", "#2B2B2B", false),
    section: "Lists you follow",
  },
];

export const lists: Artboard = {
  now,
  destination: "lists",
  selected: "list-sync",
  snapshot: {
    ...snapshot,
    surface: { kind: "lists" },
    feed: { status: "ready", entries: [...entries], filtered: baitEntries() },
    unreadNotifications: 3,
  },
};
