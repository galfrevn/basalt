import { surfaceKey } from "@basalt/sdk";
import type {
  AccountSummary,
  Author,
  Counts,
  DayCounters,
  Entry,
  Filtered,
  FilterTally,
  Fragment,
  Header,
  Line,
  List,
  Media,
  NotificationKind,
  Person,
  Poll,
  Portrait,
  Post,
  PostEntry,
  Preview,
  Profile,
  Snapshot,
  Surface,
  Tray,
  Trend,
  Visit,
  VisitEntry,
} from "@basalt/sdk";

const second = 1000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;
const site = "https://example.org";

function person(handle: string, name: string, avatar: number | null, isVerified = false): Author {
  return {
    identifier: handle,
    name,
    handle,
    avatar: avatar === null ? null : `https://i.pravatar.cc/96?img=${avatar}`,
    isVerified,
  };
}

const people = {
  reader: person("quietreader", "Quiet Reader", 33),
  mara: person("maravale", "Mara Vale", 5, true),
  ellis: person("ellisreed", "Ellis Reed", 12),
  noa: person("noawells", "Noa Wells", 32, true),
  ari: person("arilane", "Ari Lane", null),
  rowan: person("rowanbell", "Rowan Bell", 15),
  kit: person("kitarden", "Kit Arden", 47),
  remy: person("remymoss", "Remy Moss", 68, true),
  sage: person("sagewynn", "Sage Wynn", 20),
  tess: person("tessgrove", "Tess Grove", null),
  jules: person("juleshart", "Jules Hart", 59),
  ines: person("inespenalver", "Inés Peñalver", 44),
  zoe: person("zoeangstrom", "Zoë Ångström", 26, true),
  bartholomew: person("fairweatherclay", "Bartholomew Fairweather-Lindqvist, slow ceramics 🏺", 52),
  ottoline: person("obrackenridge_x", "Professor Ottoline Brackenridge", null, true),
  studio: person("lumenandpine", "Lumen & Pine", 11, true),
  ledger: person("morningledger", "The Morning Ledger", 3, true),
  quillmark: person("quillmarkpaper", "Quillmark Paper Co.", 8, true),
  drift: person("driftwoodgrowth", "Driftwood Growth", null),
  orbit: person("orbitdealsdaily", "Orbit Deals", 60),
  wren: person("wrenholloway", "Wren Holloway", 9),
  odile: person("odilemarchetti", "Odile Marchetti", 25, true),
  pax: person("paxokafor", "Pax Okafor", 13),
};

function text(value: string): Fragment {
  return { kind: "text", text: value };
}

function link(label: string, path: string): Fragment {
  return { kind: "link", label, target: `${site}/${path}` };
}

function mention(author: Author): Fragment {
  return { kind: "mention", handle: author.handle, target: `${site}/${author.handle}` };
}

function tag(label: string): Fragment {
  return { kind: "tag", label, target: `${site}/tags/${label}` };
}

function photo(
  seed: string,
  width: number,
  height: number,
  description: string | null = null,
): Media {
  return {
    kind: "photo",
    source: `https://picsum.photos/seed/${seed}/${width}/${height}`,
    original: `https://picsum.photos/seed/${seed}/${width}/${height}`,
    width,
    height,
    description,
  };
}

function video(
  seed: string,
  width: number,
  height: number,
  isLooping: boolean,
  durationSeconds: number | null = null,
): Media {
  return {
    kind: "video",
    source: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    variants: ["https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"],
    poster: `https://picsum.photos/seed/${seed}/${width}/${height}`,
    width,
    height,
    durationSeconds,
    isLooping,
  };
}

function counts(
  replies: number,
  reposts: number,
  likes: number,
  views: number | null,
  quotes = 0,
  bookmarks = 0,
): Counts {
  return { replies, reposts, quotes, likes, bookmarks, views };
}

type Draft = {
  identifier: string;
  author: Author;
  age: number;
  text?: Fragment[];
  media?: Media[];
  preview?: Preview;
  poll?: Poll;
  counts?: Counts;
  quote?: Post;
  isQuoteUnavailable?: boolean;
  language?: string;
  isSensitive?: boolean;
  isLiked?: boolean;
  isReposted?: boolean;
  isBookmarked?: boolean;
};

function compose(draft: Draft, now: number): Post {
  return {
    identifier: draft.identifier,
    author: draft.author,
    createdAt: new Date(now - draft.age).toISOString(),
    text: draft.text ?? [],
    media: draft.media ?? [],
    preview: draft.preview ?? null,
    poll: draft.poll ?? null,
    counts: draft.counts ?? counts(0, 0, 0, 0),
    quote: draft.quote ?? null,
    isQuoteUnavailable: draft.isQuoteUnavailable ?? false,
    permalink: `${site}/${draft.author.handle}/status/${draft.identifier}`,
    language: draft.language ?? null,
    isSensitive: draft.isSensitive ?? false,
    isLiked: draft.isLiked ?? false,
    isReposted: draft.isReposted ?? false,
    isBookmarked: draft.isBookmarked ?? false,
  };
}

function entry(
  post: Post,
  repostedBy: Author | null = null,
  isPromoted = false,
  line: Line | null = null,
  isPinned = false,
): Entry {
  return {
    kind: "post",
    identifier: repostedBy ? `${post.identifier}-by-${repostedBy.handle}` : post.identifier,
    post,
    repostedBy,
    isPromoted,
    isPinned,
    line,
  };
}

type NotificationDraft = {
  identifier: string;
  kind: NotificationKind;
  people: Author[];
  peopleCount: number;
  message: string;
  age: number;
  post?: Post | null;
  target?: string | null;
  isUnread?: boolean;
};

function notification(draft: NotificationDraft, now: number): Entry {
  return {
    kind: "notification",
    identifier: draft.identifier,
    notification: {
      identifier: draft.identifier,
      kind: draft.kind,
      people: draft.people,
      peopleCount: draft.peopleCount,
      message: draft.message ? [text(draft.message)] : [],
      createdAt: new Date(now - draft.age).toISOString(),
      post: draft.post ?? null,
      target: draft.target ?? null,
      isUnread: draft.isUnread ?? false,
    },
  };
}

function sampleNotifications(now: number): Entry[] {
  const liked = compose(
    {
      identifier: "notified-liked",
      author: people.reader,
      age: 5 * day,
      text: [text("A quiet morning with the feed and the notifications off.")],
      counts: counts(2, 6, 54, 1200),
    },
    now,
  );
  const reposted = compose(
    {
      identifier: "notified-reposted",
      author: people.reader,
      age: 2 * day,
      text: [text("Slow software is a feature, not a limitation.")],
      counts: counts(8, 21, 340, 8900),
    },
    now,
  );
  const quoting = compose(
    {
      identifier: "notified-quoting",
      author: people.sage,
      age: 2 * hour,
      text: [text("Saving this line for later. It describes the whole design brief.")],
      quote: liked,
      counts: counts(3, 9, 88, 2400),
    },
    now,
  );
  const mentioned = compose(
    {
      identifier: "notified-mention",
      author: people.ines,
      age: 7 * hour,
      text: [
        text("A note for "),
        mention(people.reader),
        text(" about the reading list: it is the quietest thing I use."),
      ],
      counts: counts(2, 4, 38, 900),
    },
    now,
  );
  return [
    notification(
      {
        identifier: "notification-liked",
        kind: "liked",
        people: [
          people.mara,
          people.ellis,
          people.noa,
          people.rowan,
          people.kit,
          people.remy,
          people.sage,
          people.tess,
        ],
        peopleCount: 24,
        message: "Mara Vale and 23 others liked your post",
        age: 4 * minute,
        isUnread: true,
        post: liked,
        target: liked.permalink,
      },
      now,
    ),
    notification(
      {
        identifier: "notification-followed",
        kind: "followed",
        people: [people.ari, people.zoe],
        peopleCount: 2,
        message: "Ari Lane and Zoë Ångström followed you",
        age: 22 * minute,
        isUnread: true,
      },
      now,
    ),
    notification(
      {
        identifier: "notification-reposted",
        kind: "reposted",
        people: [people.jules],
        peopleCount: 1,
        message: "Jules Hart reposted your post",
        age: 51 * minute,
        isUnread: true,
        post: reposted,
        target: reposted.permalink,
      },
      now,
    ),
    notification(
      {
        identifier: "notification-quoted",
        kind: "quoted",
        people: [people.sage],
        peopleCount: 1,
        message: "Sage Wynn quoted your post",
        age: 2 * hour,
        post: quoting,
        target: quoting.permalink,
      },
      now,
    ),
    notification(
      {
        identifier: "notification-milestone",
        kind: "other",
        people: [],
        peopleCount: 0,
        message: "Your account reached a small milestone. Thanks for reading.",
        age: 5 * hour,
      },
      now,
    ),
    notification(
      {
        identifier: "notification-mentioned",
        kind: "mentioned",
        people: [people.ines],
        peopleCount: 1,
        message: "Inés Peñalver mentioned you",
        age: 7 * hour,
        post: mentioned,
        target: mentioned.permalink,
      },
      now,
    ),
  ];
}

function sampleMentions(now: number): Entry[] {
  return [
    entry(
      compose(
        {
          identifier: "mention-note",
          author: people.ines,
          age: 7 * hour,
          text: [
            text("A note for "),
            mention(people.reader),
            text(" about the reading list: it is the quietest thing I use."),
          ],
          counts: counts(2, 4, 38, 900),
        },
        now,
      ),
    ),
    entry(
      compose(
        {
          identifier: "mention-question",
          author: people.ottoline,
          age: 15 * hour,
          text: [
            text("A question from "),
            mention(people.reader),
            text(" that deserves a longer answer than office hours allows."),
          ],
          counts: counts(6, 12, 210, 5400),
        },
        now,
      ),
    ),
    entry(
      compose(
        {
          identifier: "mention-photo",
          author: people.bartholomew,
          age: 2 * day,
          text: [
            text("The cups arrived this morning. Thank you, "),
            mention(people.reader),
            text("."),
          ],
          media: [photo("notifiedcups", 1400, 1000, "Row of glazed cups on a wooden table")],
          counts: counts(4, 25, 640, 12000),
        },
        now,
      ),
    ),
  ];
}

export function sampleNextNotifications(page: number, now = Date.now()): Entry[] {
  const kinds: NotificationKind[] = ["liked", "followed", "reposted", "other"];
  return kinds.map((kind, position) =>
    notification(
      {
        identifier: `notification-page-${page}-${kind}`,
        kind,
        people:
          kind === "followed" ? [people.tess, people.remy] : kind === "other" ? [] : [people.jules],
        peopleCount: kind === "followed" ? 2 : kind === "other" ? 0 : 1,
        message:
          kind === "liked"
            ? "Jules Hart and 11 others liked your post"
            : kind === "followed"
              ? "Tess Grove and Remy Moss followed you"
              : kind === "reposted"
                ? "Jules Hart reposted your post"
                : "A new reading summary is ready for you.",
        age: (8 + page * 3 + position) * hour,
        post:
          kind === "liked" || kind === "reposted"
            ? compose(
                {
                  identifier: `notification-page-post-${page}-${kind}`,
                  author: people.reader,
                  age: (2 + page) * day,
                  text: [text("A small note on reading slowly, written in one sitting.")],
                  counts: counts(1, 3, 28, 700),
                },
                now,
              )
            : null,
      },
      now,
    ),
  );
}

export function sampleNextMentions(page: number, now = Date.now()): Entry[] {
  const authors = [people.kit, people.zoe, people.remy, people.sage];
  return authors.map((author, position) =>
    entry(
      compose(
        {
          identifier: `mention-page-${page}-${position}`,
          author,
          age: (2 + page) * day + position * hour,
          text: [
            text("A longer reply for "),
            mention(people.reader),
            text(" about the quietest parts of the reading list."),
          ],
          counts: counts(position + 1, position * 3, 40 + position * 17, 900 + page * 120),
        },
        now,
      ),
    ),
  );
}

const fullLength =
  "Spent the week rebuilding our reading list app from scratch. Fewer settings, bigger type, " +
  "no badges, no streaks. The first version tried to keep people inside it. This one tries to " +
  "let them leave once they are done reading. " +
  "Feels strange to ship so much less and be prouder of it.";

const paragraphs =
  "Three things I learned after a year of writing every morning:\n\n" +
  "1. The first sentence is never the real one. Write it anyway, then delete it.\n" +
  "2. Twenty minutes is enough. An hour is a different habit with a different cost.\n" +
  "3. Reading what you wrote the day before is where the actual work happens.\n\n" +
  "None of this is new. It just took me a year to believe it.\n\n" +
  "Tomorrow marks day 366.";

function quotedPosts(now: number): Record<"plain" | "picture" | "release", Post> {
  return {
    plain: compose(
      {
        identifier: "quoted-text",
        author: people.sage,
        age: 6 * hour,
        text: [
          text("A good tool disappears while you use it and is still there when you come back."),
        ],
        counts: counts(42, 310, 1200, 15400, 18),
      },
      now,
    ),
    picture: compose(
      {
        identifier: "quoted-photo",
        author: people.jules,
        age: 2 * day,
        text: [text("Six in the morning under the bridge. Nobody else around for an hour.")],
        media: [photo("lowtide", 1600, 1000, "A steel bridge framed by brick buildings")],
        counts: counts(8, 64, 999, 21000),
      },
      now,
    ),
    release: compose(
      {
        identifier: "quoted-release",
        author: people.remy,
        age: 26 * hour,
        text: [
          text(
            "Version 3 is out. Faster search, offline mode and a dark theme that is actually dark. ",
          ),
          link("example.org/changelog", "changelog"),
        ],
        counts: counts(120, 1200, 15400, 2100000, 96, 840),
      },
      now,
    ),
  };
}

export const sampleTranslation =
  "I shipped a tiny map app that works fully offline. The tiles live on disk, search runs locally, and the battery barely notices.";

const samplePoll: Poll = {
  choices: [
    { label: "Fix the slow path", votes: 698, share: 58, isLeading: true, isChosen: false },
    { label: "Add the feature", votes: 325, share: 27, isLeading: false, isChosen: false },
    { label: "Both, badly", votes: 181, share: 15, isLeading: false, isChosen: false },
  ],
  votes: 1204,
  isFinal: true,
  endsAt: null,
};

function timeline(now: number): Entry[] {
  const at = (draft: Draft) => compose(draft, now);
  const quoted = quotedPosts(now);
  return [
    entry(
      at({
        identifier: "just-now",
        author: people.mara,
        age: 12 * second,
        text: [text("Coffee is on. The timeline is calm today.")],
        counts: counts(0, 0, 1, 3),
      }),
    ),
    entry(
      at({
        identifier: "full-length",
        author: people.noa,
        age: 4 * minute,
        text: [text(fullLength)],
        counts: counts(12, 48, 999, 15400, 3, 61),
        isLiked: true,
        isBookmarked: true,
      }),
    ),
    entry(
      at({
        identifier: "large-card",
        author: people.noa,
        age: 6 * minute,
        text: [
          text("The best thing I read this month, about why slow software feels calm: "),
          link("example.org/essays/the-quiet-int…", "essays/the-quiet-interface"),
        ],
        preview: {
          target: `${site}/essays/the-quiet-interface`,
          domain: "example.org",
          title: "The quiet interface",
          description:
            "Why software that waits for you feels calmer than software that chases you, and how to build it.",
          image: { kind: "large", address: "https://picsum.photos/seed/quietinterface/1200/628" },
        },
        counts: counts(33, 190, 2700, 88000, 41, 920),
      }),
    ),
    entry(
      at({
        identifier: "summary-card",
        author: people.ellis,
        age: 7 * minute,
        text: [
          text("Pinned this to the fridge for the winter: "),
          link("example.org/birds/winter", "birds/winter"),
        ],
        preview: {
          target: `${site}/birds/winter`,
          domain: "example.org",
          title: "A field guide to winter birds",
          description:
            "Forty species you can spot from a kitchen window, and where they spend the cold months.",
          image: { kind: "thumbnail", address: "https://picsum.photos/seed/winterbirds/280/280" },
        },
        counts: counts(4, 12, 310, 5200),
      }),
    ),
    entry(
      at({
        identifier: "landscape",
        author: people.rowan,
        age: 9 * minute,
        text: [text("Cypress road on the way back from the coast. Worth the detour.")],
        media: [photo("valley", 1600, 900, "A farmhouse on a hill lined with cypress trees")],
        counts: counts(3, 11, 240, 4100),
        isReposted: true,
      }),
    ),
    entry(
      at({
        identifier: "emoji",
        author: people.ellis,
        age: 21 * minute,
        text: [text("First snow of the year ❄️☕️ and the cat refuses to go outside 🐈‍⬛😤")],
        counts: counts(1, 1, 1, 1),
      }),
      people.kit,
    ),
    entry(
      at({
        identifier: "paragraphs",
        author: people.sage,
        age: 38 * minute,
        text: [text(paragraphs)],
        counts: counts(64, 420, 15400, 310000, 22, 1200),
      }),
    ),
    entry(
      at({
        identifier: "accents",
        author: people.ines,
        age: 52 * minute,
        text: [
          text(
            "Finally tried the crème brûlée at the café near the station. Naïve of me to think " +
              "I would stop at one. Señora Núñez says the jalapeño version is coming back in spring.",
          ),
        ],
        counts: counts(5, 2, 87, 1900),
      }),
    ),
    entry(
      at({
        identifier: "rich-text",
        author: people.remy,
        age: 70 * minute,
        text: [
          text("Release notes for 2.4 are up: "),
          link("example.org/notes/2-4", "notes/2-4"),
          text("\n\nHuge thanks to "),
          mention(people.noa),
          text(" and "),
          mention(people.ari),
          text(" for the review, and to "),
          mention(people.tess),
          text(" for the new icons. The migration guide lives at "),
          link("docs.example.org/guides/migrat…", "guides/migrating-to-version-two-point-four"),
          text("\n\n"),
          tag("design"),
          text(" "),
          tag("typography"),
          text(" "),
          tag("release"),
        ],
        counts: counts(18, 140, 1200, 48000, 9, 230),
      }),
    ),
    entry(
      at({
        identifier: "portrait",
        author: people.tess,
        age: 2 * hour,
        text: [text("The view from the fortieth floor this morning.")],
        media: [photo("sketchbook", 1080, 1920)],
        counts: counts(2, 9, 156, 3400),
      }),
    ),
    entry(
      at({
        identifier: "video",
        author: people.ledger,
        age: 3 * hour,
        text: [text("Spring in the old town. Look up once in a while.")],
        media: [video("bloom", 1280, 720, false, 42)],
        counts: counts(1200, 15400, 120000, 2100000, 640, 5300),
      }),
    ),
    entry(
      at({
        identifier: "two-photos",
        author: people.kit,
        age: 4 * hour,
        text: [text("Same week, two very different mornings.")],
        media: [
          photo("doorbefore", 1200, 800, "A pier in rough water, in black and white"),
          photo("doorafter", 800, 1200),
        ],
        counts: counts(7, 3, 210, 5600),
      }),
    ),
    entry(
      at({
        identifier: "quote-text",
        author: people.ellis,
        age: 5 * hour,
        text: [text("This is the whole design brief, really.")],
        quote: quoted.plain,
        counts: counts(4, 12, 330, 9800, 1),
      }),
    ),
    entry(
      at({
        identifier: "three-photos",
        author: people.studio,
        age: 7 * hour,
        text: [text("Three stops on the drive north. Which one would you camp at?")],
        media: [
          photo("glazeone", 1200, 1200, "Dry grass above a calm sea"),
          photo("glazetwo", 900, 1200, "A river running over dark rocks"),
          photo("glazethree", 1600, 900),
        ],
        counts: counts(86, 54, 2300, 61000, 4, 120),
      }),
    ),
    entry(
      at({
        identifier: "looping",
        author: people.zoe,
        age: 9 * hour,
        text: [text("the first flower on the balcony this year, on repeat")],
        media: [video("looping", 480, 270, true)],
        counts: counts(30, 880, 15400, 412000, 12),
      }),
    ),
    entry(
      at({
        identifier: "media-only",
        author: people.ari,
        age: 11 * hour,
        media: [photo("mediaonly", 1200, 1200)],
        counts: counts(0, 2, 41, 760),
      }),
    ),
    entry(
      at({
        identifier: "plain-repost",
        author: people.ledger,
        age: 13 * hour,
        text: [text("Libraries in three cities will stay open until midnight during exam season.")],
        counts: counts(240, 3100, 18000, 940000, 75),
      }),
      people.mara,
    ),
    entry(
      at({
        identifier: "four-photos",
        author: people.jules,
        age: 17 * hour,
        text: [text("A long weekend in the mountains, in four frames.")],
        media: [
          photo("coastone", 1600, 1000, "A fjord between steep green cliffs"),
          photo("coasttwo", 900, 1400),
          photo("coastthree", 1200, 1200, "Sunlight through tall grass"),
          photo("coastfour", 1400, 800),
        ],
        counts: counts(19, 77, 1500, 33000, 2, 64),
      }),
    ),
    entry(
      at({
        identifier: "long-name",
        author: people.bartholomew,
        age: 22 * hour,
        text: [text("Opened the kiln to find every single cup intact. A small miracle.")],
        counts: counts(6, 14, 302, 7700),
      }),
    ),
    entry(
      at({
        identifier: "quote-photo",
        author: people.rowan,
        age: 26 * hour,
        text: [text("Saving this for the next time someone asks why I wake up early.")],
        quote: quoted.picture,
        counts: counts(2, 5, 190, 4400),
      }),
    ),
    entry(
      at({
        identifier: "repost-quote",
        author: people.kit,
        age: 30 * hour,
        text: [text("The offline mode alone is worth the update. Tested it on a long flight.")],
        quote: quoted.release,
        counts: counts(9, 40, 880, 26000, 3),
      }),
      people.noa,
    ),
    entry(
      at({
        identifier: "long-handle",
        author: people.ottoline,
        age: 2 * day,
        text: [
          text("Office hours move to Thursday this week. Bring questions, not slides. "),
          tag("teaching"),
        ],
        counts: counts(14, 22, 610, 18000),
      }),
    ),
    entry(
      at({
        identifier: "two-portraits",
        author: people.zoe,
        age: 3 * day,
        text: [text("Two things that kept me up last night.")],
        media: [
          photo("streetthen", 900, 1350, "A game controller on a desk"),
          photo("streetnow", 900, 1350, "Green northern lights over snowy hills"),
        ],
        counts: counts(51, 260, 4800, 120000, 7, 310),
      }),
    ),
    entry(
      at({
        identifier: "one-link",
        author: people.noa,
        age: 5 * day,
        text: [
          text("The best thing I read this month, about why slow software feels calm: "),
          link("example.org/essays/the-quiet-int…", "essays/the-quiet-interface"),
        ],
        counts: counts(33, 190, 2700, 88000, 41, 920),
      }),
    ),
    entry(
      at({
        identifier: "vertical-video",
        author: people.mara,
        age: 9 * day,
        text: [text("Ten seconds of pure joy at the park this morning.")],
        media: [video("vasethrow", 720, 1280, false, 130)],
        counts: counts(44, 380, 9100, 260000, 11),
      }),
    ),
    entry(
      at({
        identifier: "zero",
        author: people.tess,
        age: 18 * day,
        text: [text("Testing a new pen. Ignore me.")],
        counts: counts(0, 0, 0, 12),
      }),
    ),
    entry(
      at({
        identifier: "months",
        author: people.ines,
        age: 64 * day,
        text: [
          text("Moved to a new city. Recommendations for bakeries welcome, "),
          mention(people.mara),
          text(" already sent me a list of eleven."),
        ],
        counts: counts(73, 4, 520, 14000),
      }),
    ),
    entry(
      at({
        identifier: "half-year",
        author: people.bartholomew,
        age: 190 * day,
        text: [text("Studio is closed for the summer. Gone looking at the sky for a while.")],
        media: [photo("studiodoor", 1200, 900, "A person looking up at a pale sky")],
        counts: counts(2, 1, 98, 2600),
      }),
    ),
    entry(
      at({
        identifier: "poll-sprint",
        author: people.noa,
        age: 26 * hour,
        text: [text("One sprint left. What do we do with it?")],
        poll: samplePoll,
        counts: counts(88, 20, 310, 41000),
      }),
    ),
    entry(
      at({
        identifier: "sensitive-ridge",
        author: people.odile,
        age: 61 * minute,
        text: [text("Night shoot from the north ridge.")],
        media: [photo("nightridge", 1600, 900, "A dark ridge under a clouded moon")],
        isSensitive: true,
        counts: counts(5, 18, 230, 7000),
      }),
    ),
    entry(
      at({
        identifier: "lost-quote",
        author: people.ines,
        age: 6 * hour,
        text: [text("This aged well.")],
        isQuoteUnavailable: true,
        counts: counts(2, 1, 40, 1000),
      }),
    ),
    entry(
      at({
        identifier: "another-language",
        author: people.zoe,
        age: 2 * hour,
        text: [
          text(
            "Hoy aprendí que la mitad de los bugs de rendimiento son trabajo que nadie pidió. La otra mitad también.",
          ),
        ],
        language: "Spanish",
        counts: counts(31, 120, 2200, 44000),
      }),
    ),
    entry(
      at({
        identifier: "last-year",
        author: people.ellis,
        age: 400 * day,
        text: [text("Starting a small notebook of things that went right today. Day one: this.")],
        counts: counts(1, 0, 27, null),
      }),
    ),
    entry(
      at({
        identifier: "older",
        author: people.remy,
        age: 520 * day,
        text: [text("Hello. Setting up this account to share release notes and the odd sketch.")],
        counts: counts(999, 1200, 15400, null, 30),
      }),
    ),
  ];
}

const sampleFilterTally: FilterTally = {
  total: 546,
  counts: [
    { rule: "ads", count: 412 },
    { rule: "bait", count: 96 },
    { rule: "words", count: 38 },
  ],
};

function filtered(now: number): Filtered[] {
  const at = (draft: Draft) => compose(draft, now);
  return [
    {
      entry: entry(
        at({
          identifier: "promoted",
          author: people.quillmark,
          age: 2 * hour,
          text: [text("The calmest notebook you will ever own. Shop the winter collection.")],
          media: [photo("notebook", 1200, 800, "A linen notebook on a wooden desk")],
          counts: counts(4, 12, 230, null),
        }),
        null,
        true,
      ),
      reason: { kind: "promoted" },
    },
    {
      entry: entry(
        at({
          identifier: "bait-like",
          author: people.drift,
          age: 3 * hour,
          text: [text("Like if you still read the whole post before replying. Be honest.")],
          counts: counts(2100, 8400, 64000, 1900000),
        }),
      ),
      reason: { kind: "bait", phrase: "like if you" },
    },
    {
      entry: entry(
        at({
          identifier: "bait-nobody",
          author: people.drift,
          age: 8 * hour,
          text: [text("Nobody is talking about how much time a quiet morning gives back.")],
          counts: counts(310, 920, 7200, 240000),
        }),
      ),
      reason: { kind: "bait", phrase: "nobody is talking about" },
    },
    {
      entry: entry(
        at({
          identifier: "word-giveaway",
          author: people.orbit,
          age: 10 * hour,
          text: [text("Huge giveaway this weekend. Follow and reply with your favorite color.")],
          counts: counts(5400, 3200, 4100, 820000),
        }),
      ),
      reason: { kind: "word", word: "giveaway", source: "basalt" },
    },
  ];
}

type Branch = { post: Post; replies: Branch[] };

const deepestLevel = 4;

function branch(post: Post, ...replies: Branch[]): Branch {
  return { post, replies };
}

function threaded(chain: readonly Post[], branches: readonly Branch[]): Entry[] {
  const focal = chain.at(-1);
  if (!focal) return [];
  type Row = {
    post: Post;
    parent: string | null;
    rails: boolean[];
    replies: number;
    hasMore: boolean;
  };
  const rows: Row[] = chain.map((post, position) => ({
    post,
    parent: chain[position - 1]?.identifier ?? null,
    rails: [],
    replies: 0,
    hasMore: false,
  }));
  const focalRow = rows[rows.length - 1];
  const place = (reply: Branch, parent: string, rails: boolean[]): number => {
    const isCut = reply.replies.length > 1 && rails.length >= deepestLevel;
    const row: Row = {
      post: reply.post,
      parent,
      rails,
      replies: 0,
      hasMore: isCut || reply.post.counts.replies > reply.replies.length,
    };
    rows.push(row);
    if (!isCut)
      reply.replies.forEach((child, position) => {
        const below =
          reply.replies.length > 1 ? [...rails, position < reply.replies.length - 1] : rails;
        row.replies += place(child, reply.post.identifier, below);
      });
    return row.replies + 1;
  };
  const total = branches.reduce((sum, reply) => sum + place(reply, focal.identifier, []), 0);
  if (focalRow) focalRow.replies = total;
  return rows.map((row, position) => {
    const above = rows[position - 1];
    const isFocal = row === focalRow;
    return entry(row.post, null, false, {
      hasLineAbove:
        above !== undefined &&
        above !== focalRow &&
        above.post.identifier === row.parent &&
        above.rails.length === row.rails.length,
      hasLineBelow: !isFocal && rows[position + 1]?.parent === row.post.identifier,
      isFocal,
      rails: row.rails,
      parent: row.parent,
      ordinal: position + 1,
      replies: row.replies,
      isCollapsed: false,
      hasMore: row.hasMore,
    });
  });
}

function without(branches: readonly Branch[], identifier: string): Branch[] {
  return branches
    .filter((candidate) => candidate.post.identifier !== identifier)
    .map((candidate) => ({ ...candidate, replies: without(candidate.replies, identifier) }));
}

function conversation(identifier: string, now: number): Entry[] {
  const at = (draft: Draft) => compose(draft, now);
  if (identifier === "just-now") {
    const focal = timeline(now)[0];
    if (!focal || focal.kind !== "post") return [];
    const passages = [
      "A little space between things changes how they feel. I started leaving the morning open, with nothing to catch up on.",
      "The first thing I noticed was the light. It moves across the desk slowly, and the room has a different shape every hour.",
      "A notebook helps. Not a list of things to finish, just somewhere to put the small details before they disappear.",
      "There is no trick to it. Make room, pay attention, and let the quiet be enough.",
    ];
    const chapters = passages.map((passage, position) =>
      at({
        identifier: `article-${position + 2}`,
        author: focal.post.author,
        age: 11 * second - position * second,
        text: [text(passage)],
        counts: counts(position < passages.length - 1 ? 1 : 0, 0, 0, 0),
        ...(position === 1
          ? { media: [photo("reading", 1200, 800, "A quiet reading space")] }
          : {}),
        ...(position === 2 ? { quote: quotedPosts(now).plain } : {}),
      }),
    );
    const chain = chapters.reduceRight<Branch[]>(
      (replies, chapter) => [branch(chapter, ...replies)],
      [],
    );
    return threaded([focal.post], chain);
  }
  const ancestor = at({
    identifier: "post-ancestor",
    author: people.ellis,
    age: 3 * day,
    text: [text("What is one small thing that made your week better? Pictures welcome.")],
    counts: counts(1, 1, 12, 340),
  });
  const candidates = [
    ...timeline(now),
    entry(ancestor),
    ...sampleMoreReplies(1, now),
    ...sampleMoreReplies(2, now),
  ];
  const focal = candidates
    .flatMap((candidate) =>
      candidate.kind === "post"
        ? [candidate.post, ...(candidate.post.quote ? [candidate.post.quote] : [])]
        : [],
    )
    .find((post) => post.identifier === identifier);
  const span = focal ? Math.max(now - Date.parse(focal.createdAt), minute) : 3 * day;
  let sequence = 0;
  const reply = (author: Author, value: string, replies = 0) => {
    sequence += 1;
    return at({
      identifier: `post-reply-${sequence}`,
      author,
      age: Math.round(span * (1 - sequence / 18)),
      text: [text(value)],
      counts: counts(replies, sequence % 3, 4 + sequence * 3, 200 + sequence * 40),
    });
  };
  const author = focal?.author ?? people.ellis;
  const branches = [
    branch(
      reply(author, "A few people asked, so here are the details in one place.", 1),
      branch(
        reply(
          author,
          "Short version: start early, go slowly, and stop whenever something looks interesting.",
        ),
      ),
    ),
    branch(
      reply(people.noa, "This is exactly the kind of thing I come here for.", 2),
      branch(reply(people.kit, "Same. A nice break from everything else today.")),
      branch(
        reply(people.sage, "Agreed, though I would love to know how long it took.", 2),
        branch(reply(author, "Most of a day, with plenty of breaks.")),
        branch(
          reply(people.tess, "Worth it either way. The small details are what make it.", 2),
          branch(
            reply(people.jules, "The details are always the best part.", 1),
            branch(reply(people.mara, "Every single time.")),
          ),
          branch(
            reply(people.ari, "Counting the hours misses the point a little.", 2),
            branch(
              reply(people.remy, "Fair, but some of us plan whole weekends around these.", 2),
              branch(reply(people.zoe, "Guilty. The list is already long.")),
              branch(reply(people.rowan, "Mine too, and it only grows.")),
            ),
            branch(reply(people.ottoline, "Taking notes for the next free weekend.")),
          ),
        ),
      ),
    ),
    branch(reply(people.ines, "Saving this for later. The comments are half the fun.", 6)),
    branch(
      reply(people.rowan, "Does this still work once the weather turns?", 1),
      branch(reply(people.ellis, "It does, just bring a warmer coat and a thermos.")),
    ),
  ];
  if (!focal) return [];
  const chain = ancestor.identifier === identifier ? [ancestor] : [ancestor, focal];
  return threaded(chain, without(branches, identifier));
}

const pageTexts = [
  "Rearranged the bookshelf by color. Already regretting it.",
  "The bakery on the corner started opening at six. Dangerous.",
  "Woke up early for this one. No regrets.",
  "Small reminder that the default settings are a design decision too.",
  "Walked past the old cinema. It is a climbing gym now.",
  "Two hours of debugging, one missing comma.",
];

const pageAuthors = [people.kit, people.sage, people.ari, people.noa, people.jules, people.tess];

const arrivalTexts = [
  "Just posted this from the road. Signal is better than expected.",
  "The light this morning was worth the early start.",
  "New notes are up. Same place, a little quieter this time.",
];

const arrivalAuthors = [people.mara, people.rowan, people.sage];

export function sampleReply(body: string, sequence: number, now = Date.now()): Entry {
  return entry(
    compose(
      {
        identifier: `reply-${sequence}`,
        author: people.mara,
        age: 0,
        text: [text(body)],
        counts: counts(0, 0, 0, 0),
      },
      now,
    ),
  );
}

export function sampleArrivals(sequence: number, now = Date.now()): Entry[] {
  return arrivalTexts.map((value, position) =>
    entry(
      compose(
        {
          identifier: `arrival-${sequence}-${position}`,
          author: arrivalAuthors[position] ?? people.mara,
          age: 5 * second + position * 40 * second,
          text: [text(value)],
          counts: counts(position, position * 3, 4 + position * 11, null),
        },
        now,
      ),
    ),
  );
}

const savedPages = 2;

function asSaved(item: Entry): Entry {
  return item.kind === "post" ? { ...item, post: { ...item.post, isBookmarked: true } } : item;
}

export function sampleNextPage(surface: Surface, page: number, now = Date.now()): Entry[] {
  if (surface.kind === "bookmarks" && page > savedPages) return [];
  if (surface.kind === "search" && surface.tab === "people")
    return samplePeople.map((draft) => {
      const suffix = `_page${page}`;
      return personEntry({
        ...draft,
        author: {
          ...draft.author,
          identifier: draft.author.identifier + suffix,
          handle: draft.author.handle + suffix,
        },
      });
    });
  const entries = pageTexts.map((value, position) =>
    entry(
      compose(
        {
          identifier: `page-${page}-${position}`,
          author: pageAuthors[position] ?? people.mara,
          age: (540 + page * 20 + position * 3) * day,
          text: [text(value)],
          media: position === 2 ? [photo(`page${page}`, 1600, 1000)] : [],
          counts: counts(position, position * 4, 60 + position * 37, null),
        },
        now,
      ),
    ),
  );
  if (surface.kind === "bookmarks") return entries.map(asSaved);
  return surface.kind === "search" && surface.tab === "media"
    ? entries.filter((item) => item.kind === "post" && item.post.media.length > 0)
    : entries;
}

const sampleLists: List[] = [
  {
    identifier: "1960000000000000001",
    name: "Field notes",
    description: "People who write about the small parts of making software.",
    banner: "https://picsum.photos/seed/fieldnotes/900/300",
    members: 45,
    followers: 1100,
    memberSummary: "45 members",
    followerSummary: "1.1K followers",
    memberAvatars: [],
    owner: { name: "Mara Vale", handle: "maravale", avatar: "https://i.pravatar.cc/96?img=5" },
    isPrivate: false,
  },
  {
    identifier: "1960000000000000002",
    name: "Slow web",
    description: null,
    banner: "https://picsum.photos/seed/slowweb/900/300",
    members: 12,
    followers: 340,
    memberSummary: "12 members",
    followerSummary: "340 followers",
    memberAvatars: [],
    owner: { name: "Noa Wells", handle: "noawells", avatar: "https://i.pravatar.cc/96?img=32" },
    isPrivate: false,
  },
  {
    identifier: "1960000000000000003",
    name: "Close friends",
    description: "A small circle for the long letters.",
    banner: null,
    members: 8,
    followers: null,
    memberSummary: "8 members",
    followerSummary: null,
    memberAvatars: [],
    owner: { name: "Ellis Reed", handle: "ellisreed", avatar: null },
    isPrivate: true,
  },
];

function listEntries(): Entry[] {
  return sampleLists.map((list, position) => ({
    kind: "list",
    identifier: `list-${list.identifier}`,
    list,
    section: position < 2 ? "Discover new Lists" : "Your Lists",
  }));
}

export function sampleHeader(surface: Surface): Header | null {
  if (surface.kind === "profile") return { kind: "profile", ...sampleProfile(surface.handle) };
  if (surface.kind !== "list") return null;
  const list =
    sampleLists.find((candidate) => candidate.identifier === surface.identifier) ?? sampleLists[0];
  return list ? { kind: "list", ...list } : null;
}

function surfaceSeed(surface: Surface): number {
  return [...surfaceKey(surface)].reduce((total, character) => total + character.charCodeAt(0), 0);
}

type PersonDraft = {
  author: Author;
  bio: string;
  followers: number;
  following: number;
  isFollowed: boolean;
  isFollowingReader: boolean;
  location?: string;
  hasBanner?: boolean;
};

const samplePeople: readonly PersonDraft[] = [
  {
    author: people.mara,
    bio: "Quiet software, long walks and a kettle that is always on.",
    followers: 18400,
    following: 312,
    isFollowed: true,
    isFollowingReader: true,
    location: "Lisbon, Portugal",
    hasBanner: true,
  },
  {
    author: people.ellis,
    bio: "Writing about calm interfaces and the craft of small tools, one page a day.",
    followers: 920,
    following: 187,
    isFollowed: false,
    isFollowingReader: false,
  },
  {
    author: people.noa,
    bio: "Designer. I make things that wait for you instead of the other way around.",
    followers: 43100,
    following: 96,
    isFollowed: true,
    isFollowingReader: true,
    location: "Copenhagen",
  },
  {
    author: people.ines,
    bio: "Maps, cafés and morning light. Mostly cafés.",
    followers: 5400,
    following: 410,
    isFollowed: false,
    isFollowingReader: false,
  },
  {
    author: people.remy,
    bio: "Release notes for a small reading app. No streaks, no badges, no noise.",
    followers: 12700,
    following: 58,
    isFollowed: true,
    isFollowingReader: false,
  },
  {
    author: people.sage,
    bio: "Notes on writing every morning, posted in the evening.",
    followers: 2310,
    following: 233,
    isFollowed: false,
    isFollowingReader: true,
  },
  {
    author: people.tess,
    bio: "Photographs of the city from very high up.",
    followers: 762,
    following: 140,
    isFollowed: false,
    isFollowingReader: false,
  },
  {
    author: people.bartholomew,
    bio: "Slow ceramics and slower mornings. The kiln is patient.",
    followers: 330,
    following: 75,
    isFollowed: false,
    isFollowingReader: false,
  },
];

export function samplePersonPermalink(handle: string): string {
  return `${site}/${handle}`;
}

function personOf(draft: PersonDraft): Person {
  return {
    identifier: draft.author.identifier,
    name: draft.author.name,
    handle: draft.author.handle,
    permalink: samplePersonPermalink(draft.author.handle),
    avatar: draft.author.avatar,
    bio: [text(draft.bio)],
    isVerified: draft.author.isVerified,
    followers: draft.followers,
    isFollowed: draft.isFollowed,
    followsReader: draft.isFollowingReader,
  };
}

function personEntry(draft: PersonDraft): Entry {
  return {
    kind: "person",
    identifier: `person-${draft.author.handle}`,
    person: personOf(draft),
  };
}

export function sampleKnownPeople(): readonly Person[] {
  return samplePeople.map(personOf);
}

export function samplePortrait(handle: string): Portrait | null {
  const author = Object.values(people).find(
    (candidate) => candidate.handle.toLowerCase() === handle.toLowerCase(),
  );
  if (!author) return null;
  const draft = samplePeople.find((candidate) => candidate.author === author);
  return {
    ...author,
    banner: draft?.hasBanner ? `https://picsum.photos/seed/${author.handle}-banner/1500/500` : null,
    bio: draft ? [text(draft.bio)] : [],
    location: draft?.location ?? null,
    followers: draft?.followers ?? null,
    following: draft?.following ?? null,
    isFollowingReader: draft?.isFollowingReader ?? null,
  };
}

const sampleTrends: Trend[] = [
  { name: "#slowweb", context: "Trending in Example", postCount: "18.2K posts", query: "#slowweb" },
  {
    name: "Paper Lanterns",
    context: "Arts · Trending",
    postCount: "94K posts",
    query: '"Paper Lanterns"',
  },
  { name: "$TEA", context: "Business · Trending", postCount: "6,104 posts", query: "$TEA" },
  { name: "Morning Fog", context: null, postCount: "41K posts", query: "Morning Fog" },
  {
    name: "Quiet Software",
    context: "Technology · Trending",
    postCount: "2,880 posts",
    query: "Quiet Software",
  },
  {
    name: "#FieldNotes",
    context: "Trending in Example",
    postCount: "120K posts",
    query: "#FieldNotes",
  },
  { name: "Old Town", context: "Travel · Trending", postCount: null, query: "Old Town" },
  {
    name: "Second Breakfast",
    context: "Food · Trending",
    postCount: "12.6K posts",
    query: "Second Breakfast",
  },
];
function ownerOf(handle: string): Author {
  return Object.values(people).find((candidate) => candidate.handle === handle) ?? people.mara;
}

function sampleProfile(handle: string): Profile {
  const owner = ownerOf(handle);
  return {
    identifier: owner.identifier,
    name: owner.name,
    handle: owner.handle,
    permalink: `${site}/${owner.handle}`,
    avatar: owner.avatar,
    banner: `https://picsum.photos/seed/${owner.handle}-banner/1500/500`,
    bio: [
      text("Notes on slow software, long walks and the occasional loaf. Writing at "),
      link("example.org/notes", "notes"),
      text(" and always glad to hear from "),
      mention(people.noa),
      text("."),
    ],
    location: "Harbor Town",
    website: { label: "example.org", target: "https://example.org" },
    joinedAt: "2018-10-10T20:19:24Z",
    followers: 2604,
    following: 422,
    posts: 4044,
    mediaPosts: 218,
    isVerified: owner.isVerified,
    isProtected: false,
    isFollowedByReader: true,
    isFollowingReader: true,
  };
}

export function sampleEntries(surface: Surface, now = Date.now()): Entry[] {
  if (surface.kind === "lists") return listEntries();
  if (surface.kind === "search" && surface.tab === "people") return samplePeople.map(personEntry);
  if (surface.kind === "post") return conversation(surface.identifier, now);
  if (surface.kind === "notifications")
    return surface.tab === "mentions" ? sampleMentions(now) : sampleNotifications(now);
  const entries = timeline(now);
  if (surface.kind === "search" && surface.tab === "media")
    return entries.filter((item) => item.kind === "post" && item.post.media.length > 0);
  if (surface.kind === "home" && surface.tab === "forYou") return entries;
  const offset = surfaceSeed(surface) % entries.length;
  const rotated = [...entries.slice(offset), ...entries.slice(0, offset)].filter(
    (_, position) => position % 3 !== 2,
  );
  if (surface.kind === "profile" && surface.tab === "posts") {
    const pinned = entry(
      compose(
        {
          identifier: `pinned-${surface.handle}`,
          author: ownerOf(surface.handle),
          age: 14 * day,
          text: [text("Start here: the posts I keep coming back to.")],
          counts: counts(12, 40, 260, 9800),
        },
        now,
      ),
      null,
      false,
      null,
      true,
    );
    return [pinned, ...rotated];
  }
  if (surface.kind === "bookmarks") return rotated.map(asSaved);
  return rotated;
}

const replyTexts = [
  "Same one here. Mine has a waterproof cover.",
  "The illustrations are the reason I keep it.",
  "Checked the pocket guide against mine, it is the same edition.",
  "I lent mine to a friend and never got it back.",
];

const replyAuthors = [people.rowan, people.jules, people.tess, people.ines];

export function sampleMoreReplies(page: number, now = Date.now()): Entry[] {
  const start = (page - 1) * 2;
  return replyTexts.slice(start, start + 2).map((value, position) =>
    entry(
      compose(
        {
          identifier: `post-more-${page}-${position}`,
          author: replyAuthors[start + position] ?? people.rowan,
          age: (page * 6 + position * 2) * minute,
          text: [text(value)],
          counts: counts(0, position * 2, 20 + position * 9, 500 + position * 120),
        },
        now,
      ),
    ),
  );
}

export function placeVisit(visit: Visit): Pick<VisitEntry, "identifier" | "surface"> {
  switch (visit.kind) {
    case "post":
    case "article":
      return {
        identifier: `visit-post-${visit.post.identifier}`,
        surface: { kind: "post", identifier: visit.post.identifier },
      };
    case "profile": {
      const handle = visit.author.handle.toLowerCase();
      return {
        identifier: `visit-profile-${handle}`,
        surface: { kind: "profile", handle, tab: "posts" },
      };
    }
    case "search":
      return {
        identifier: `visit-search-${visit.query.toLowerCase()}`,
        surface: { kind: "search", query: visit.query, tab: "top" },
      };
  }
}

export function sampleVisits(now = Date.now()): VisitEntry[] {
  const posts = new Map(
    timeline(now).flatMap((item) =>
      item.kind === "post" ? [[item.post.identifier, item.post] as const] : [],
    ),
  );
  const post = (identifier: string) => {
    const found = posts.get(identifier);
    if (!found) throw new Error(`The sample post ${identifier} is missing`);
    return found;
  };
  const visits: [Visit, number][] = [
    [{ kind: "search", query: "slow software" }, 6 * minute],
    [{ kind: "article", post: post("just-now"), parts: 5 }, 25 * minute],
    [{ kind: "profile", author: people.noa }, 70 * minute],
    [{ kind: "post", post: post("landscape") }, 2 * hour],
    [{ kind: "post", post: post("full-length") }, day + 2 * hour],
    [{ kind: "search", query: "ceramics" }, day + 3 * hour],
    [{ kind: "profile", author: people.mara }, day + 5 * hour],
    [{ kind: "post", post: post("paragraphs") }, 3 * day],
    [{ kind: "search", query: "sourdough starter" }, 5 * day],
  ];
  return visits.map(([visit, age]) => ({
    ...placeVisit(visit),
    visitedAt: new Date(now - age).toISOString(),
    visit,
  }));
}

type MissedDraft = Draft & { repostedBy?: Author; replyTo?: string };

function missedEntry(draft: MissedDraft, now: number): PostEntry {
  const post = compose(draft, now);
  return {
    identifier: draft.repostedBy
      ? `missed-${post.identifier}-by-${draft.repostedBy.handle}`
      : `missed-${post.identifier}`,
    post,
    ...(draft.replyTo ? { replyTo: draft.replyTo } : {}),
    repostedBy: draft.repostedBy ?? null,
    isPromoted: false,
    isPinned: false,
    line: null,
  };
}

export function sampleMissed(now = Date.now()): PostEntry[] {
  const drafts: MissedDraft[] = [
    {
      identifier: "onboarding",
      author: people.mara,
      age: 2 * hour,
      text: [text("Shipped the new onboarding today. Three weeks of small fixes, one big sigh.")],
      counts: counts(48, 120, 2100, 51000, 9, 140),
    },
    {
      identifier: "weekend-reading",
      author: people.mara,
      age: 3 * hour,
      text: [text("Reading list for the weekend: "), link("example.org/reading", "reading")],
      counts: counts(6, 30, 410, 9000, 2, 220),
    },
    {
      identifier: "studio-light",
      author: people.mara,
      age: 5 * hour,
      text: [text("Studio light at five in the afternoon.")],
      media: [photo("studio", 1600, 1000, "Warm light across a wooden desk")],
      counts: counts(4, 12, 380, 7000),
    },
    {
      identifier: "bus-driver",
      author: people.mara,
      age: 7 * hour,
      text: [text("Small thing: the bus driver waited for me today.")],
      counts: counts(2, 0, 45, 900),
    },
    {
      identifier: "single-number",
      author: people.noa,
      age: 90 * minute,
      text: [text("Most dashboards should be a single number and one honest sentence.")],
      counts: counts(310, 40, 900, 88000, 85, 60),
    },
    {
      identifier: "faster-build",
      author: people.noa,
      age: 4 * hour,
      text: [
        text("How our build got three times faster, step by step: "),
        link("example.org/build", "build"),
      ],
      counts: counts(22, 140, 1300, 41000, 18, 600),
    },
    {
      identifier: "one-tool",
      author: people.sage,
      age: 2 * hour,
      text: [text("Designers: if you could keep only one tool, which one would it be?")],
      counts: counts(180, 9, 240, 30000, 14, 8),
    },
    {
      identifier: "tomatoes",
      author: people.sage,
      age: 6 * hour,
      text: [text("Garden update: the tomatoes survived the storm.")],
      media: [photo("tomatoes", 1200, 1200, "Tomato plants tied to wooden stakes")],
      counts: counts(8, 3, 160, 3000),
    },
    {
      identifier: "harbor-fog",
      author: people.kit,
      age: 80 * minute,
      text: [text("Fog rolling into the harbor, sped up a little.")],
      media: [video("harbor", 1280, 720, true, 9)],
      counts: counts(14, 60, 820, 24000),
    },
    {
      identifier: "release-notes",
      author: people.remy,
      repostedBy: people.kit,
      age: 3 * hour,
      text: [text("Release 2.5 notes are up: "), link("example.org/notes/2-5", "notes/2-5")],
      counts: counts(30, 90, 700, 19000, 6, 120),
    },
    {
      identifier: "tests-first",
      author: people.ellis,
      age: 100 * minute,
      text: [text("Does writing tests first make your interfaces smaller, or is it just me?")],
      counts: counts(95, 11, 300, 12000, 12, 20),
    },
    {
      identifier: "pantry",
      author: people.ellis,
      age: 8 * hour,
      text: [text("The cat learned to open the pantry. Please send help.")],
      media: [photo("pantry", 1200, 900, "A cat sitting inside an open pantry")],
      counts: counts(26, 40, 1900, 33000),
    },
    {
      identifier: "slow-software",
      author: people.ari,
      age: 5 * hour,
      text: [
        text("New essay: slow software for fast people. "),
        link("example.org/essays/slow", "essays/slow"),
      ],
      counts: counts(12, 70, 640, 15000, 9, 410),
    },
    {
      identifier: "type-systems",
      author: people.ari,
      replyTo: "tests-first",
      age: 95 * minute,
      text: [text("Agreed, and the same goes for type systems.")],
      counts: counts(3, 1, 60, 2000),
    },
    {
      identifier: "mountain-pass",
      author: people.rowan,
      age: 3 * hour,
      text: [text("Over the pass this morning. 1,400 meters of climbing, no regrets.")],
      media: [photo("pass", 1600, 900, "A road winding over a mountain pass")],
      counts: counts(18, 22, 1100, 21000),
    },
    {
      identifier: "bakeries",
      author: people.rowan,
      age: 9 * hour,
      text: [
        text("A map of every bakery I tried this year: "),
        link("example.org/bakeries", "bakeries"),
      ],
      counts: counts(9, 35, 520, 11000, 3, 300),
    },
    {
      identifier: "cello",
      author: people.tess,
      age: 4 * hour,
      text: [text("Started the cello at 38. Day twelve: the neighbors are being very kind.")],
      counts: counts(40, 18, 1400, 26000, 4, 30),
    },
    {
      identifier: "borrow-checker",
      author: people.jules,
      age: 70 * minute,
      text: [
        text("The new Rust release has the friendliest compiler messages yet "),
        link("example.org/rust", "rust"),
      ],
      counts: counts(16, 50, 480, 14000, 5, 90),
    },
    {
      identifier: "hiring",
      author: people.jules,
      age: 6 * hour,
      text: [text("Hiring a frontend engineer who cares about smooth scrolling. Remote friendly.")],
      counts: counts(7, 44, 210, 9000),
    },
    {
      identifier: "olive-cake",
      author: people.ines,
      age: 5 * hour,
      text: [text("Lemon and olive oil cake, no mixer needed. Recipe in the photo.")],
      media: [photo("cake", 1200, 1500, "A lemon cake on a ceramic plate")],
      counts: counts(21, 66, 1700, 30000, 2, 900),
    },
    {
      identifier: "aurora",
      author: people.zoe,
      age: 10 * hour,
      text: [text("The aurora was visible from the city last night.")],
      media: [photo("aurora", 1600, 1000, "Green aurora over city rooftops")],
      counts: counts(60, 400, 5200, 140000, 20, 800),
    },
    {
      identifier: "written-standups",
      author: people.wren,
      age: 150 * minute,
      text: [
        text("We moved standups to writing only. Six months later: fewer meetings, better notes."),
      ],
      counts: counts(140, 60, 1200, 47000, 30, 400),
    },
    {
      identifier: "type-conference",
      author: people.odile,
      age: 7 * hour,
      text: [
        text("My notes from the typography conference: "),
        link("example.org/type-notes", "type-notes"),
      ],
      counts: counts(11, 48, 530, 12000, 4, 380),
    },
    {
      identifier: "porting-game",
      author: people.pax,
      age: 4 * hour,
      text: [text("Learning Rust by porting a small game. The compiler is a patient teacher.")],
      counts: counts(19, 8, 260, 6000, 3, 40),
    },
  ];
  return drafts.map((draft) => missedEntry(draft, now));
}

export const sampleCounters: DayCounters = {
  readingMinutes: 134,
  postsRead: 186,
  filtered: 67,
  saved: 9,
};

export const sampleAccounts: readonly AccountSummary[] = [
  {
    account: {
      identifier: "first",
      handle: people.mara.handle,
      name: people.mara.name,
      avatar: people.mara.avatar,
    },
    unread: 3,
    isActive: true,
  },
  {
    account: {
      identifier: "second",
      handle: people.studio.handle,
      name: people.studio.name,
      avatar: people.studio.avatar,
    },
    unread: 4,
    isActive: false,
  },
];

function sampleTray(now = Date.now()): Tray {
  return {
    notifications: sampleEntries(
      { kind: "notifications", tab: "all", mentions: { kind: "everyone" } },
      now,
    )
      .filter((listed) => listed.kind === "notification")
      .slice(0, 3)
      .map(({ notification: listed }) => ({
        identifier: listed.identifier,
        kind: listed.kind,
        message: listed.message,
        names: listed.people.map((author) => author.name),
        createdAt: listed.createdAt,
        isUnread: listed.isUnread,
      })),
    newPosts: 12,
    missed: 86,
    pausedUntil: null,
  };
}

function sampleLongTimeline(length: number, now = Date.now()): Entry[] {
  const seed = timeline(now);
  const entries: Entry[] = [];
  for (let position = 0; entries.length < length; position += 1) {
    const original = seed[position % seed.length];
    if (original === undefined) break;
    const round = Math.floor(position / seed.length);
    entries.push(
      round === 0
        ? original
        : original.kind === "post"
          ? {
              ...original,
              identifier: `${original.identifier}-round-${round}`,
              post: { ...original.post, identifier: `${original.post.identifier}-round-${round}` },
            }
          : { ...original, identifier: `${original.identifier}-round-${round}` },
    );
  }
  return entries;
}

export function sampleSnapshot(now = Date.now(), length = 0): Snapshot {
  return {
    session: "signedIn",
    connection: "online",
    surface: { kind: "home", tab: "forYou" },
    header: null,
    viewer: "maravale",
    restorePosition: null,
    leftOff: null,
    caughtUp: null,
    missed: null,
    digest: null,
    preferences: {
      theme: "dark",
      accent: "blue",
      font: "jakarta",
      codeFont: "jetbrains",
      textSize: "medium",
      disabledPlugins: ["bridge", "inspector", "assistant"],
      hiddenPosts: [],
      muted: [],
      filters: {
        enabled: ["ads", "bait", "words"],
        words: ["giveaway", "airdrop"],
        isShownInline: false,
      },
      isOnboarded: true,
      isHistoryPaused: false,
      forYouReading: { positions: [], seen: null },
      followingReading: { positions: [], seen: null },
      digest: {
        accounts: ["maravale"],
        keywords: ["rust"],
        isEngagementWeighted: true,
        areRepostsDemoted: false,
        areRepliesDemoted: false,
        authorLimit: 3,
      },
      caughtUpAt: new Date(now - 3 * hour).toISOString(),
      layout: {
        isSidebarCollapsed: true,
        width: "comfortable",
        density: "comfortable",
        isContextOpen: false,
        isFocusMode: false,
        isReadingPositionRemembered: true,
        arrangement: "single",
        columns: [
          { kind: "home", tab: "forYou" },
          { kind: "notifications", tab: "all", mentions: { kind: "everyone" } },
        ],
      },
      assistant: {
        provider: "local",
        localAddress: "http://127.0.0.1:11434/v1",
        localModel: "",
        remoteAddress: "https://openrouter.ai/api/v1",
        remoteModel: "",
        language: "English",
      },
      assistantConsent: null,
    },
    feed: {
      status: "ready",
      entries: length > 0 ? sampleLongTimeline(length, now) : timeline(now),
      filtered: filtered(now),
    },
    thread: null,
    trends: sampleTrends,
    trendsUpdatedAt: Math.floor(Date.now() / 1000),
    pending: [],
    notice: null,
    outgoing: [],
    kept: [],
    savedAt: Math.floor(now / 1000),
    savedPosts: null,
    unreadNotifications: 3,
    filteredThisWeek: sampleFilterTally,
    translations: [],
    accounts: [...sampleAccounts],
    tray: sampleTray(now),
  };
}
