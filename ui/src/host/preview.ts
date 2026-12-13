import {
  digestEntries,
  isSameSurface,
  surfaceKey,
  type Action,
  type CaughtUp,
  type Digest,
  type Entry,
  type Feed,
  type FilterRule,
  type FindRange,
  type FontCatalog,
  type FontChoice,
  type Person,
  type Post,
  type PostEntry,
  type PostIdentifier,
  type Position,
  type Preferences,
  type Connection,
  type Session,
  type Snapshot,
  type Surface,
  type Visit,
  type VisitEntry,
} from "@basalt/sdk";
import { normalizedRules, sampleDigest } from "../preview/digest";
import {
  sampleArrivals,
  sampleCounters,
  sampleEntries,
  sampleHeader,
  sampleMissed,
  sampleMoreReplies,
  sampleNextMentions,
  sampleNextNotifications,
  sampleNextPage,
  samplePersonPermalink,
  sampleKnownPeople,
  samplePortrait,
  sampleReply,
  sampleSnapshot,
  sampleTranslation,
  sampleVisits,
  placeVisit,
} from "../preview/snapshot";
import { plainText } from "@/timeline/text";
import { isUnreadable, sampleArticle } from "../preview/article";
import { createPreviewAssistant } from "../preview/assistant";
import { createWarmer } from "../preview/warm";
import type { Transport } from "./transport";

function foundRanges(text: string, needle: string): FindRange[] {
  const haystack = text.toLowerCase();
  const found: FindRange[] = [];
  for (
    let at = haystack.indexOf(needle);
    at >= 0;
    at = haystack.indexOf(needle, at + needle.length)
  )
    found.push({ start: at, end: at + needle.length });
  return found;
}

function writtenBy(entries: readonly Entry[], surface: Surface): Entry[] {
  const handle =
    surface.kind === "notifications" && surface.tab === "mentions"
      ? (surface.mentions.kind === "author" ? surface.mentions.handle : "").toLowerCase()
      : "";
  if (handle === "") return [...entries];
  return entries.filter((entry) =>
    entry.kind === "post"
      ? entry.post.author.handle.toLowerCase() === handle
      : entry.kind === "notification"
        ? entry.notification.people.some((author) => author.handle.toLowerCase() === handle)
        : false,
  );
}

function boundary(surface: Surface, feed: Feed, since: string | null): CaughtUp | null {
  if (surface.kind !== "home" || since === null) return null;
  const index = feed.entries.findIndex(
    (entry) => entry.kind === "post" && entry.post.createdAt <= since,
  );
  const edge = index < 0 ? undefined : feed.entries[index];
  if (!edge || !feed.entries.slice(0, index).some((entry) => entry.kind === "post")) return null;
  return { tab: surface.tab, entry: edge.identifier, since, counters: sampleCounters };
}

const arrival = 400;
const suggestedBody: readonly FontChoice[] = [
  { identifier: "jakarta", title: "Plus Jakarta Sans" },
  { identifier: "system", title: "System" },
  { identifier: "serif", title: "New York" },
  { identifier: "rounded", title: "SF Pro Rounded" },
  ...["Helvetica Neue", "Avenir Next", "Charter", "Iowan Old Style", "Georgia", "Palatino"].map(
    (family) => ({ identifier: family, title: family }),
  ),
  { identifier: "mono", title: "SF Mono" },
];
const suggestedCode: readonly FontChoice[] = [
  { identifier: "jetbrains", title: "JetBrains Mono" },
  { identifier: "mono", title: "SF Mono" },
  ...["Menlo", "Monaco", "Courier New"].map((family) => ({ identifier: family, title: family })),
];
const previewedRules: readonly FilterRule[] = ["ads", "bait", "words"];

function reasonOf(rule: FilterRule): string {
  if (rule === "ads") return "promoted";
  return rule === "bait" ? "bait" : "word";
}

function isFirstRunRequested(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).has("welcome");
}

const refresh = 20_000;
const translating = 1200;

function inlined(feed: Feed, isShownInline: boolean): Feed {
  const entries = feed.entries.filter((entry) => entry.kind !== "hidden");
  if (!isShownInline) return { ...feed, entries };
  const hidden: Entry[] = feed.filtered.map(({ entry, reason }) => ({
    kind: "hidden",
    identifier: entry.identifier,
    entry,
    reason,
  }));
  return { ...feed, entries: [...entries.slice(0, 1), ...hidden, ...entries.slice(1)] };
}
export const resumeDelay = 1500;
const failingEvery = 7;
const offerThreshold = 20;

type Kind = Action["kind"];
type Change = {
  flag: "isLiked" | "isReposted" | "isBookmarked";
  count: "likes" | "reposts" | "bookmarks";
  isWanted: boolean;
};

const changes: Partial<Record<Kind, Change>> = {
  like: { flag: "isLiked", count: "likes", isWanted: true },
  unlike: { flag: "isLiked", count: "likes", isWanted: false },
  repost: { flag: "isReposted", count: "reposts", isWanted: true },
  undoRepost: { flag: "isReposted", count: "reposts", isWanted: false },
  bookmark: { flag: "isBookmarked", count: "bookmarks", isWanted: true },
  removeBookmark: { flag: "isBookmarked", count: "bookmarks", isWanted: false },
};

const inverses: Record<Kind, Kind> = {
  like: "unlike",
  unlike: "like",
  repost: "undoRepost",
  undoRepost: "repost",
  bookmark: "removeBookmark",
  removeBookmark: "bookmark",
  reply: "reply",
};

const failures: Record<Kind, string> = {
  like: "Could not like this post",
  unlike: "Could not remove the like",
  repost: "Could not repost this post",
  undoRepost: "Could not undo the repost",
  bookmark: "Could not bookmark this post",
  removeBookmark: "Could not remove the bookmark",
  reply: "Could not send the reply",
};

function applied(post: Post, kind: Kind): Post {
  const change = changes[kind];
  if (!change || post[change.flag] === change.isWanted) return post;
  const count = post.counts[change.count] + (change.isWanted ? 1 : -1);
  return {
    ...post,
    [change.flag]: change.isWanted,
    counts: { ...post.counts, [change.count]: Math.max(0, count) },
  };
}

function changedPosts(entries: readonly Entry[], change: (post: Post) => Post): Entry[] {
  const visit = (post: Post): Post => {
    const changed = change(post);
    return changed.quote ? { ...changed, quote: change(changed.quote) } : changed;
  };
  return entries.map((entry): Entry => {
    if (entry.kind === "post") return { ...entry, post: visit(entry.post) };
    if (entry.kind === "notification" && entry.notification.post)
      return {
        ...entry,
        notification: { ...entry.notification, post: visit(entry.notification.post) },
      };
    return entry;
  });
}

function withPosts(feed: Feed, change: (post: Post) => Post): Feed {
  return { ...feed, entries: changedPosts(feed.entries, change) };
}

function withReply(feed: Feed, parent: PostIdentifier, reply: Entry): Feed {
  const position = feed.entries.findIndex(
    (entry) => entry.kind === "post" && entry.post.identifier === parent,
  );
  if (position < 0) return feed;
  const entries = [...feed.entries];
  entries.splice(position + 1, 0, reply);
  return { ...feed, entries };
}

const historyCapacity = 500;

function words(post: Post): string[] {
  return [
    post.author.name,
    post.author.handle,
    ...post.text.map((fragment) =>
      "text" in fragment
        ? fragment.text
        : fragment.kind === "mention"
          ? fragment.handle
          : fragment.label,
    ),
  ];
}

function searchable(visit: Visit): string {
  switch (visit.kind) {
    case "post":
    case "article":
      return [...words(visit.post), ...(visit.post.quote ? words(visit.post.quote) : [])]
        .join(" ")
        .toLowerCase();
    case "profile":
      return `${visit.author.name} ${visit.author.handle}`.toLowerCase();
    case "search":
      return visit.query.toLowerCase();
  }
}

function recorded(visits: readonly VisitEntry[], visit: Visit): VisitEntry[] {
  const place = placeVisit(visit);
  const previous = visits.find((entry) => entry.identifier === place.identifier);
  const kept = previous?.visit.kind === "article" && visit.kind === "post" ? previous.visit : visit;
  return [
    { ...place, visitedAt: new Date().toISOString(), visit: kept },
    ...visits.filter((entry) => entry.identifier !== place.identifier),
  ].slice(0, historyCapacity);
}

function withReplies(entries: readonly Entry[], more: readonly Entry[]): Entry[] {
  const focal = entries.find((entry) => entry.kind === "post" && entry.line?.isFocal);
  const line = focal?.kind === "post" ? focal.line : null;
  if (!focal || !line) return [...entries, ...more];
  const first = line.ordinal + line.replies + 1;
  return [
    ...entries.map((entry) =>
      entry === focal
        ? { ...focal, line: { ...line, replies: line.replies + more.length } }
        : entry,
    ),
    ...more.map((entry, position): Entry =>
      entry.kind === "post"
        ? {
            ...entry,
            line: {
              hasLineAbove: false,
              hasLineBelow: false,
              isFocal: false,
              rails: [],
              parent: focal.identifier,
              ordinal: first + position,
              replies: 0,
              isCollapsed: false,
              hasMore: false,
            },
          }
        : entry,
    ),
  ];
}

function isDigestEnabled(preferences: Preferences): boolean {
  return !preferences.disabledPlugins.includes("digest");
}

function wait(duration: number): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, duration));
}

function isPosition(value: unknown): value is Position {
  return (
    typeof value === "object" &&
    value !== null &&
    "identifier" in value &&
    "offset" in value &&
    typeof value.identifier === "string" &&
    typeof value.offset === "number"
  );
}

function firstPresent(positions: readonly Position[], feed: Feed): Position | null {
  return (
    positions.find((position) =>
      feed.entries.some((entry) => entry.identifier === position.identifier),
    ) ?? null
  );
}

export function createPreview(
  session: Session = "signedIn",
  connection: Connection = "online",
  storage?: Pick<Storage, "getItem" | "setItem">,
  length = 0,
): Transport {
  storage ??= typeof window === "undefined" ? undefined : window.localStorage;
  const loadReading = (tab: string): { positions: Position[]; seen: string | null } => {
    try {
      const saved: unknown = JSON.parse(storage?.getItem(`basalt-reading-${tab}`) ?? "null");
      if (typeof saved !== "object" || saved === null) return { positions: [], seen: null };
      return {
        positions:
          "positions" in saved && Array.isArray(saved.positions)
            ? saved.positions.filter(isPosition)
            : [],
        seen: "seen" in saved && typeof saved.seen === "string" ? saved.seen : null,
      };
    } catch {
      return { positions: [], seen: null };
    }
  };
  const readings = { forYou: loadReading("forYou"), following: loadReading("following") };
  const warm = createWarmer();
  const saveReading = (tab: "forYou" | "following") => {
    try {
      storage?.setItem(`basalt-reading-${tab}`, JSON.stringify(readings[tab]));
    } catch {}
  };
  const candidates = {
    forYou: readings.forYou.positions,
    following: readings.following.positions,
  };
  const requests = new Map<string, Position>();
  const places = new Map<string, Position[]>();
  const marker = (surface: Surface, feed: Feed) => {
    if (surface.kind !== "home") return null;
    const index = feed.entries.findIndex(
      (entry) => entry.identifier === readings[surface.tab].seen,
    );
    return index > 0 && feed.entries.slice(0, index).some((entry) => entry.kind === "post")
      ? (feed.entries[index]?.identifier ?? null)
      : null;
  };
  const unseen = (surface: Surface, feed: Feed, caughtUp: CaughtUp | null) => {
    const found = marker(surface, feed);
    return found !== null && found !== caughtUp?.entry ? found : null;
  };
  let current = { ...sampleSnapshot(Date.now(), length), session, connection };
  if (isFirstRunRequested()) {
    current.preferences = { ...current.preferences, isOnboarded: false };
  }
  try {
    if (storage?.getItem("basalt-remember-position") === "false") {
      current.preferences.layout.isReadingPositionRemembered = false;
    }
  } catch {}
  const restore = (surface: Surface, feed: Feed): Position | null => {
    const key = surfaceKey(surface);
    const pending = requests.get(key);
    if (pending || surface.kind !== "home") return pending ?? null;
    const saved = candidates[surface.tab];
    candidates[surface.tab] = [];
    if (!current.preferences.layout.isReadingPositionRemembered) return null;
    const found = firstPresent(saved, feed);
    if (found) requests.set(key, found);
    return found;
  };
  const restoreReturn = (surface: Surface, feed: Feed): Position | null => {
    const found = firstPresent(places.get(surfaceKey(surface)) ?? [], feed);
    if (found) requests.set(surfaceKey(surface), found);
    return found ?? restore(surface, feed);
  };
  current.restorePosition = restore(current.surface, current.feed);
  current.caughtUp = boundary(current.surface, current.feed, current.preferences.caughtUpAt);
  current.leftOff = unseen(current.surface, current.feed, current.caughtUp);
  const feeds = new Map<string, Feed>([[surfaceKey(current.surface), current.feed]]);
  const updatedAt = new Map<string, number>([
    [surfaceKey(current.surface), Math.floor(Date.now() / 1000)],
  ]);
  let keptSurfaces: readonly Surface[] = [];
  const keptFeeds = (surface: Surface) =>
    keptSurfaces.flatMap((kept) => {
      const key = surfaceKey(kept);
      const feed = feeds.get(key);
      const updated = updatedAt.get(key);
      return isSameSurface(kept, surface) || !feed || updated === undefined
        ? []
        : [
            {
              surface: kept,
              feed,
              title: sampleHeader(kept)?.name ?? null,
              updatedAt: updated,
            },
          ];
    });
  const simulatedHidden = new Map<string, { entry: Entry; position: number; surface: string }>();
  const pages = new Map<string, number>();
  const listeners = new Set<(snapshot: Snapshot) => void>();
  let sequence = 0;
  let performed = 0;
  let notices = 0;
  let drafts = 0;
  const acting = new Map<string, { identifier: PostIdentifier; kind: Kind }>();
  const sending = new Map<string, PostIdentifier>();
  const stillPending = () => [
    ...new Set([...[...acting.values()].map((wish) => wish.identifier), ...sending.values()]),
  ];
  const fail = (kind: Kind) => {
    notices += 1;
    return { identifier: notices, text: failures[kind] };
  };
  let bridgeToken = 1;
  let isBridgeRunning = false;
  const history: ((post: Post) => Post)[] = [];
  const replay = (entries: readonly Entry[], from = 0): Entry[] =>
    history.slice(from).reduce((changed, touch) => changedPosts(changed, touch), [...entries]);
  const folded = new Map<PostIdentifier, { entries: Entry[]; from: number }>();
  let visits = sampleVisits();
  let historyQuery = "";
  const isRecording = () =>
    !current.preferences.isHistoryPaused &&
    !current.preferences.disabledPlugins.includes("history");
  const historyFeed = (): Feed => {
    const terms = historyQuery.toLowerCase().split(/\s+/).filter(Boolean);
    return {
      status: "ready",
      entries: visits
        .filter((entry) => {
          const text = searchable(entry.visit);
          return terms.every((term) => text.includes(term));
        })
        .map((entry) => ({ kind: "visit", ...entry })),
      filtered: [],
    };
  };
  const refreshHistory = () => {
    if (current.surface.kind === "history") update({ ...current, feed: historyFeed() });
  };
  const knownPost = (identifier: PostIdentifier): Post | undefined => {
    const known = [...feeds.values()].flatMap((feed) => feed.entries);
    known.push(...sampleEntries({ kind: "post", identifier }));
    for (const item of known) {
      const post = item.kind === "post" ? item.post : null;
      if (post?.identifier === identifier) return post;
      if (post?.quote?.identifier === identifier) return post.quote;
    }
    return undefined;
  };
  const visitOf = (surface: Surface): Visit | null => {
    if (surface.kind === "search" && surface.query.trim())
      return { kind: "search", query: surface.query.trim() };
    if (surface.kind === "profile") {
      const header = sampleHeader(surface);
      if (header?.kind !== "profile") return null;
      const { identifier, name, handle, avatar, isVerified } = header;
      return { kind: "profile", author: { identifier, name, handle, avatar, isVerified } };
    }
    if (surface.kind !== "post") return null;
    const post = knownPost(surface.identifier);
    return post ? { kind: "post", post } : null;
  };
  const missedEntries = sampleMissed();
  let isCaughtUp = false;
  let digestSelection: Digest | null = null;
  const visibleMissed = (preferences: Preferences): PostEntry[] =>
    isCaughtUp
      ? []
      : history
          .reduce(
            (entries, touch) => entries.map((entry) => ({ ...entry, post: touch(entry.post) })),
            missedEntries,
          )
          .filter(
            (entry) =>
              !preferences.hiddenPosts.includes(entry.post.identifier) &&
              !preferences.muted.some(
                (muted) => muted.handle === entry.post.author.handle.toLowerCase(),
              ),
          );
  const materializedDigest = (preferences: Preferences): Digest | null => {
    if (!digestSelection || !isDigestEnabled(preferences)) return null;
    const latest = new Map(visibleMissed(preferences).map((entry) => [entry.identifier, entry]));
    return {
      missed: digestSelection.missed,
      sections: digestSelection.sections.flatMap((section) => {
        const entries = section.entries.flatMap((entry) => latest.get(entry.identifier) ?? []);
        return entries.length ? [{ kind: section.kind, entries }] : [];
      }),
    };
  };
  const missedCount = (next: Snapshot): number | null => {
    if (next.surface.kind !== "home" || !isDigestEnabled(next.preferences)) return null;
    const count = visibleMissed(next.preferences).length;
    return count >= offerThreshold ? count : null;
  };
  current.missed = missedCount(current);
  const wholeFeeds = new Set<string>();
  const savedPosts = (next: Snapshot): number | null => {
    const key = surfaceKey({ kind: "bookmarks" });
    if (!wholeFeeds.has(key)) return null;
    const feed = next.surface.kind === "bookmarks" ? next.feed : feeds.get(key);
    if (!feed) return null;
    return feed.entries.filter((entry) => entry.kind === "post" && entry.post.isBookmarked).length;
  };
  const update = (next: Snapshot) => {
    const identifiers = ["just-now", "article-2", "article-3", "article-4", "article-5"];
    const thread =
      next.surface.kind === "post" && next.surface.identifier === "just-now"
        ? identifiers.flatMap((identifier) => {
            const entry = next.feed.entries.find(
              (candidate) => candidate.kind === "post" && candidate.post.identifier === identifier,
            );
            return entry?.kind === "post" ? [entry.post] : [];
          })
        : [];
    if (next.feed !== feeds.get(surfaceKey(next.surface)))
      updatedAt.set(surfaceKey(next.surface), Math.floor(Date.now() / 1000));
    feeds.set(surfaceKey(next.surface), next.feed);
    const caughtUp = boundary(next.surface, next.feed, next.preferences.caughtUpAt);
    current = {
      ...next,
      kept: keptFeeds(next.surface),
      missed: missedCount(next),
      savedPosts: savedPosts(next),
      digest: materializedDigest(next.preferences),
      caughtUp,
      leftOff: unseen(next.surface, next.feed, caughtUp),
      thread:
        thread.length === identifiers.length &&
        thread.every((post, position) => post.identifier === identifiers[position])
          ? thread
          : null,
    };
    listeners.forEach((listener) => listener(current));
  };
  if (typeof window !== "undefined") {
    window.setInterval(() => {
      if (current.surface.kind !== "home" || current.feed.status !== "ready") return;
      sequence += 1;
      update({
        ...current,
        feed: {
          ...current.feed,
          entries: [...sampleArrivals(sequence), ...current.feed.entries],
        },
      });
    }, refresh);
  }
  const withoutWish = (identifier: PostIdentifier) =>
    current.outgoing.filter(
      (outgoing) => outgoing.target !== "action" || outgoing.post !== identifier,
    );
  const postOf = (identifier: PostIdentifier): Post | null => {
    for (const entry of current.feed.entries)
      if (entry.kind === "post" && entry.post.identifier === identifier) return entry.post;
    return null;
  };
  const changeEverywhere = (identifier: PostIdentifier, change: (post: Post) => Post): Feed => {
    const touch = (post: Post) => (post.identifier === identifier ? change(post) : post);
    history.push(touch);
    for (const [key, feed] of feeds) feeds.set(key, withPosts(feed, touch));
    return withPosts(current.feed, touch);
  };
  const replyEverywhere = (parent: PostIdentifier, reply: Entry): Feed => {
    const counted = changeEverywhere(parent, (post) => ({
      ...post,
      counts: { ...post.counts, replies: post.counts.replies + 1 },
    }));
    for (const [key, feed] of feeds) {
      if ((JSON.parse(key) as Surface).kind === "post")
        feeds.set(key, withReply(feed, parent, reply));
    }
    return current.surface.kind === "post" ? withReply(counted, parent, reply) : counted;
  };
  const settle = (surface: Snapshot["surface"], feed: Feed) => {
    feeds.set(surfaceKey(surface), feed);
    updatedAt.set(surfaceKey(surface), Math.floor(Date.now() / 1000));
    if (isSameSurface(current.surface, surface))
      update({
        ...current,
        feed,
        restorePosition:
          current.feed.status === "loading" ? restore(surface, feed) : current.restorePosition,
      });
  };
  const assistant = createPreviewAssistant(
    () => current.preferences,
    (preferences) => update({ ...current, preferences }),
  );
  if (session === "resuming") {
    const home = current.surface;
    const cached: Feed = { ...current.feed, status: "cached" };
    feeds.set(surfaceKey(home), cached);
    current = { ...current, feed: cached };
    setTimeout(() => {
      sequence += 1;
      const shown = feeds.get(surfaceKey(home)) ?? cached;
      settle(home, {
        ...shown,
        status: "ready",
        entries: [...sampleArrivals(sequence), ...shown.entries],
      });
      update({ ...current, session: "signedIn" });
    }, resumeDelay);
  }
  return {
    ...assistant,
    snapshot: async () => current,
    listen: async (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    signIn: async () => update({ ...current, session: "signingIn" }),
    cancelSignIn: async () => update({ ...current, session: "signedOut" }),
    retryConnection: async () =>
      update({
        ...current,
        connection: "online",
        outgoing: current.outgoing.filter((outgoing) => outgoing.target !== "action"),
      }),
    open: async (surface) => {
      const visit = isRecording() ? visitOf(surface) : null;
      if (visit) visits = recorded(visits, visit);
      if (!isSameSurface(current.surface, surface) && current.feed.status === "loadingMore") {
        feeds.set(surfaceKey(current.surface), { ...current.feed, status: "ready" });
      }
      if (surface.kind === "history") {
        update({
          ...current,
          surface,
          header: null,
          restorePosition: null,
          feed: historyFeed(),
        });
        return;
      }
      const isReturn = !isSameSurface(current.surface, surface);
      const areBothShown = [current.surface, surface].every((shown) =>
        keptSurfaces.some((kept) => isSameSurface(kept, shown)),
      );
      const cached = feeds.get(surfaceKey(surface));
      update({
        ...current,
        surface,
        restorePosition: !isReturn
          ? current.restorePosition
          : cached && !areBothShown
            ? restoreReturn(surface, cached)
            : null,
        header: sampleHeader(surface),
        feed: cached ?? { status: "loading", entries: [], filtered: [] },
        unreadNotifications: surface.kind === "notifications" ? 0 : current.unreadNotifications,
      });
      if (cached) {
        if (!isReturn || surface.kind !== "home") return;
        await wait(arrival);
        if (!isSameSurface(current.surface, surface)) return;
        sequence += 1;
        update({
          ...current,
          feed: {
            ...current.feed,
            entries: [...sampleArrivals(sequence), ...current.feed.entries],
          },
        });
        return;
      }
      await wait(arrival);
      const filtered = sampleSnapshot().feed.filtered;
      settle(surface, {
        status: "ready",
        entries: writtenBy(replay(sampleEntries(surface)), surface),
        filtered,
      });
    },
    keep: async (surfaces) => {
      keptSurfaces = surfaces;
      update(current);
    },
    loadMore: async () => {
      if (current.feed.status !== "ready" || current.surface.kind === "history") return;
      const surface = current.surface;
      const feed = current.feed;
      const key = surfaceKey(surface);
      const request = (pages.get(key) ?? 0) + 1;
      pages.set(key, request);
      update({ ...current, feed: { ...current.feed, status: "loadingMore" } });
      await wait(600);
      if (pages.get(key) !== request) return;
      const more = writtenBy(
        surface.kind === "lists"
          ? []
          : surface.kind === "post"
            ? sampleMoreReplies(request)
            : surface.kind === "notifications"
              ? surface.tab === "mentions"
                ? sampleNextMentions(request)
                : sampleNextNotifications(request)
              : sampleNextPage(surface, request),
        surface,
      );
      if (more.length === 0) wholeFeeds.add(key);
      const entries =
        surface.kind === "post"
          ? withReplies(feed.entries, replay(more))
          : [...feed.entries, ...replay(more)];
      settle(surface, { ...feed, status: "ready", entries });
    },
    act: async (action) => {
      const { identifier } = action;
      if (action.kind === "reply") {
        if (action.text.trim() === "") return;
        performed += 1;
        const isFailing = performed % failingEvery === 0;
        drafts += 1;
        const draftIdentifier = `draft-${drafts}`;
        const sample = sampleReply(action.text, performed);
        if (sample.kind !== "post") return;
        const draft: Entry = {
          ...sample,
          identifier: draftIdentifier,
          replyTo: identifier,
          post: { ...sample.post, identifier: draftIdentifier, permalink: "" },
        };
        sending.set(draftIdentifier, identifier);
        update({
          ...current,
          pending: stillPending(),
          outgoing: [
            ...current.outgoing,
            { target: "reply", entry: draftIdentifier, delivery: "sending" },
          ],
          feed:
            current.surface.kind === "post"
              ? withReply(current.feed, identifier, draft)
              : current.feed,
        });
        await wait(arrival);
        sending.delete(draftIdentifier);
        if (isFailing) {
          update({
            ...current,
            pending: stillPending(),
            notice: fail(action.kind),
            outgoing: current.outgoing.map((outgoing) =>
              outgoing.target === "reply" && outgoing.entry === draftIdentifier
                ? { target: "reply", entry: draftIdentifier, delivery: "failed" }
                : outgoing,
            ),
          });
          return;
        }
        const replied = replyEverywhere(identifier, sampleReply(action.text, performed));
        update({
          ...current,
          pending: stillPending(),
          outgoing: current.outgoing.filter(
            (outgoing) => outgoing.target !== "reply" || outgoing.entry !== draftIdentifier,
          ),
          feed: {
            ...replied,
            entries: replied.entries.filter((entry) => entry.identifier !== draftIdentifier),
          },
        });
        return;
      }
      const change = changes[action.kind];
      if (!change) return;
      const key = `${change.flag}:${identifier}`;
      const waiting = acting.get(key);
      if (waiting?.kind === action.kind) return;
      if (waiting) {
        acting.delete(key);
        update({
          ...current,
          pending: stillPending(),
          feed: changeEverywhere(identifier, (post) => applied(post, action.kind)),
          outgoing: withoutWish(identifier),
        });
        return;
      }
      if (current.connection !== "online") {
        acting.set(key, { identifier, kind: action.kind });
        update({
          ...current,
          pending: stillPending(),
          feed: changeEverywhere(identifier, (post) => applied(post, action.kind)),
          outgoing: [
            ...withoutWish(identifier),
            { target: "action", post: identifier, kind: action.kind, delivery: "waiting" },
          ],
        });
        return;
      }
      performed += 1;
      const isFailing = performed % failingEvery === 0;
      const wish = { identifier, kind: action.kind };
      acting.set(key, wish);
      update({
        ...current,
        pending: stillPending(),
        feed: changeEverywhere(identifier, (post) => applied(post, action.kind)),
        outgoing: withoutWish(identifier),
      });
      await wait(arrival);
      if (acting.get(key) !== wish) return;
      acting.delete(key);
      if (isFailing) {
        update({
          ...current,
          pending: stillPending(),
          notice: fail(action.kind),
          feed: changeEverywhere(identifier, (post) => applied(post, inverses[action.kind])),
          outgoing: [
            ...withoutWish(identifier),
            { target: "action", post: identifier, kind: action.kind, delivery: "failed" },
          ],
        });
        return;
      }
      update({ ...current, pending: stillPending() });
    },
    browse: async (post) => {
      const entry = [...current.feed.entries, ...digestEntries(current)].find(
        (item) => item.kind === "post" && item.post.identifier === post,
      );
      if (entry?.kind === "post" && typeof window !== "undefined")
        window.open(entry.post.permalink, "_blank", "noopener,noreferrer");
    },
    portrait: async (handle) => samplePortrait(handle),
    find: async (query) => {
      const posts = current.feed.entries.filter((entry) => entry.kind === "post");
      const needle = query.trim().toLowerCase();
      if (needle === "") return { loaded: posts.length, matches: [] };
      const matches = posts.flatMap((entry) => {
        if (entry.kind !== "post") return [];
        const ranges = foundRanges(plainText(entry.post.text), needle);
        const quoted = entry.post.quote
          ? foundRanges(plainText(entry.post.quote.text), needle)
          : [];
        return ranges.length === 0 && quoted.length === 0
          ? []
          : [{ entry: entry.identifier, ranges, quoted }];
      });
      return { loaded: posts.length, matches };
    },
    people: async (prefix, limit) => {
      const wanted = prefix.trim().replace(/^@/, "").toLowerCase();
      if (wanted === "") return [];
      const seen = new Map<string, Person>();
      for (const person of sampleKnownPeople()) seen.set(person.handle.toLowerCase(), person);
      for (const entry of current.feed.entries) {
        if (entry.kind !== "post") continue;
        const author = entry.post.author;
        if (seen.has(author.handle.toLowerCase())) continue;
        seen.set(author.handle.toLowerCase(), {
          ...author,
          permalink: samplePersonPermalink(author.handle),
          bio: [],
          followers: null,
          isFollowed: false,
          followsReader: null,
        });
      }
      return [...seen.values()]
        .filter(
          (person) =>
            person.handle.toLowerCase().includes(wanted) ||
            person.name.toLowerCase().includes(wanted),
        )
        .toSorted((first, second) => Number(second.isFollowed) - Number(first.isFollowed))
        .slice(0, limit);
    },
    export: async (identifiers, format) => {
      if (format !== "json") return "Preview output";
      const posts = identifiers.map((identifier) => {
        const entry = [
          ...current.feed.entries,
          ...current.feed.filtered.map((item) => item.entry),
          ...digestEntries(current),
        ].find((item) => item.kind === "post" && item.post.identifier === identifier);
        if (!entry || entry.kind !== "post") throw new Error("Post unavailable");
        const post = entry.post;
        return {
          identifier: post.identifier,
          author: { name: post.author.name, handle: post.author.handle },
          text: post.text
            .map((fragment) => {
              if (fragment.kind === "link") return fragment.label;
              if (fragment.kind === "mention") return `@${fragment.handle.replace(/^@+/, "")}`;
              if (fragment.kind === "tag") return `#${fragment.label.replace(/^#+/, "")}`;
              return fragment.text;
            })
            .join(""),
          createdAt: post.createdAt,
          counts: post.counts,
          mediaUrls: post.media.map((media) => media.source),
          links: post.text.flatMap((fragment) => ("target" in fragment ? [fragment.target] : [])),
          quotedIdentifier: post.quote?.identifier ?? null,
        };
      });
      return JSON.stringify(posts.length === 1 ? posts[0] : posts, null, 2);
    },
    exportThread: async () => "Preview output",
    openLink: async (address) => {
      window.open(address, "_blank", "noopener,noreferrer");
    },
    image: (address) => address,
    video: (video) => video.source,
    prefetchImages: warm,
    readArticle: async (address) => {
      await wait(arrival);
      if (isUnreadable(address)) throw "The site could not be reached.";
      return sampleArticle(address);
    },
    exportArticle: async () => "Preview output",
    setTheme: async (theme) =>
      update({ ...current, preferences: { ...current.preferences, theme } }),
    setAccent: async (accent) =>
      update({ ...current, preferences: { ...current.preferences, accent } }),
    setFont: async (font) => update({ ...current, preferences: { ...current.preferences, font } }),
    setCodeFont: async (codeFont) =>
      update({ ...current, preferences: { ...current.preferences, codeFont } }),
    fonts: async () => previewFonts(),
    setTextSize: async (textSize) =>
      update({ ...current, preferences: { ...current.preferences, textSize } }),
    setDisabledPlugins: async (disabledPlugins) =>
      update({
        ...current,
        preferences: { ...current.preferences, disabledPlugins: [...disabledPlugins] },
      }),
    bridgeStatus: async () =>
      isBridgeRunning
        ? {
            address: "http://127.0.0.1:4747",
            token: `preview-token-${bridgeToken}`,
            mcpConfiguration: JSON.stringify(
              {
                mcpServers: {
                  basalt: { command: "/Applications/Basalt.app/Contents/MacOS/basalt-mcp" },
                },
              },
              null,
              2,
            ),
          }
        : null,
    setBridgeEnabled: async (isEnabled) => {
      isBridgeRunning = isEnabled;
    },
    regenerateBridgeToken: async () => {
      bridgeToken += 1;
    },
    setLayout: async (layout) => {
      if (!layout.isReadingPositionRemembered) {
        candidates.forYou = [];
        candidates.following = [];
        requests.clear();
      }
      try {
        storage?.setItem("basalt-remember-position", String(layout.isReadingPositionRemembered));
      } catch {}
      update({
        ...current,
        preferences: { ...current.preferences, layout },
        restorePosition: layout.isReadingPositionRemembered ? current.restorePosition : null,
      });
    },
    rememberPosition: async (surface, positions) => {
      const feed = feeds.get(surfaceKey(surface));
      const anchor = positions[0];
      if (!feed || !anchor) return;
      const index = feed.entries.findIndex((entry) => entry.identifier === anchor.identifier);
      if (index < 0) return;
      places.set(surfaceKey(surface), positions.slice(0, 3));
      if (surface.kind !== "home") return;
      const reading = readings[surface.tab];
      const previous = feed.entries.findIndex((entry) => entry.identifier === reading.seen);
      const isSeenChanged = previous < 0 || index < previous;
      if (isSeenChanged) reading.seen = anchor.identifier;
      if (current.preferences.layout.isReadingPositionRemembered)
        reading.positions = positions.slice(0, 3);
      saveReading(surface.tab);
      if (isSeenChanged && isSameSurface(current.surface, surface)) update(current);
    },
    openDigest: async () => {
      if (!isDigestEnabled(current.preferences)) return;
      digestSelection = sampleDigest(
        visibleMissed(current.preferences),
        current.preferences.digest,
      );
      update(current);
    },
    closeDigest: async () => {
      digestSelection = null;
      update(current);
    },
    setDigestRules: async (rules) => {
      const preferences = { ...current.preferences, digest: normalizedRules(rules) };
      if (digestSelection)
        digestSelection = sampleDigest(visibleMissed(preferences), preferences.digest);
      update({ ...current, preferences });
    },
    markDigestSeen: async () => {
      isCaughtUp = true;
      digestSelection = null;
      update(current);
    },
    acknowledgeRestore: async (surface) => {
      requests.delete(surfaceKey(surface));
      if (surface.kind === "home") candidates[surface.tab] = [];
      if (isSameSurface(current.surface, surface)) update({ ...current, restorePosition: null });
    },
    setWords: async () => {},
    setCollapsed: async (post, isCollapsed) => {
      if (current.surface.kind !== "post") return;
      const entries = [...current.feed.entries];
      const position = entries.findIndex(
        (entry) => entry.kind === "post" && entry.post.identifier === post,
      );
      const row = entries[position];
      if (row?.kind !== "post" || !row.line || row.line.isFocal || row.line.replies === 0) return;
      if (row.line.isCollapsed === isCollapsed) return;
      const { ordinal, replies } = row.line;
      const isInside = (entry: Entry) =>
        entry.kind === "post" &&
        entry.line !== null &&
        entry.line.ordinal > ordinal &&
        entry.line.ordinal <= ordinal + replies;
      if (isCollapsed) {
        folded.set(post, { entries: entries.filter(isInside), from: history.length });
      } else {
        const saved = folded.get(post);
        folded.delete(post);
        entries.splice(position + 1, 0, ...(saved ? replay(saved.entries, saved.from) : []));
      }
      entries[position] = {
        ...row,
        line: { ...row.line, isCollapsed, hasLineBelow: !isCollapsed },
      };
      update({
        ...current,
        feed: {
          ...current.feed,
          entries: isCollapsed ? entries.filter((entry) => !isInside(entry)) : entries,
        },
      });
    },
    setHidden: async (identifier, isHidden) => {
      const hiddenPosts = current.preferences.hiddenPosts.filter((item) => item !== identifier);
      if (isHidden) hiddenPosts.push(identifier);
      const preferences = { ...current.preferences, hiddenPosts };
      const surface = surfaceKey(current.surface);
      let feed = current.feed;
      if (isHidden) {
        const position = feed.entries.findIndex(
          (entry) => entry.kind === "post" && entry.post.identifier === identifier,
        );
        const entry = feed.entries[position];
        if (entry) {
          simulatedHidden.set(identifier, { entry, position, surface });
          feed = {
            ...feed,
            entries: feed.entries.filter((_, index) => index !== position),
            filtered: [...feed.filtered, { entry, reason: { kind: "hidden" } }],
          };
        }
      } else {
        const saved = simulatedHidden.get(identifier);
        if (saved) {
          const original = feeds.get(saved.surface);
          if (original) {
            const entries = [...original.entries];
            entries.splice(saved.position, 0, saved.entry);
            const restored = {
              ...original,
              entries,
              filtered: original.filtered.filter((item) => item.entry !== saved.entry),
            };
            feeds.set(saved.surface, restored);
            if (saved.surface === surface) feed = restored;
          }
          simulatedHidden.delete(identifier);
        }
      }
      update({ ...current, preferences, feed });
    },
    translatePost: async (post) => {
      const kept = current.translations.find((translation) => translation.post === post);
      if (kept?.phase === "translating") return;
      if (kept?.phase === "shown" || kept?.phase === "original") {
        update({
          ...current,
          translations: current.translations.map((translation) =>
            translation.post === post
              ? { ...translation, phase: translation.phase === "shown" ? "original" : "shown" }
              : translation,
          ),
        });
        return;
      }
      const spoken = postOf(post)?.language ?? null;
      update({
        ...current,
        translations: [
          ...current.translations.filter((translation) => translation.post !== post),
          { post, source: spoken, text: "", phase: "translating" },
        ],
      });
      setTimeout(() => {
        update({
          ...current,
          translations: current.translations.map((translation) =>
            translation.post === post
              ? { ...translation, text: sampleTranslation, phase: "shown" }
              : translation,
          ),
        });
      }, translating);
    },
    setMuted: async (handle, isMuted) => {
      const lowercased = handle.toLowerCase();
      const muted = current.preferences.muted.filter((item) => item.handle !== lowercased);
      if (isMuted) muted.push({ handle: lowercased, mutedAt: new Date().toISOString() });
      update({ ...current, preferences: { ...current.preferences, muted } });
    },
    setFilters: async (filters) => {
      update({
        ...current,
        preferences: { ...current.preferences, filters },
        feed: inlined(current.feed, filters.isShownInline),
      });
    },
    filterPreview: async () => {
      const counts = previewedRules.map((rule) => ({
        rule,
        count: current.feed.filtered.filter((item) => item.reason.kind === reasonOf(rule)).length,
      }));
      return {
        examined: current.feed.entries.length + current.feed.filtered.length,
        total: counts.reduce((sum, count) => sum + count.count, 0),
        counts,
      };
    },
    recordArticle: async () => {
      const { surface, thread } = current;
      const post = thread?.find(
        (candidate) => surface.kind === "post" && candidate.identifier === surface.identifier,
      );
      if (!thread || !post || !isRecording()) return;
      visits = recorded(visits, { kind: "article", post, parts: thread.length });
    },
    filterHistory: async (query) => {
      historyQuery = query;
      refreshHistory();
    },
    clearHistory: async () => {
      visits = [];
      refreshHistory();
    },
    setHistoryPaused: async (isHistoryPaused) =>
      update({ ...current, preferences: { ...current.preferences, isHistoryPaused } }),
    switchAccount: async (identifier) => {
      const accounts = current.accounts.map((summary) => ({
        ...summary,
        isActive: summary.account.identifier === identifier,
      }));
      const active = accounts.find((summary) => summary.isActive)?.account ?? null;
      update({
        ...current,
        accounts,
        viewer: active?.handle ?? current.viewer,
        unreadNotifications:
          accounts.find((summary) => summary.isActive)?.unread ?? current.unreadNotifications,
      });
    },
    addAccount: async () => {
      update({ ...current, session: "signingIn" });
    },
    signOutAccount: async (identifier) => {
      const accounts = current.accounts.filter(
        (summary) => summary.account.identifier !== identifier,
      );
      update({
        ...current,
        accounts: accounts.map((summary, index) => ({ ...summary, isActive: index === 0 })),
        session: accounts.length === 0 ? "signedOut" : current.session,
      });
    },
    closeApp: async () => {},
    finishOnboarding: async () =>
      update({ ...current, preferences: { ...current.preferences, isOnboarded: true } }),
    painted: async () => {},
  };
}

function previewFonts(): FontCatalog {
  return {
    body: { curated: [...suggestedBody], installed: [] },
    code: { curated: [...suggestedCode], installed: [] },
  };
}
