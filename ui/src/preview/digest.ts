import type { Digest, DigestRules, DigestSectionKind, Post, PostEntry } from "@basalt/sdk";

const order: readonly DigestSectionKind[] = [
  "closely",
  "topics",
  "discussed",
  "links",
  "media",
  "rest",
];
const discussedLimit = 5;
const boost = 1.5;

function unique(values: readonly string[]): string[] {
  return [...new Set(values.filter((value) => value !== ""))];
}

export function normalizedRules(rules: DigestRules): DigestRules {
  return {
    ...rules,
    accounts: unique(
      rules.accounts.map((account) => account.trim().replace(/^@+/, "").toLowerCase()),
    ),
    keywords: unique(
      rules.keywords.map((keyword) => keyword.trim().split(/\s+/).join(" ").toLowerCase()),
    ),
    authorLimit: Math.max(1, rules.authorLimit),
  };
}

function words(post: Post): string {
  const joined = post.text
    .map((fragment) =>
      fragment.kind === "mention"
        ? fragment.handle
        : "label" in fragment
          ? fragment.label
          : fragment.text,
    )
    .join(" ")
    .toLowerCase();
  return ` ${joined
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(" ")} `;
}

function activity(post: Post): number {
  const { replies, reposts, quotes, likes, bookmarks } = post.counts;
  return replies + reposts + quotes + likes + bookmarks;
}

function kindOf(post: Post): DigestSectionKind {
  if (post.text.some((fragment) => fragment.kind === "link")) return "links";
  return post.media.length ? "media" : "rest";
}

export function sampleDigest(entries: readonly PostEntry[], rules: DigestRules): Digest {
  const accounts = new Set(rules.accounts);
  const scored = entries
    .map((entry) => {
      const text = words(entry.post);
      const matches = rules.keywords.filter((keyword) => text.includes(` ${keyword} `)).length;
      const demotion =
        (rules.areRepostsDemoted && entry.repostedBy ? boost : 0) +
        (rules.areRepliesDemoted && entry.replyTo ? boost : 0);
      return {
        entry,
        isClose: accounts.has(entry.post.author.handle.toLowerCase()),
        isTopical: matches > 0,
        score: Math.log1p(activity(entry.post)) + boost * matches - demotion,
      };
    })
    .toSorted((first, second) => second.score - first.score);
  const perAuthor = new Map<string, number>();
  const kept = scored.filter(({ entry, isClose }) => {
    if (isClose) return true;
    const count = (perAuthor.get(entry.post.author.identifier) ?? 0) + 1;
    perAuthor.set(entry.post.author.identifier, count);
    return count <= rules.authorLimit;
  });
  const sections = new Map<DigestSectionKind, PostEntry[]>(order.map((kind) => [kind, []]));
  const remaining = kept.filter(({ entry, isClose, isTopical }) => {
    if (isClose) sections.get("closely")?.push(entry);
    else if (isTopical) sections.get("topics")?.push(entry);
    return !isClose && !isTopical;
  });
  const discussed = remaining
    .filter(({ entry }) => entry.post.counts.replies + entry.post.counts.quotes > 0)
    .toSorted(
      (first, second) =>
        second.entry.post.counts.replies +
        second.entry.post.counts.quotes -
        (first.entry.post.counts.replies + first.entry.post.counts.quotes),
    )
    .slice(0, discussedLimit)
    .map(({ entry }) => entry);
  sections.set("discussed", discussed);
  for (const { entry } of remaining)
    if (!discussed.includes(entry)) sections.get(kindOf(entry.post))?.push(entry);
  return {
    missed: entries.length,
    sections: order.flatMap((kind) => {
      const chosen = sections.get(kind) ?? [];
      return chosen.length ? [{ kind, entries: chosen }] : [];
    }),
  };
}
