import type { Line, PostIdentifier } from "@basalt/sdk";
import type { CSSProperties } from "react";
import { useHost } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

type Placement = CSSProperties & { "--thread-level"?: number; "--thread-rail"?: number };

function replies(count: number): string {
  return count === 1 ? "1 reply" : `${count} replies`;
}

export function indent(line: Line | null): Placement | undefined {
  return line && line.rails.length > 0 ? { "--thread-level": line.rails.length } : undefined;
}

export function describe(line: Line | null): string | false {
  if (!line) return false;
  const level = line.rails.length;
  return [
    level > 0 && `nested ${level} ${level === 1 ? "level" : "levels"}`,
    line.isCollapsed && `${replies(line.replies)} hidden`,
  ]
    .filter(Boolean)
    .join(", ");
}

export function Rails({ line }: { line: Line }) {
  const level = line.rails.length;
  const rails: Placement[] = line.rails.flatMap((isContinued, rail) =>
    isContinued ? [{ "--thread-rail": rail }] : [],
  );
  const elbow: Placement = { "--thread-rail": level - 1 };
  return (
    <>
      {rails.map((placement) => (
        <span
          key={placement["--thread-rail"]}
          aria-hidden="true"
          className="thread-rail"
          style={placement}
        />
      ))}
      {level > 0 && !line.hasLineAbove && (
        <span aria-hidden="true" className="thread-elbow" style={elbow} />
      )}
    </>
  );
}

export function Fold({ line, post }: { line: Line; post: PostIdentifier }) {
  const host = useHost();
  if (line.replies === 0 || line.isCollapsed) return null;
  const placement: Placement = { "--thread-level": line.rails.length };
  return (
    <button
      type="button"
      className="thread-fold grid size-thread-fold cursor-pointer place-items-center rounded-pill border border-border bg-background text-secondary opacity-0 transition-opacity ease-standard group-hover:opacity-100 group-data-selected:opacity-100 hover:border-accent hover:text-accent focus-visible:opacity-100 motion-reduce:transition-none"
      style={placement}
      aria-label={`Hide ${replies(line.replies)}`}
      aria-expanded="true"
      onClick={() => void host.conversation.setCollapsed(post, true)}
    >
      <Icon
        glyph={glyph.minus}
        size={iconSize.tiny}
        strokeWidth={stroke.strong}
        aria-hidden="true"
      />
    </button>
  );
}

export function Continuation({ line, post }: { line: Line; post: PostIdentifier }) {
  const host = useHost();
  if (!line.isCollapsed && !line.hasMore) return null;
  return (
    <button
      type="button"
      className="mt-cozy h-title-action cursor-pointer self-start rounded-pill px-cozy text-sm font-medium text-accent transition-colors ease-standard hover:bg-accent-subtle motion-reduce:transition-none"
      {...(line.isCollapsed
        ? {
            "aria-expanded": false,
            onClick: () => void host.conversation.setCollapsed(post, false),
          }
        : { onClick: () => host.navigation.open({ kind: "post", identifier: post }) })}
    >
      {line.isCollapsed ? `Show ${replies(line.replies)}` : "Continue this thread"}
    </button>
  );
}
