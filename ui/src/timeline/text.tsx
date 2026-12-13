import type { Fragment } from "@basalt/sdk";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useHost } from "@/host/context";
import { linkAnchor, personAnchor } from "@/host/hover";
import { classes } from "@/styles/classes";

const measurements = new Map<string, boolean>();

export function isOverflowing(scrollHeight: number, clientHeight: number): boolean {
  return scrollHeight > clientHeight;
}

export function isHiddenLink(bottom: number, clampBottom: number): boolean {
  return bottom > clampBottom;
}

export function measureText(
  identifier: string,
  text: string,
  font: string,
  element: Pick<HTMLElement, "clientWidth" | "clientHeight" | "scrollHeight">,
): boolean {
  const key = JSON.stringify([identifier, text, element.clientWidth, font]);
  let result = measurements.get(key);
  if (result === undefined) {
    result = isOverflowing(element.scrollHeight, element.clientHeight);
    measurements.set(key, result);
  }
  return result;
}

export function restorePostPosition(post: {
  getBoundingClientRect: () => { top: number };
  scrollIntoView: (options: ScrollIntoViewOptions) => void;
}) {
  if (post.getBoundingClientRect().top < 0)
    post.scrollIntoView({ block: "start", behavior: "instant" });
}

export function fragmentLabel(fragment: Extract<Fragment, { target: string }>): string {
  if (fragment.kind === "link") return fragment.label;
  const prefix = fragment.kind === "mention" ? "@" : "#";
  const raw = fragment.kind === "mention" ? fragment.handle : fragment.label;
  return raw.startsWith(prefix) ? raw : `${prefix}${raw}`;
}

function namePattern(names: readonly string[]): RegExp | null {
  const found = names
    .filter((name) => name.trim().length > 0)
    .toSorted((left, right) => right.length - left.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (found.length === 0) return null;
  return new RegExp(
    `(?<![\\p{L}\\p{N}\\p{M}_])(?:${found.join("|")})(?![\\p{L}\\p{N}\\p{M}_])`,
    "u",
  );
}

export function markedNames(value: string, names: readonly string[]): ReactNode[] {
  const pattern = namePattern(names);
  const parts: ReactNode[] = [];
  let rest = value;
  while (rest.length > 0) {
    const match = pattern === null ? null : rest.match(pattern);
    if (match === null) {
      parts.push(rest);
      break;
    }
    const [name] = match;
    const at = match.index ?? 0;
    if (at > 0) parts.push(rest.slice(0, at));
    parts.push(
      <strong key={parts.length} className="font-semibold text-foreground">
        {name}
      </strong>,
    );
    rest = rest.slice(at + name.length);
  }
  return parts;
}

export function plainText(fragments: Fragment[]): string {
  return fragments
    .map((fragment) => ("text" in fragment ? fragment.text : fragmentLabel(fragment)))
    .join("");
}

export function hasText(fragments: Fragment[]): boolean {
  return fragments.some((fragment) => fragment.kind !== "text" || fragment.text.trim() !== "");
}

export function Fragments({
  fragments,
  isLinkExpanded = false,
}: {
  fragments: Fragment[];
  isLinkExpanded?: boolean;
}) {
  const host = useHost();
  return fragments.map((fragment, position) =>
    fragment.kind === "text" ? (
      <span key={position}>{fragment.text}</span>
    ) : fragment.kind === "code" ? (
      <code key={position} className="rounded-control bg-surface-muted px-space-1 font-mono">
        {fragment.text}
      </code>
    ) : fragment.kind === "codeBlock" ? (
      <span
        key={position}
        className="my-space-2 block min-w-0 rounded-control bg-surface-muted p-space-2"
      >
        <button
          type="button"
          className="block cursor-pointer text-xs text-secondary hover:text-foreground"
          onClick={(event) => {
            event.stopPropagation();
            void host.share
              .copy(fragment.text)
              .catch(() => host.failure.set("The code could not be copied."));
          }}
        >
          Copy
        </button>
        <code
          className="block overflow-x-auto whitespace-pre font-mono"
          tabIndex={0}
          aria-label={fragment.language ? `${fragment.language} code` : "Code block"}
        >
          {fragment.text}
        </code>
      </span>
    ) : (
      <a
        key={position}
        href={fragment.target}
        {...(fragment.kind === "mention"
          ? personAnchor(fragment.handle)
          : fragment.kind === "link"
            ? linkAnchor(fragment.target)
            : {})}
        className="text-link underline-offset-2 hover:underline"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (fragment.kind === "mention")
            host.navigation.open({ kind: "profile", handle: fragment.handle, tab: "posts" });
          else if (fragment.kind === "link" && event.altKey && host.links.isEnabled)
            host.links.read(fragment.target);
          else void host.links.open(fragment.target);
        }}
      >
        {isLinkExpanded && fragment.kind === "link" ? fragment.target : fragmentLabel(fragment)}
      </a>
    ),
  );
}

export function PostText({
  identifier,
  fragments,
  className,
}: {
  identifier: string;
  fragments: Fragment[];
  className?: string;
}) {
  const [isExpanded, setExpanded] = useState(false);
  const [isLong, setLong] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const shouldRestore = useRef(false);
  const contentIdentifier = useId();
  const textKey = JSON.stringify(fragments);
  useLayoutEffect(() => {
    const element = content.current;
    if (!element || isExpanded) return;
    let lastKey = "";
    const measure = () => {
      if (!element.clientWidth) return;
      const style = getComputedStyle(element);
      const font = `${style.font} ${style.letterSpacing} ${style.lineHeight}`;
      const key = JSON.stringify([identifier, textKey, element.clientWidth, font]);
      if (key === lastKey) return;
      lastKey = key;
      setLong(measureText(identifier, textKey, font, element));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [identifier, textKey, isExpanded]);
  useLayoutEffect(() => {
    if (isExpanded || !shouldRestore.current) return;
    shouldRestore.current = false;
    const post = content.current?.closest("article");
    if (post) restorePostPosition(post);
  }, [isExpanded]);
  if (!hasText(fragments)) return null;
  return (
    <div className={classes("text-base text-foreground", className)}>
      <div
        id={contentIdentifier}
        ref={content}
        className={classes(
          "whitespace-pre-wrap wrap-break-word",
          !isExpanded && "line-clamp-(--post-text-lines)",
        )}
        onFocusCapture={(event) => {
          if (
            isLong &&
            !isExpanded &&
            event.target instanceof HTMLAnchorElement &&
            isHiddenLink(
              event.target.getBoundingClientRect().bottom,
              event.currentTarget.getBoundingClientRect().bottom,
            )
          )
            setExpanded(true);
        }}
      >
        <Fragments fragments={fragments} />
      </div>
      {isLong && (
        <button
          type="button"
          className="cursor-pointer text-link text-sm hover:underline"
          aria-expanded={isExpanded}
          aria-controls={contentIdentifier}
          onClick={() => {
            shouldRestore.current = isExpanded;
            setExpanded(!isExpanded);
          }}
        >
          {isExpanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
