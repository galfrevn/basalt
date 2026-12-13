import type { EntryIdentifier, Post } from "@basalt/sdk";
import { marksOf } from "@/find/marks";
import { useFind, useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { avatarSize } from "@/styles/images";
import { AuthorAvatar, Byline } from "./author";
import { PostMedia } from "./media";
import { Fragments, hasText } from "./text";

export function Quote({ post, entry }: { post: Post; entry?: EntryIdentifier }) {
  const host = useHost();
  const marks = marksOf(useFind(), entry).quoted;
  const isTextShown = hasText(post.text);
  const isMediaShown = post.media.length > 0;
  return (
    <article
      className="mt-space-2 overflow-hidden rounded-media shadow-ring [--focus-outline-offset:var(--focus-outline-inset)]"
      aria-label={`Quoted post from ${post.author.name}`}
      tabIndex={0}
      onDoubleClick={(event) => {
        event.stopPropagation();
        if (!(event.target as HTMLElement).closest("a, button, video"))
          host.navigation.open({ kind: "post", identifier: post.identifier });
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || event.key !== "Enter") return;
        event.preventDefault();
        event.stopPropagation();
        host.navigation.open({ kind: "post", identifier: post.identifier });
      }}
    >
      <div
        className={classes(
          "flex flex-col gap-space-1 px-space-3 pt-space-3",
          !isMediaShown && "pb-space-3",
        )}
      >
        <div className="flex min-w-0 items-center gap-space-1">
          <AuthorAvatar
            author={post.author}
            size={avatarSize.small}
            className="size-avatar-small! text-2xs!"
            isBesideName
          />
          <Byline author={post.author} createdAt={post.createdAt} />
        </div>
        {isTextShown && (
          <p className="m-0 line-clamp-4 text-label whitespace-pre-wrap wrap-break-word text-foreground">
            <Fragments fragments={post.text} marks={marks} />
          </p>
        )}
      </div>
      {isMediaShown && <PostMedia className="rounded-none border-0" media={post.media} />}
    </article>
  );
}
