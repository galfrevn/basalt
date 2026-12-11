import type { Author, Entry, Snapshot } from "@basalt/sdk";

const names = [
  "Mara Vale",
  "Ellis Reed",
  "Noa Wells",
  "Ari Lane",
  "Rowan Bell",
  "Kit Arden",
  "Remy Moss",
  "Sage Wynn",
  "Tess Grove",
  "Jules Hart",
];
const messages = [
  "A quiet morning and a little more room to think.",
  "Found a new path on the walk home. Taking the long way was worth it.",
  "Small rituals make ordinary days feel a little more intentional.",
  "A few notes from the studio today: keep the useful parts, leave room for surprise.",
  "The light changed just as the rain stopped.",
  "Making something slowly is still making progress.",
  "A good reminder to look up from the work every now and then.",
  "Gathering ideas for a quieter weekend.",
  "The best conversations leave you seeing familiar things differently.",
  "A small collection of moments from this week.",
];

function author(position: number): Author {
  const name = names[position % names.length] ?? "Reader";
  return {
    identifier: `author-${position}`,
    name,
    handle: name.toLowerCase().replace(" ", ""),
    avatar: null,
    isVerified: position % 6 === 0,
  };
}

function entry(position: number, now: number): Entry {
  const identifier = `sample-${position}`;
  const picture = {
    kind: "photo" as const,
    source: `https://picsum.photos/seed/landscape${position}/900/650`,
    width: 900,
    height: 650,
    description: "A peaceful landscape",
  };
  return {
    identifier,
    isPromoted: false,
    repostedBy: position === 3 ? author(8) : null,
    post: {
      identifier,
      author: author(position),
      createdAt: new Date(now - (position + 1) * 3600000).toISOString(),
      text:
        position === 2
          ? [
              { kind: "text", text: "A lovely idea from " },
              { kind: "mention", handle: "@moss", target: "https://example.org/moss" },
              { kind: "text", text: ": " },
              { kind: "link", label: "Read the notes", target: "https://example.org/notes" },
              { kind: "text", text: " " },
              { kind: "tag", label: "#smallthings", target: "https://example.org/smallthings" },
            ]
          : [{ kind: "text", text: messages[position % messages.length] ?? "A quiet moment." }],
      media:
        position === 1 || position === 8 || position === 14
          ? [picture]
          : position === 5
            ? [picture, { ...picture, source: "https://picsum.photos/seed/woodland/900/650" }]
            : position === 10
              ? [
                  {
                    kind: "video",
                    source: "https://samplelib.com/preview/mp4/sample-5s.mp4",
                    poster: "https://picsum.photos/seed/flower/900/650",
                    width: 900,
                    height: 650,
                    isLooping: false,
                  },
                ]
              : [],
      counts: {
        replies: position * 2,
        reposts: position * 5,
        quotes: 0,
        likes: 17 + position * 82,
        bookmarks: 0,
        views: 320 + position * 520,
      },
      quote: null,
      permalink: "https://example.org/post",
    },
  };
}

function hidden(position: number, now: number, text: string, isPromoted = false): Entry {
  const sample = entry(position, now);
  return {
    ...sample,
    isPromoted,
    post: { ...sample.post, text: [{ kind: "text", text }], media: [] },
  };
}

export function sampleSnapshot(now = Date.now()): Snapshot {
  const entries = Array.from({ length: 20 }, (_, position) => entry(position, now));
  const quoted = entries[7];
  const quoting = entries[6];
  if (quoted && quoting) quoting.post.quote = quoted.post;
  return {
    session: "signedIn",
    preferences: { theme: "light" },
    feed: {
      status: "ready",
      entries,
      filtered: [
        {
          entry: hidden(
            20,
            now,
            "The calmest notebook you will ever own. Shop the collection.",
            true,
          ),
          reason: { kind: "promoted" },
        },
        {
          entry: hidden(21, now, "Like if you still read the whole thing before replying."),
          reason: { kind: "bait", phrase: "like if you" },
        },
        {
          entry: hidden(22, now, "Huge giveaway this weekend, everyone is welcome."),
          reason: { kind: "word", word: "giveaway", source: "basalt" },
        },
      ],
    },
  };
}
