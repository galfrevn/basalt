import type { Post, Reason } from "@basalt/sdk";
import { fullTime } from "@/timeline/time";

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="m-0 truncate font-mono text-key leading-caption text-foreground">{value}</dd>
    </>
  );
}

function yesOrNo(value: boolean): string {
  return value ? "yes" : "no";
}

export function Facts({ post, reason }: { post: Post; reason: Reason | null }) {
  const date = new Date(post.createdAt);
  const isValid = !Number.isNaN(date.getTime());
  const links = post.text.filter((fragment) => fragment.kind === "link").length;
  return (
    <dl className="m-0 grid shrink-0 grid-cols-[var(--spacing-fact-label)_minmax(0,1fr)] gap-x-cozy gap-y-snug border-b border-border px-context py-space-2 text-xs leading-caption">
      <Fact label="Created" value={isValid ? date.toISOString() : post.createdAt} />
      <Fact label="Created (local)" value={isValid ? fullTime(post.createdAt) : "Unknown"} />
      <Fact label="Media" value={String(post.media.length)} />
      <Fact label="Links" value={String(links)} />
      <Fact label="Likes" value={post.counts.likes.toLocaleString()} />
      <Fact label="Liked" value={yesOrNo(post.isLiked)} />
      <Fact label="Bookmarked" value={yesOrNo(post.isBookmarked)} />
      <Fact label="Filtered" value={reason ? reason.kind : "no"} />
    </dl>
  );
}
