import type { EntryIdentifier, Post } from "@basalt/sdk";
import * as Popover from "@radix-ui/react-popover";
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { withWord } from "@/filters/chips";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { plainText } from "@/timeline/text";
import { menuGroups, type MenuItem } from "./items";
import { candidateWords } from "./words";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

interface Point {
  readonly left: number;
  readonly top: number;
}

const pointerGap = 6;

const itemClass =
  "flex h-control w-full cursor-pointer items-center gap-cozy rounded-item px-cozy text-sm text-foreground hover:bg-menu-hover focus:bg-menu-hover";

function focusItem(container: HTMLElement, step: number) {
  const items = [...container.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  if (items.length === 0) return;
  const last = items.length - 1;
  const current = items.indexOf(document.activeElement as HTMLElement);
  const next = current < 0 ? (step > 0 ? 0 : last) : (current + step + items.length) % items.length;
  items[next]?.focus();
}

function Separator() {
  return <div role="separator" className="mx-snug my-space-1 h-divider bg-border" />;
}

function Command({ item, onRun }: { item: MenuItem; onRun: () => void }) {
  return (
    <button type="button" role="menuitem" tabIndex={-1} className={itemClass} onClick={onRun}>
      <Icon
        glyph={item.icon}
        className="shrink-0"
        size={iconSize.item}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <span className="flex-1 text-left whitespace-nowrap">{item.label}</span>
      {item.caption !== null && (
        <span className="font-mono text-key text-muted">{item.caption}</span>
      )}
    </button>
  );
}

function Words({ post, onPick }: { post: Post; onPick: (word: string) => void }) {
  const filtered = useSnapshotValue((snapshot) => snapshot.preferences.filters.words);
  const words = candidateWords(plainText(post.text), filtered);
  return (
    <>
      <p role="presentation" className="flex h-control items-center px-cozy text-xs text-muted">
        {words.length === 0 ? "Every word of this post is filtered." : "Filter a word"}
      </p>
      {words.map((word) => (
        <button
          key={word}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={itemClass}
          onClick={() => onPick(word)}
        >
          <span className="flex-1 text-left whitespace-nowrap">{word}</span>
        </button>
      ))}
    </>
  );
}

export function PostMenu({ entry, post }: { entry: EntryIdentifier; post: Post }) {
  const host = useHost();
  const [point, setPoint] = useState<Point | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [isPicking, setPicking] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const row = trigger.current?.closest("article");
    if (!row) return;
    const open = (event: MouseEvent) => {
      event.preventDefault();
      host.selection.set(entry);
      setPoint({ left: event.clientX, top: event.clientY });
      setPicking(false);
      setOpen(true);
    };
    row.addEventListener("contextmenu", open);
    return () => row.removeEventListener("contextmenu", open);
  }, [entry, host]);

  const close = () => {
    setOpen(false);
    setPoint(null);
    setPicking(false);
  };

  const run = (item: MenuItem) => {
    if (item.action.kind === "words") {
      setPicking(true);
      return;
    }
    close();
    void host.commands.run(item.action.command);
  };

  const pick = (word: string) => {
    close();
    const filters = host.snapshot.preferences.filters;
    const { enabled, words } = filters;
    void host.filter.setRules({
      ...filters,
      enabled: enabled.includes("words") ? [...enabled] : [...enabled, "words"],
      words: [...withWord(words, word)],
    });
  };

  return (
    <Popover.Root
      open={isOpen}
      onOpenChange={(next) => {
        setOpen(next);
        setPicking(false);
        if (!next) setPoint(null);
      }}
    >
      {point !== null &&
        createPortal(
          <Popover.Anchor
            className="pointer-events-none fixed"
            style={{ left: point.left + pointerGap, top: point.top }}
          />,
          document.body,
        )}
      <Popover.Trigger
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-label={`More for the post of ${post.author.name}`}
        className="-m-space-1 ml-auto flex cursor-pointer rounded-pill p-space-1 text-muted transition-colors ease-standard hover:text-foreground motion-reduce:transition-none"
        onClick={(event) => {
          event.stopPropagation();
          host.selection.set(entry);
        }}
      >
        <Icon
          glyph={glyph.more}
          className="size-icon-action"
          fill="currentColor"
          strokeWidth={0}
          aria-hidden="true"
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          role="menu"
          aria-label={isPicking ? "Words of this post" : "Post actions"}
          side="bottom"
          align={point === null ? "end" : "start"}
          sideOffset={pointerGap}
          collisionPadding={10}
          className="z-80 flex max-h-(--radix-popover-content-available-height) w-menu origin-(--radix-popover-content-transform-origin) animate-menu flex-col overflow-y-auto rounded-panel bg-menu p-space-1 shadow-menu"
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault();
            focusItem(event.currentTarget, event.key === "ArrowDown" ? 1 : -1);
          }}
        >
          {isPicking ? (
            <Words post={post} onPick={pick} />
          ) : (
            menuGroups(host.commands.list(), post.author.handle).map((group, position) => (
              <Fragment key={group[0]?.label ?? position}>
                {position > 0 && <Separator />}
                {group.map((item) => (
                  <Command key={item.label} item={item} onRun={() => run(item)} />
                ))}
              </Fragment>
            ))
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
