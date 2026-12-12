import type { Post } from "@basalt/sdk";
import { memo } from "react";
import { Button } from "@/components/arc/button/button";
import { Feed } from "@/components/feed/feed";
import { useHost } from "@/host/context";
import { Screen } from "@/shell/screen";
import { avatarSize } from "@/styles/images";
import { AuthorAvatar } from "@/timeline/author";
import { PostMedia } from "@/timeline/media";
import { Quote } from "@/timeline/quote";
import { Fragments } from "@/timeline/text";
import { fullTime } from "@/timeline/time";

const identify = (post: Post) => post.identifier;
const estimate = (post: Post) =>
  100 + post.text.length * 40 + (post.media.length ? 300 : 0) + (post.quote ? 120 : 0);
const nothing = () => {};

const Passage = memo(function Passage({ post }: { post: Post }) {
  return (
    <article className="px-space-6 pb-space-6 text-lg text-foreground">
      <div className="whitespace-pre-wrap wrap-break-word">
        <Fragments fragments={post.text} isLinkExpanded />
      </div>
      <PostMedia media={post.media} />
      {post.quote && (
        <blockquote>
          <Quote post={post.quote} />
        </blockquote>
      )}
    </article>
  );
});

const renderPassage = (post: Post) => <Passage post={post} />;

export function Reader({ posts }: { posts: Post[] }) {
  const host = useHost();
  const first = posts[0];
  if (!first) return null;
  return (
    <Screen
      title="Article"
      label="Article"
      onBack={host.reader.close}
      actions={
        <Button variant="ghost" size="sm" onClick={() => void host.reader.copy()}>
          Copy as Markdown
        </Button>
      }
    >
      <div className="flex max-w-column flex-1 flex-col">
        <Feed
          label="Article"
          items={posts}
          identify={identify}
          estimate={estimate}
          renderRow={renderPassage}
          selected={null}
          isBusy={false}
          isActive
          isEndEnabled={false}
          onEndReached={nothing}
          header={
            <div className="flex items-center gap-space-3 px-space-6 pt-space-8 pb-space-8">
              <AuthorAvatar
                author={first.author}
                size={avatarSize.regular}
                className="size-avatar"
              />
              <div>
                <div className="font-bold text-foreground">{first.author.name}</div>
                <div className="text-secondary">@{first.author.handle}</div>
              </div>
            </div>
          }
        >
          <footer className="px-space-6 py-space-8 text-sm text-secondary">
            <time dateTime={first.createdAt}>{fullTime(first.createdAt)}</time>
            <span aria-hidden="true"> · </span>
            <button
              type="button"
              className="cursor-pointer text-link hover:underline"
              onClick={() => void host.feed.browse(first.identifier)}
            >
              Open in browser
            </button>
          </footer>
        </Feed>
      </div>
    </Screen>
  );
}
