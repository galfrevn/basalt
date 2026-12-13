import type { Post } from "@basalt/sdk";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRef, useState } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Kbd } from "@/components/arc/kbd/kbd";
import { useComposing, useHost, useSnapshotValue } from "@/host/context";
import { findPost } from "@/host/posts";
import { classes } from "@/styles/classes";
import { avatarSize } from "@/styles/images";
import { stroke } from "@/styles/icons";
import { Fragments, hasText } from "@/timeline/text";
import { relativeTime } from "@/timeline/time";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const limit = 280;

function Parent({ post }: { post: Post }) {
  const host = useHost();
  return (
    <div className="flex flex-col gap-space-1 rounded-media bg-surface-muted p-space-3 shadow-ring-subtle">
      <span className="flex items-center gap-snug text-[13px]">
        <Avatar
          className="size-avatar-small! shrink-0 border-0! bg-placeholder! text-2xs! text-secondary!"
          name={post.author.name}
          {...(post.author.avatar
            ? { src: host.transport.image(post.author.avatar, avatarSize.small) }
            : {})}
        />
        <b className="font-semibold text-foreground">{post.author.name}</b>
        <span className="text-muted">
          @{post.author.handle} · {relativeTime(post.createdAt)}
        </span>
      </span>
      {hasText(post.text) && (
        <p className="m-0 line-clamp-3 whitespace-pre-wrap break-words text-sm text-soft leading-[20px]">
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
  const hasTextContent = text.trim().length > 0;
  const isOverLimit = left < 0;
  const isSendable = hasTextContent && !isOverLimit;
  const handleName = parent ? parent.author.handle : "";
  const isOpen = composing !== null && found !== null;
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
    <DialogPrimitive.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogPrimitive.Portal>
        {isOpen && (
          <>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim" />
            <DialogPrimitive.Content
              className={classes(
                "fixed top-[140px] z-51 flex flex-col rounded-dialog bg-surface-raised shadow-dialog outline-hidden",
                "left-1/2 -translate-x-1/2",
                "w-[min(calc(100vw-64px),560px)]",
              )}
              aria-label="Reply"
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
              <DialogPrimitive.Title className="sr-only">Reply</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                Replying to @{handleName}
              </DialogPrimitive.Description>
              <div className="flex items-center gap-cozy pt-context pr-context pl-space-5">
                <div className="flex flex-1 flex-col">
                  <h2 className="m-0 text-[15px] font-semibold">Reply</h2>
                  <span className="text-xs text-muted">
                    Replying to <span className="text-accent">@{handleName}</span>
                  </span>
                </div>
                <DialogPrimitive.Close
                  className="grid size-title-action shrink-0 cursor-pointer place-items-center rounded-control text-secondary transition-colors ease-standard hover:text-foreground motion-reduce:transition-none"
                  aria-label="Close"
                >
                  <Icon
                    glyph={glyph.close}
                    size={14}
                    strokeWidth={stroke.regular}
                    aria-hidden="true"
                  />
                </DialogPrimitive.Close>
              </div>
              {parent && (
                <div className="mx-space-5 mt-context">
                  <Parent post={parent} />
                </div>
              )}
              <label className="block px-space-5 pt-context">
                <span className="sr-only">Your reply</span>
                <textarea
                  ref={editor}
                  className="w-full resize-none border-none bg-transparent p-0 text-[16px] leading-[24px] text-foreground outline-hidden placeholder:text-muted"
                  rows={4}
                  placeholder="Your reply"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
                    event.preventDefault();
                    send();
                  }}
                />
              </label>
              <div className="mt-snug flex items-center gap-cozy border-t border-border pt-cozy pr-context pb-context pl-space-5">
                <span className="flex-1 text-xs text-muted tabular-nums">
                  {isOverLimit ? `${-left} characters over the limit` : `${left} characters left`}
                </span>
                <Kbd keys="mod+Enter" size="sm" />
                <button
                  className="pressable inline-flex h-control shrink-0 cursor-pointer items-center rounded-pill bg-foreground px-space-4 text-[13px] font-semibold text-inverse-foreground transition-opacity ease-standard disabled:cursor-default disabled:opacity-50 motion-reduce:transition-none"
                  type="button"
                  disabled={!isSendable}
                  onClick={send}
                >
                  Reply
                </button>
              </div>
            </DialogPrimitive.Content>
          </>
        )}
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
