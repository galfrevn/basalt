import type { Counts } from "@basalt/sdk";
import { BarChart3, Heart, MessageCircle, Repeat2, Share } from "lucide-react";
import { compactNumber } from "./number";
import { stroke } from "@/styles/icons";

const iconClass = "size-icon-action";

export function PostCounts({ counts, onOpen }: { counts: Counts; onOpen: () => void }) {
  const items = [
    {
      key: "replies",
      singular: "reply",
      plural: "replies",
      value: counts.replies,
      Icon: MessageCircle,
    },
    { key: "reposts", singular: "repost", plural: "reposts", value: counts.reposts, Icon: Repeat2 },
    { key: "likes", singular: "like", plural: "likes", value: counts.likes, Icon: Heart },
    { key: "views", singular: "view", plural: "views", value: counts.views, Icon: BarChart3 },
  ];
  return (
    <div className="mt-space-1 flex items-center text-sm text-secondary tabular-nums">
      {items.map(({ key, singular, plural, value, Icon }) => (
        <span className="flex min-h-space-10 flex-1 items-center gap-space-1" key={key}>
          {value !== null && (
            <>
              <Icon className={iconClass} strokeWidth={stroke.regular} aria-hidden="true" />
              <span className="sr-only">
                {`${value.toLocaleString("en-US")} ${value === 1 ? singular : plural}`}
              </span>
              {value > 0 && <span aria-hidden="true">{compactNumber(value)}</span>}
            </>
          )}
        </span>
      ))}
      <button
        className="grid size-space-10 cursor-pointer place-items-center rounded-pill text-secondary transition-colors hover:bg-accent-subtle hover:text-accent motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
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
