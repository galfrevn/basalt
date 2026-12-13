import type { Post, Profile } from "@basalt/sdk";

import { photoImage, type Artboard } from "../artboard";
import { address, author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";

const mara = author("mara", "Mara Ellison", "maraellison", true);

const maraProfile: Profile = {
  identifier: "mara",
  name: "Mara Ellison",
  handle: "maraellison",
  permalink: "https://example.org/maraellison",
  avatar: null,
  banner: photoImage("#1B2733", 1500, 500),
  bio: [
    words(
      "Performance engineer. I write about making software start faster and get out of the way. Notes at ",
    ),
    address("mara.dev", "https://mara.dev"),
  ],
  location: "Lisbon",
  website: { label: "mara.dev", target: "https://mara.dev" },
  joinedAt: "2014-03-01T00:00:00Z",
  followers: 38400,
  following: 412,
  posts: 1284,
  mediaPosts: 218,
  isVerified: true,
  isProtected: false,
  isFollowedByReader: true,
  isFollowingReader: true,
};

const startup: Post = {
  ...post(
    "startup",
    mara,
    "2026-10-03T09:41:00Z",
    [words("Everything I know about startup time, in one place. Updated every few months.")],
    tally(120, 1100, 9400, 880000),
  ),
  media: [
    {
      kind: "photo",
      source: photoImage("#22303D", 1600, 900),
      original: photoImage("#22303D", 1600, 900),
      width: 1600,
      height: 900,
      description: null,
    },
  ],
};

export const profile: Artboard = {
  now,
  destination: "profile",
  pushed: true,
  snapshot: {
    ...snapshot,
    surface: { kind: "profile", handle: "maraellison", tab: "posts" },
    header: { kind: "profile", ...maraProfile },
    feed: {
      status: "ready",
      entries: [{ kind: "post", ...entry(startup), isPinned: true }],
      filtered: baitEntries(),
    },
    unreadNotifications: 3,
  },
};
