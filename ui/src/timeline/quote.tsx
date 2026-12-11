import type { Post } from "@basalt/sdk";
import { PostMedia } from "./media";
import { PostText } from "./text";

export function Quote({ post }: { post: Post }) {
  return (
    <div className="quote">
      <div className="author-line">
        <span className="author-name">{post.author.name}</span>
        <span className="secondary">@{post.author.handle}</span>
      </div>
      <PostText fragments={post.text} />
      <PostMedia media={post.media.slice(0, 1)} />
    </div>
  );
}
