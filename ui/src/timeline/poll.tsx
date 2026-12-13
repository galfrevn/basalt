import type { Poll, PostIdentifier } from "@basalt/sdk";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { wholeNumber } from "./number";
import { remainingTime } from "./time";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

function votes(count: number): string {
  return `${wholeNumber(count)} ${count === 1 ? "vote" : "votes"}`;
}

export function pollSummary(poll: Poll, now: Date = new Date()): string {
  const remaining = poll.endsAt === null ? "" : remainingTime(poll.endsAt, now);
  return `${votes(poll.votes)} · ${poll.isFinal || remaining === "" ? "Final results" : remaining}`;
}

export function PostPoll({ poll, post }: { poll: Poll; post: PostIdentifier }) {
  const host = useHost();
  return (
    <div className="mt-space-2 flex flex-col gap-snug">
      <ul className="flex flex-col gap-snug">
        {poll.choices.map((choice) => (
          <li key={choice.label} className="flex">
            <button
              type="button"
              className="relative flex h-poll-choice flex-1 cursor-pointer items-center justify-between gap-space-2 overflow-hidden rounded-item px-cozy text-sm"
              aria-label={`${choice.label}, ${choice.share} percent, ${votes(choice.votes)}${
                choice.isChosen ? ", your vote" : ""
              }`}
              onClick={(event) => {
                event.stopPropagation();
                void host.feed.browse(post);
              }}
            >
              <span
                className={classes(
                  "absolute inset-y-0 left-0 rounded-item",
                  choice.isLeading ? "bg-poll-lead" : "bg-poll-track",
                )}
                style={{ width: `${choice.share}%` }}
                aria-hidden="true"
              />
              <span
                className={classes(
                  "relative min-w-0 truncate",
                  choice.isLeading ? "font-semibold" : "font-normal",
                )}
              >
                {choice.label}
              </span>
              <span className="relative flex shrink-0 items-center gap-snug">
                {choice.isChosen && (
                  <Icon
                    glyph={glyph.check}
                    size={iconSize.status}
                    strokeWidth={stroke.strong}
                    className="text-accent"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={classes(
                    "tabular-nums",
                    choice.isLeading ? "font-semibold" : "font-normal",
                  )}
                  aria-hidden="true"
                >
                  {choice.share}%
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <span className="text-muted text-xs">{pollSummary(poll)}</span>
    </div>
  );
}
