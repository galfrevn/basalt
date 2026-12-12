import type { Post } from "@basalt/sdk";
import { useRef, useState } from "react";
import { Button } from "@/components/arc/button/button";
import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { Kbd } from "@/components/arc/kbd/kbd";
import { Textarea } from "@/components/arc/textarea/textarea";
import { useComposing, useHost, useSnapshotValue } from "@/host/context";
import { findPost } from "@/host/posts";
import { avatarSize } from "@/styles/images";
import { AuthorAvatar, Byline } from "@/timeline/author";
import { Fragments, hasText } from "@/timeline/text";

const limit = 280;

function Parent({ post }: { post: Post }) {
  return (
    <div className="rounded-surface border border-border p-space-3">
      <div className="flex min-w-0 items-center gap-space-1">
        <AuthorAvatar
          author={post.author}
          size={avatarSize.small}
          className="size-avatar-small! text-2xs!"
          isBesideName
        />
        <Byline author={post.author} createdAt={post.createdAt} />
      </div>
      {hasText(post.text) && (
        <p className="m-0 line-clamp-3 whitespace-pre-wrap wrap-break-word text-sm text-secondary">
          <Fragments fragments={post.text} />
        </p>
      )}
    </div>
  );
}

function countLeft(text: string): number {
  return limit - [...text].length;
}

export function Composer() {
  const host = useHost();
  const composing = useComposing();
  const found = useSnapshotValue((snapshot) =>
    composing === null ? null : (findPost(snapshot, composing) ?? null),
  );
  const [parent, setParent] = useState<Post | null>(found);
  if (found !== null && found !== parent) setParent(found);
  const [text, setText] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  const left = countLeft(text);
  const isSendable = text.trim().length > 0 && left >= 0;
  const close = () => {
    host.actions.close();
    setText("");
  };
  const send = () => {
    if (!isSendable || composing === null) return;
    void host.actions.reply(composing, text);
    close();
  };
  return (
    <Dialog
      open={composing !== null && found !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        title="Reply"
        description={parent ? `Replying to @${parent.author.handle}` : "Replying"}
        onOpenAutoFocus={(event) => {
          previous.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          event.preventDefault();
          editor.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const origin = previous.current?.isConnected ? previous.current : null;
          const row =
            origin?.closest<HTMLElement>("article[tabindex]") ??
            document.querySelector<HTMLElement>("article[data-selected]");
          row?.focus();
        }}
      >
        <div className="flex flex-col gap-space-4">
          {parent && <Parent post={parent} />}
          <Textarea
            ref={editor}
            label="Your reply"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
              event.preventDefault();
              send();
            }}
            {...(left >= 0
              ? { description: `${left} characters left` }
              : { error: `${-left} characters over the limit` })}
          />
          <div className="flex items-center justify-end gap-space-3 text-sm text-muted">
            <Kbd keys="mod+Enter" size="sm" />
            <Button variant="primary" disabled={!isSendable} onClick={send}>
              Reply
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
