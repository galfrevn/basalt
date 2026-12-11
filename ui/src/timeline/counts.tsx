import type { Counts } from "@basalt/sdk";
import { BarChart3, Heart, MessageCircle, Repeat2, Share } from "lucide-react";
import { compactNumber } from "./number";
import { stroke } from "@/styles/icons";

const iconClass = "size-icon-action";

export function PostCounts({ counts, onOpen }: { counts: Counts; onOpen: () => void }) {
  const items = [
    { label: "Replies", value: counts.replies, Icon: MessageCircle },
    { label: "Reposts", value: counts.reposts, Icon: Repeat2 },
    { label: "Likes", value: counts.likes, Icon: Heart },
    { label: "Views", value: counts.views, Icon: BarChart3 },
  ];
  return (
    <div className="mt-space-1 flex items-center text-sm text-secondary tabular-nums">
      {items.map(({ label, value, Icon }) => (
        <span
          className="flex min-h-space-10 flex-1 items-center gap-space-1"
          key={label}
          aria-label={value === null ? undefined : `${label}: ${value.toLocaleString("en-US")}`}
        >
          {value !== null && (
            <>
              <Icon className={iconClass} strokeWidth={stroke.regular} aria-hidden="true" />
              {value > 0 && compactNumber(value)}
            </>
          )}
        </span>
      ))}
      <button
        className="grid size-space-10 cursor-pointer place-items-center rounded-pill text-secondary transition-colors hover:bg-accent-subtle hover:text-accent"
        type="button"
        aria-label="Open in browser"
        onClick={(event) => {
          event.stopPropagation();
          onOpen();
        }}
      >
        <Share className={iconClass} strokeWidth={stroke.regular} aria-hidden="true" />
      </button>
    </div>
  );
}
