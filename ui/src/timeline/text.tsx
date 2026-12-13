import type { EntryIdentifier, Fragment } from "@basalt/sdk";
import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFind, useHost } from "@/host/context";
import { linkAnchor, personAnchor } from "@/host/hover";
import { marksOf, pieces, unmarked, type Marks } from "@/find/marks";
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

type Span = { start: number; end: number };

const listJoint = /^(?:,\s+(?:and\s+)?|\s+and\s+)$/u;
const othersTail = /^,?\s+and\s+[\d.,]+[KM]?\s+others?(?![\p{L}\p{N}\p{M}_])/u;

function nameSpans(value: string, names: readonly string[]): Span[] {
  const found = names
    .filter((name) => name.trim().length > 0)
    .toSorted((left, right) => right.length - left.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (found.length === 0) return [];
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}\\p{M}_])(?:${found.join("|")})(?![\\p{L}\\p{N}\\p{M}_])`,
    "gu",
  );
  return [...value.matchAll(pattern)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
}

function actorSpans(value: string, names: readonly string[]): Span[] {
  const clauses: Span[] = [];
  for (const span of nameSpans(value, names)) {
    const last = clauses.at(-1);
    if (last !== undefined && listJoint.test(value.slice(last.end, span.start)))
      last.end = span.end;
    else clauses.push({ ...span });
  }
  for (const clause of clauses) {
    clause.end += othersTail.exec(value.slice(clause.end))?.[0].length ?? 0;
  }
  return clauses;
}

function bolded(value: string, spans: readonly Span[]): ReactNode[] {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const span of spans) {
    if (span.start > at) parts.push(value.slice(at, span.start));
    parts.push(
      <strong key={parts.length} className="font-semibold text-foreground">
        {value.slice(span.start, span.end)}
      </strong>,
    );
    at = span.end;
  }
  if (at < value.length) parts.push(value.slice(at));
  return parts;
}

export function markedNames(value: string, names: readonly string[]): ReactNode[] {
  return bolded(value, nameSpans(value, names));
}

export function markedActors(value: string, names: readonly string[]): ReactNode[] {
  return bolded(value, actorSpans(value, names));
}

export function plainText(fragments: Fragment[]): string {
  return fragments
    .map((fragment) => ("text" in fragment ? fragment.text : fragmentLabel(fragment)))
    .join("");
}

export function hasText(fragments: Fragment[]): boolean {
  return fragments.some((fragment) => fragment.kind !== "text" || fragment.text.trim() !== "");
}

function placed(fragments: Fragment[]): { fragment: Fragment; label: string; start: number }[] {
  const shown: { fragment: Fragment; label: string; start: number }[] = [];
  for (const fragment of fragments) {
    const label = "text" in fragment ? fragment.text : fragmentLabel(fragment);
    const last = shown[shown.length - 1];
    shown.push({ fragment, label, start: last ? last.start + last.label.length : 0 });
  }
  return shown;
}

function Marked({ text, start, marks }: { text: string; start: number; marks: Marks }) {
  if (marks.ranges.length === 0) return text;
  return pieces(text, marks.ranges, start).map((piece, position) =>
    piece.isMarked ? (
      <mark
        key={position}
        className={classes(
          "rounded-mark px-px",
          marks.isCurrent
            ? "bg-find-current text-find-current-foreground"
            : "bg-find-mark text-inherit",
        )}
      >
        {piece.text}
      </mark>
    ) : (
      <span key={position}>{piece.text}</span>
    ),
  );
}

export function Fragments({
  fragments,
  isLinkExpanded = false,
  marks = unmarked,
}: {
  fragments: Fragment[];
  isLinkExpanded?: boolean;
  marks?: Marks;
}) {
  const host = useHost();
  return placed(fragments).map(({ fragment, label, start }, position) =>
    fragment.kind === "text" ? (
      <span key={position}>
        <Marked text={label} start={start} marks={marks} />
      </span>
    ) : fragment.kind === "code" ? (
      <code key={position} className="rounded-control bg-surface-muted px-space-1 font-mono">
        <Marked text={label} start={start} marks={marks} />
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
        {isLinkExpanded && fragment.kind === "link" ? (
          fragment.target
        ) : (
          <Marked text={label} start={start} marks={marks} />
        )}
      </a>
    ),
  );
}

export function PostText({
  identifier,
  entry,
  fragments,
  className,
}: {
  identifier: string;
  entry?: EntryIdentifier;
  fragments: Fragment[];
  className?: string;
}) {
  const marks = marksOf(useFind(), entry).text;
  const [isExpanded, setExpanded] = useState(false);
  if (!isExpanded && marks.isCurrent && marks.ranges.length > 0) setExpanded(true);
  const [isLong, setLong] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const shouldRestore = useRef(false);
  const contentIdentifier = useId();
  const textKey = useMemo(() => JSON.stringify(fragments), [fragments]);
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
        <Fragments fragments={fragments} marks={marks} />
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
