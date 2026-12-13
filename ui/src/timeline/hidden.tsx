import type { Entry, HiddenEntry, Reason } from "@basalt/sdk";
import type { ReactNode } from "react";
import { useReveal } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const lines: Readonly<Record<Reason["kind"], string>> = {
  hidden: "Hidden by you",
  muted: "From an account you muted",
  word: "Contains a word you filter",
  promoted: "Hidden by your filters",
  bait: "Hidden by your filters",
  emojiReply: "Hidden by your filters",
  youngAccount: "Hidden by your filters",
  repeatedPost: "Hidden by your filters",
};

const rules: Readonly<Record<Reason["kind"], string>> = {
  hidden: "",
  muted: "",
  word: "",
  promoted: "Ads",
  bait: "Engagement bait",
  emojiReply: "Replies with only emoji",
  youngAccount: "Accounts younger than 30 days",
  repeatedPost: "Same post, many accounts",
};

function author(entry: Entry): string {
  if (entry.kind === "post") return `@${entry.post.author.handle}`;
  if (entry.kind === "notification") return entry.notification.people[0]?.handle ?? "";
  return "";
}

export function hiddenChip(hidden: HiddenEntry): string {
  const { reason } = hidden;
  if (reason.kind === "word") return `“${reason.word}”`;
  if (reason.kind === "muted") return author(hidden.entry);
  return rules[reason.kind];
}

export function HiddenRow({ hidden, children }: { hidden: HiddenEntry; children: ReactNode }) {
  const [isShown, show] = useReveal(hidden.identifier);
  const chip = hiddenChip(hidden);
  if (isShown) return children;
  return (
    <div className="flex items-center gap-cozy px-space-4 py-space-3 text-muted text-sm">
      <Icon
        glyph={glyph.hidden}
        size={iconSize.item}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate">{lines[hidden.reason.kind]}</span>
      {chip !== "" && (
        <span className="flex h-status shrink-0 items-center rounded-pill bg-surface-raised px-space-2 font-semibold text-secondary text-status whitespace-nowrap shadow-ring">
          {chip}
        </span>
      )}
      <button
        type="button"
        className="pressable h-chip shrink-0 cursor-pointer rounded-pill px-tab-inset font-semibold text-secondary text-sm transition-colors ease-standard hover:text-foreground motion-reduce:transition-none"
        onClick={(event) => {
          event.stopPropagation();
          show();
        }}
      >
        Show
      </button>
    </div>
  );
}
