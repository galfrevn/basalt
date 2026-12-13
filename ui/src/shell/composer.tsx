import type { Post } from "@basalt/sdk";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef, useState } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import { useComposing, useHost, useSnapshotValue } from "@/host/context";
import { findPost } from "@/host/posts";
import { classes } from "@/styles/classes";
import { avatarSize } from "@/styles/images";
import { stroke } from "@/styles/icons";
import { AuthorAvatar } from "@/timeline/author";
import { Fragments, hasText } from "@/timeline/text";

const limit = 280;

function Parent({ post }: { post: Post }) {
  return (
    <div className="flex flex-col gap-space-1 rounded-media bg-surface-muted p-space-3 shadow-ring">
      <span className="flex items-center gap-space-2 text-[13px]">
        <AuthorAvatar
          author={post.author}
          size={avatarSize.small}
          className="size-avatar-small shrink-0"
          isBesideName
        />
        <b className="font-semibold text-foreground">{post.author.name}</b>
        <span className="text-muted">
          @{post.author.handle} · {post.createdAt}
        </span>
      </span>
      {hasText(post.text) && (
        <p className="m-0 line-clamp-3 whitespace-pre-wrap break-words text-sm text-secondary leading-[20px]">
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
                "fixed z-51 flex flex-col rounded-surface shadow-floating outline-hidden",
                "left-1/2 -translate-x-1/2",
                "w-[min(calc(100vw-64px),560px)]",
              )}
              style={{
                top: 140,
                background: "#16181C",
                boxShadow: "inset 0 0 0 1px #2F3336, 0 24px 64px rgba(0,0,0,.7)",
              }}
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
              <div className="flex items-center gap-space-3 px-space-5 pt-space-4">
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
                  <X size={14} strokeWidth={stroke.regular} aria-hidden="true" />
                </DialogPrimitive.Close>
              </div>
              {parent && (
                <div className="mx-space-5 mt-space-4">
                  <Parent post={parent} />
                </div>
              )}
              <label className="block px-space-5 pt-space-4">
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
              <div className="flex items-center gap-space-3 border-t border-border px-space-5 py-space-4 mt-space-2">
                <span className="flex-1 text-xs text-muted tabular-nums">
                  {isOverLimit ? `${-left} characters over the limit` : `${left} characters left`}
                </span>
                <Kbd keys="mod+Enter" size="sm" />
                <button
                  className="pressable inline-flex h-control shrink-0 cursor-pointer items-center rounded-pill bg-foreground px-space-4 text-[13px] font-semibold text-surface transition-opacity ease-standard disabled:cursor-default disabled:opacity-50 motion-reduce:transition-none"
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
