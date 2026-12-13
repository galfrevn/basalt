import type { Post } from "@basalt/sdk";
import { useState } from "react";
import { LazyTooltip } from "@/components/tooltip";
import { useHost, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { compactNumber, wholeNumber } from "./number";
import { Icon } from "@/components/icon";
import { glyph, type Glyph } from "@/styles/glyphs";

type Control = {
  key: string;
  label: string;
  activeLabel: string;
  singular: string;
  plural: string;
  value: number;
  glyph: Glyph;
  tone: string;
  activeTone: string;
  halo: string;
  isActive: boolean | null;
  isFilled: boolean;
  run: () => void;
};

const focalIconClass = "size-icon-focal";

const iconClass = "size-icon-action";
const transition = "transition-colors ease-standard motion-reduce:transition-none";

function usePop(isActive: boolean): boolean {
  const [shown, setShown] = useState({ isActive, isPopping: false });
  if (shown.isActive !== isActive) setShown({ isActive, isPopping: isActive });
  return shown.isPopping;
}

function spoken(value: number, singular: string, plural: string): string {
  return `${wholeNumber(value)} ${value === 1 ? singular : plural}`;
}

function ActionButton({
  control,
  isPending,
  isFocal,
}: {
  control: Control;
  isPending: boolean;
  isFocal: boolean;
}) {
  const { label, activeLabel, singular, plural, value, isActive, isFilled } = control;
  const isPopping = usePop(isFilled && isActive === true);
  const sizeClass = isFocal ? focalIconClass : iconClass;
  return (
    <div className={isFocal ? undefined : "flex min-w-0 flex-1"}>
      <button
        className={classes(
          "group pressable flex cursor-pointer items-center gap-snug rounded-pill",
          isFocal ? "size-focal-action justify-center" : "h-action px-space-2",
          transition,
          isActive ? control.activeTone : "text-muted",
          control.tone,
        )}
        type="button"
        aria-label={`${isActive ? activeLabel : label}, ${spoken(value, singular, plural)}`}
        aria-pressed={isActive ?? undefined}
        aria-busy={isPending || undefined}
        onClick={(event) => {
          event.stopPropagation();
          control.run();
        }}
      >
        <span className="relative grid place-items-center">
          <span
            className={classes(
              "absolute -inset-action-inset rounded-pill",
              transition,
              control.halo,
            )}
            aria-hidden="true"
          />
          <Icon
            glyph={control.glyph}
            className={classes(
              "relative",
              sizeClass,
              isPopping && "animate-pop motion-reduce:animate-none",
            )}
            strokeWidth={stroke.regular}
            fill={isFilled && isActive ? "currentColor" : "none"}
            aria-hidden="true"
          />
        </span>
        {value > 0 && (
          <span className="post-action-count" aria-hidden="true">
            {compactNumber(value)}
          </span>
        )}
      </button>
    </div>
  );
}

export function PostActions({
  post,
  hasCounts = true,
  isFocal = false,
  isDimmed = false,
}: {
  post: Post;
  hasCounts?: boolean;
  isFocal?: boolean;
  isDimmed?: boolean;
}) {
  const host = useHost();
  const { identifier, counts } = post;
  const isPending = useSnapshotValue((snapshot) => snapshot.pending.includes(identifier));
  const shown = (value: number) => (hasCounts ? value : 0);
  const controls: Control[] = [
    {
      key: "reply",
      label: "Reply",
      activeLabel: "Reply",
      singular: "reply",
      plural: "replies",
      value: shown(counts.replies),
      glyph: glyph.reply,
      tone: "hover:text-tone-sky",
      activeTone: "text-tone-sky",
      halo: "group-hover:bg-tone-sky-subtle",
      isActive: null,
      isFilled: false,
      run: () => host.actions.compose(identifier),
    },
    {
      key: "repost",
      label: "Repost",
      activeLabel: "Undo repost",
      singular: "repost",
      plural: "reposts",
      value: shown(counts.reposts),
      glyph: glyph.repost,
      tone: "hover:text-tone-green",
      activeTone: "text-tone-green",
      halo: "group-hover:bg-tone-green-subtle",
      isActive: post.isReposted,
      isFilled: false,
      run: () => void host.actions.repost(identifier),
    },
    {
      key: "like",
      label: "Like",
      activeLabel: "Unlike",
      singular: "like",
      plural: "likes",
      value: shown(counts.likes),
      glyph: glyph.like,
      tone: "hover:text-tone-pink",
      activeTone: "text-tone-pink",
      halo: "group-hover:bg-tone-pink-subtle",
      isActive: post.isLiked,
      isFilled: true,
      run: () => void host.actions.like(identifier),
    },
    {
      key: "bookmark",
      label: "Bookmark",
      activeLabel: "Remove bookmark",
      singular: "bookmark",
      plural: "bookmarks",
      value: shown(counts.bookmarks),
      glyph: glyph.bookmark,
      tone: "hover:text-accent",
      activeTone: "text-accent",
      halo: "group-hover:bg-accent-subtle",
      isActive: post.isBookmarked,
      isFilled: true,
      run: () => void host.actions.bookmark(identifier),
    },
  ];
  if (isFocal) {
    return (
      <>
        {controls.map((control) => (
          <ActionButton key={control.key} control={control} isPending={isPending} isFocal />
        ))}
      </>
    );
  }
  return (
    <div
      className={classes(
        "post-actions -ml-space-2 mt-snug flex h-action max-w-actions items-center justify-between text-xs text-muted tabular-nums",
        isDimmed && "pointer-events-none opacity-dimmed",
      )}
    >
      {controls.map((control) => (
        <ActionButton key={control.key} control={control} isPending={isPending} isFocal={false} />
      ))}
      <div className="flex min-w-0 flex-1">
        {hasCounts && counts.views !== null && (
          <span className="flex h-action items-center gap-snug px-space-2">
            <Icon
              glyph={glyph.views}
              className={iconClass}
              strokeWidth={stroke.regular}
              aria-hidden="true"
            />
            <span className="sr-only">{spoken(counts.views, "view", "views")}</span>
            {counts.views > 0 && (
              <span className="post-action-count" aria-hidden="true">
                {compactNumber(counts.views)}
              </span>
            )}
          </span>
        )}
      </div>
      <LazyTooltip content="Open in browser">
        <button
          className={classes(
            "pressable grid size-action shrink-0 cursor-pointer place-items-center rounded-pill text-muted hover:bg-tone-sky-subtle hover:text-tone-sky",
            transition,
          )}
          type="button"
          aria-label="Open in browser"
          onClick={(event) => {
            event.stopPropagation();
            void host.feed.browse(identifier);
          }}
        >
          <Icon
            glyph={glyph.outward}
            className={iconClass}
            strokeWidth={stroke.regular}
            aria-hidden="true"
          />
        </button>
      </LazyTooltip>
    </div>
  );
}
