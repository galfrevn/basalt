import type { Post } from "@basalt/sdk";
import { Avatar } from "@/components/arc/avatar/avatar";
import { PostMedia } from "./media";
import { PostText } from "./text";
import { relativeTime } from "./time";

export function Quote({ post }: { post: Post }) {
  return (
    <div className="mt-space-3 rounded-surface border border-border-subtle p-space-3 hover:bg-surface-muted/50">
      <div className="flex min-w-0 items-center gap-space-1 whitespace-nowrap text-sm">
        <Avatar
          className="size-avatar-small! shrink-0"
          name={post.author.name}
          {...(post.author.avatar ? { src: post.author.avatar } : {})}
        />
        <span className="min-w-0 truncate font-medium text-foreground">{post.author.name}</span>
        <span className="min-w-0 truncate text-secondary">@{post.author.handle}</span>
        <time className="shrink-0 text-secondary" dateTime={post.createdAt}>
          · {relativeTime(post.createdAt)}
        </time>
      </div>
      <PostText className="line-clamp-4" fragments={post.text} />
      <PostMedia media={post.media.slice(0, 1)} />
    </div>
  );
}
