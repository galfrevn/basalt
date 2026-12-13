import type { Entry, Media, Post, Profile } from "@basalt/sdk";

import { photoImage, type Artboard } from "../artboard";
import { author, baitEntries, entry, post, snapshot, tally, words } from "./base";

const now = "2026-12-12T18:30:00Z";

const mara = author("mara", "Mara Ellison", "maraellison", true);

const profile: Profile = {
  identifier: "mara",
  name: "Mara Ellison",
  handle: "maraellison",
  permalink: "https://example.org/maraellison",
  avatar: null,
  banner: null,
  bio: [],
  location: null,
  website: null,
  joinedAt: null,
  followers: 38400,
  following: 412,
  posts: 1284,
  mediaPosts: 218,
  isVerified: true,
  isProtected: false,
  isFollowedByReader: true,
  isFollowingReader: true,
};

function photo(tone: string): Media {
  return {
    kind: "photo",
    source: photoImage(tone, 1000, 1000),
    original: photoImage(tone, 1000, 1000),
    width: 1000,
    height: 1000,
    description: null,
  };
}

function clip(tone: string, durationSeconds: number): Media {
  return {
    kind: "video",
    source: photoImage(tone, 16, 9),
    variants: [],
    poster: photoImage(tone, 1000, 1000),
    width: 1000,
    height: 1000,
    durationSeconds,
    isLooping: false,
  };
}

const media: readonly Media[] = [
  photo("#1E2D27"),
  clip("#1C2B38", 42),
  photo("#33291F"),
  photo("#2A2233"),
  clip("#22303D", 130),
  photo("#1B2733"),
  photo("#2B2B2B"),
  clip("#1E2D27", 9),
  photo("#33291F"),
  photo("#1C2B38"),
  photo("#2A2233"),
  photo("#22303D"),
];

const entries: readonly Entry[] = media.map((item, position) => {
  const written: Post = post(
    `memory${position}`,
    mara,
    "2026-12-12T09:00:00Z",
    [words("A frame from the last few weeks.")],
    tally(0, 0, 0, null),
  );
  return { kind: "post", ...entry({ ...written, media: [item] }) };
});

export const profilemedia: Artboard = {
  now,
  destination: "profile",
  pushed: true,
  snapshot: {
    ...snapshot,
    surface: { kind: "profile", handle: "maraellison", tab: "media" },
    header: { kind: "profile", ...profile },
    feed: { status: "ready", entries: [...entries], filtered: baitEntries() },
    unreadNotifications: 3,
  },
};
