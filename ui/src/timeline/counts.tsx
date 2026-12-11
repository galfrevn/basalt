import type { Counts } from "@basalt/sdk";
import { BarChart3, Heart, MessageCircle, Repeat2, Share, type LucideIcon } from "lucide-react";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { compactNumber } from "./number";

type Count = {
  key: string;
  singular: string;
  plural: string;
  value: number | null;
  Icon: LucideIcon;
  tone: string;
  halo: string;
};

const iconClass = "size-icon-action";

function counted({ replies, reposts, likes, views }: Counts): Count[] {
  return [
    {
      key: "replies",
      singular: "reply",
      plural: "replies",
      value: replies,
      Icon: MessageCircle,
      tone: "hover:text-tone-sky",
      halo: "group-hover:bg-tone-sky-subtle",
    },
    {
      key: "reposts",
      singular: "repost",
      plural: "reposts",
      value: reposts,
      Icon: Repeat2,
      tone: "hover:text-tone-green",
      halo: "group-hover:bg-tone-green-subtle",
    },
    {
      key: "likes",
      singular: "like",
      plural: "likes",
      value: likes,
      Icon: Heart,
      tone: "hover:text-tone-pink",
      halo: "group-hover:bg-tone-pink-subtle",
    },
    {
      key: "views",
      singular: "view",
      plural: "views",
      value: views,
      Icon: BarChart3,
      tone: "hover:text-tone-sky",
      halo: "group-hover:bg-tone-sky-subtle",
    },
  ];
}

const transition = "transition-colors ease-standard motion-reduce:transition-none";

export function PostCounts({ counts, onOpen }: { counts: Counts; onOpen: () => void }) {
  return (
    <div className="mt-space-1 flex h-action items-center text-sm text-secondary tabular-nums">
      {counted(counts).map(({ key, singular, plural, value, Icon, tone, halo }) => (
        <div className="flex min-w-0 flex-1" key={key}>
          {value !== null && (
            <span
              className={classes("group flex h-action items-center gap-space-1", transition, tone)}
            >
              <span className="relative grid place-items-center">
                <span
                  className={classes("absolute -inset-action-inset rounded-pill", transition, halo)}
                  aria-hidden="true"
                />
                <Icon
                  className={classes("relative", iconClass)}
                  strokeWidth={stroke.regular}
                  aria-hidden="true"
                />
              </span>
              <span className="sr-only">
                {`${value.toLocaleString("en-US")} ${value === 1 ? singular : plural}`}
              </span>
              {value > 0 && <span aria-hidden="true">{compactNumber(value)}</span>}
            </span>
          )}
        </div>
      ))}
      <Tooltip content="Open in browser">
        <button
          className={classes(
            "-mr-action-inset grid size-action shrink-0 cursor-pointer place-items-center rounded-pill text-secondary hover:bg-tone-sky-subtle hover:text-tone-sky",
            transition,
          )}
          type="button"
          aria-label="Open in browser"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
        >
          <Share className={iconClass} strokeWidth={stroke.regular} aria-hidden="true" />
        </button>
      </Tooltip>
    </div>
  );
}
