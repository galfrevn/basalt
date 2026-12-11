import type { Post } from "@basalt/sdk";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Byline } from "./author";
import { PostMedia } from "./media";
import { PostText } from "./text";

export function Quote({ post }: { post: Post }) {
  return (
    <div className="mt-space-3 overflow-hidden rounded-media border border-border transition-colors hover:bg-hover motion-reduce:transition-none">
      <div className="px-space-3 pt-space-3">
        <div className="flex min-w-0 items-center gap-space-1">
          <Avatar
            className="size-avatar-small! shrink-0"
            name={post.author.name}
            {...(post.author.avatar ? { src: post.author.avatar } : {})}
          />
          <Byline author={post.author} createdAt={post.createdAt} />
        </div>
        <PostText className="line-clamp-4" fragments={post.text} />
      </div>
      {post.media.length > 0 ? (
        <PostMedia className="rounded-none border-x-0 border-b-0" media={post.media.slice(0, 1)} />
      ) : (
        <div className="pb-space-3" />
      )}
    </div>
  );
}
