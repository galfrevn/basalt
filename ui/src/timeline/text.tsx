import type { Fragment } from "@basalt/sdk";
import { useId, useMemo, useState } from "react";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";

const clampedLines = 8;
const charactersPerLine = 60;

function label(fragment: Exclude<Fragment, { kind: "text" }>): string {
  if (fragment.kind === "link") return fragment.label;
  const prefix = fragment.kind === "mention" ? "@" : "#";
  const raw = fragment.kind === "mention" ? fragment.handle : fragment.label;
  return raw.startsWith(prefix) ? raw : `${prefix}${raw}`;
}

export function hasText(fragments: Fragment[]): boolean {
  return fragments.some((fragment) => fragment.kind !== "text" || fragment.text.trim() !== "");
}

export function Fragments({ fragments }: { fragments: Fragment[] }) {
  const host = useHost();
  return fragments.map((fragment, position) =>
    fragment.kind === "text" ? (
      <span key={position}>{fragment.text}</span>
    ) : (
      <a
        key={position}
        href={fragment.target}
        className="text-link underline-offset-2 hover:underline"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (fragment.kind === "mention")
            host.navigation.open({ kind: "profile", handle: fragment.handle, tab: "posts" });
          else void host.links.open(fragment.target);
        }}
      >
        {label(fragment)}
      </a>
    ),
  );
}

export function PostText({ fragments, className }: { fragments: Fragment[]; className?: string }) {
  const [isExpanded, setExpanded] = useState(false);
  const contentIdentifier = useId();
  const isLong = useMemo(() => {
    const text = fragments
      .map((fragment) => (fragment.kind === "text" ? fragment.text : label(fragment)))
      .join("");
    return (
      text
        .split("\n")
        .reduce(
          (lines, line) => lines + Math.max(1, Math.ceil(line.length / charactersPerLine)),
          0,
        ) > clampedLines
    );
  }, [fragments]);
  if (!hasText(fragments)) return null;
  return (
    <div className={classes("text-base text-foreground", className)}>
      <div
        id={contentIdentifier}
        className={classes(
          "whitespace-pre-wrap wrap-break-word",
          isLong && !isExpanded && "line-clamp-(--post-text-lines)",
        )}
        onFocusCapture={() => {
          if (isLong && !isExpanded) setExpanded(true);
        }}
      >
        <Fragments fragments={fragments} />
      </div>
      {isLong && (
        <button
          type="button"
          className="text-link hover:underline"
          aria-expanded={isExpanded}
          aria-controls={contentIdentifier}
          onClick={() => setExpanded(!isExpanded)}
        >
          {isExpanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
