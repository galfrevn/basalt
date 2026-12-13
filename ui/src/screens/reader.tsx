import type { Post } from "@basalt/sdk";
import { memo } from "react";
import { Feed } from "@/components/feed/feed";
import { useHost } from "@/host/context";
import { Screen } from "@/shell/screen";
import { avatarSize } from "@/styles/images";
import { AuthorAvatar } from "@/timeline/author";
import { PostMedia } from "@/timeline/media";
import { Quote } from "@/timeline/quote";
import { Fragments } from "@/timeline/text";
import { fullTime, readingTime } from "@/timeline/time";

const identify = (post: Post) => post.identifier;
const estimate = (post: Post) =>
  100 + post.text.length * 40 + (post.media.length ? 300 : 0) + (post.quote ? 120 : 0);
const nothing = () => {};

function postCountAndReading(posts: Post[]): string {
  const count = posts.length;
  const totalWords = posts.reduce((total, post) => {
    const text = post.text
      .map((fragment) => ("text" in fragment ? fragment.text : ""))
      .join(" ")
      .trim();
    return total + (text ? text.split(/\s+/).length : 0);
  }, 0);
  const minutes = Math.max(1, Math.ceil(totalWords / 225));
  return `${count} ${count === 1 ? "post" : "posts"} · ${readingTime(minutes)}`;
}

const Passage = memo(function Passage({ post }: { post: Post }) {
  return (
    <article className="px-space-12 pb-space-6">
      <div className="whitespace-pre-wrap wrap-break-word text-lg leading-reading">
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
      crumbs={[{ title: "Post", open: host.reader.close }]}
      onBack={host.reader.close}
      actions={
        <button
          type="button"
          className="flex h-title-action shrink-0 cursor-pointer items-center gap-snug rounded-control px-cozy text-xs font-medium text-foreground shadow-ring transition-colors ease-standard hover:bg-surface-muted motion-reduce:transition-none"
          onClick={() => void host.reader.copy()}
        >
          Copy as Markdown
        </button>
      }
    >
      <div className="mx-auto flex w-full max-w-article flex-1 flex-col">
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
            <header className="px-space-12 pt-article-top pb-space-6">
              <div className="flex items-center gap-space-3">
                <AuthorAvatar
                  author={first.author}
                  size={avatarSize.row}
                  className="size-avatar-row! text-sm!"
                />
                <div className="flex flex-col">
                  <span className="text-label font-semibold">{first.author.name}</span>
                  <span className="text-sm text-muted">
                    @{first.author.handle} · {postCountAndReading(posts)}
                  </span>
                </div>
              </div>
            </header>
          }
        >
          <footer className="px-space-12 py-space-8 text-sm text-muted">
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
