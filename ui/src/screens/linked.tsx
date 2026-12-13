import type { Article, Block, Figure, Inline, Media } from "@basalt/sdk";
import { memo, useEffect, useMemo, useRef } from "react";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { Feed } from "@/components/feed/feed";
import { Spinner } from "@/components/spinner";
import { useHost, useLinked } from "@/host/context";
import { linkAnchor } from "@/host/hover";
import { EmptyAction } from "@/screens/empty";
import { Screen } from "@/shell/screen";
import { iconSize, stroke } from "@/styles/icons";
import { linkParts } from "@/timeline/link";
import { calendarDate, readingTime } from "@/timeline/time";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

type Row = { readonly key: string; readonly block: Block };

const estimatedHeight = {
  line: 28,
  charactersPerLine: 58,
  gap: 20,
  heading: 56,
  code: 20,
  figure: 380,
};

const nothing = () => {};
const identify = (row: Row) => row.key;

function characters(inlines: readonly Inline[]): number {
  return inlines.reduce((total, inline) => total + inline.text.length, 0);
}

function lines(count: number): number {
  return Math.max(1, Math.ceil(count / estimatedHeight.charactersPerLine)) * estimatedHeight.line;
}

function estimate({ block }: Row): number {
  switch (block.kind) {
    case "paragraph":
      return lines(characters(block.inlines)) + estimatedHeight.gap;
    case "heading":
      return estimatedHeight.heading;
    case "list":
      return (
        block.items.reduce((total, item) => total + lines(characters(item)), 0) +
        estimatedHeight.gap
      );
    case "quote":
      return (
        block.paragraphs.reduce((total, paragraph) => total + lines(characters(paragraph)), 0) +
        estimatedHeight.gap
      );
    case "code":
      return block.text.split("\n").length * estimatedHeight.code + estimatedHeight.gap * 2;
    case "figure":
      return estimatedHeight.figure;
  }
}

function asPhoto(figure: Figure): Media {
  return {
    kind: "photo",
    source: figure.source,
    original: figure.source,
    width: figure.width,
    height: figure.height,
    description: figure.description,
  };
}

function Inlines({ inlines }: { inlines: readonly Inline[] }) {
  const host = useHost();
  return inlines.map((inline, position) => {
    switch (inline.kind) {
      case "text":
        return <span key={position}>{inline.text}</span>;
      case "emphasis":
        return <em key={position}>{inline.text}</em>;
      case "strong":
        return (
          <strong key={position} className="font-bold">
            {inline.text}
          </strong>
        );
      case "code":
        return (
          <code
            key={position}
            className="rounded-control bg-surface-muted px-space-1 font-mono text-sm"
          >
            {inline.text}
          </code>
        );
      case "link":
        return (
          <a
            key={position}
            href={inline.target}
            {...linkAnchor(inline.target)}
            className="text-link underline-offset-2 hover:underline"
            onClick={(event) => {
              event.preventDefault();
              if (event.altKey) host.links.read(inline.target);
              else void host.links.open(inline.target);
            }}
          >
            {inline.text}
          </a>
        );
    }
  });
}

function Picture({ figure, isLead = false }: { figure: Figure; isLead?: boolean }) {
  const host = useHost();
  const label = figure.description ? `Open image, ${figure.description}` : "Open image";
  return (
    <figure className="pb-space-5">
      <button
        type="button"
        aria-label={label}
        className="relative block max-h-media-tall w-full cursor-zoom-in overflow-hidden rounded-media border border-border bg-surface-muted"
        style={{ aspectRatio: `${figure.width} / ${figure.height}` }}
        onClick={() => host.media.open([asPhoto(figure)], 0)}
      >
        <img
          className={
            isLead
              ? "absolute inset-0 size-full object-cover"
              : "absolute inset-0 size-full object-contain"
          }
          src={figure.source}
          width={figure.width}
          height={figure.height}
          alt={figure.description ?? ""}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      </button>
      {figure.description && !isLead && (
        <figcaption className="pt-space-2 text-sm text-secondary">{figure.description}</figcaption>
      )}
    </figure>
  );
}

const Passage = memo(function Passage({ block }: { block: Block }) {
  switch (block.kind) {
    case "paragraph":
      return (
        <p className="pb-space-5 text-lg leading-reading whitespace-pre-line text-foreground wrap-break-word">
          <Inlines inlines={block.inlines} />
        </p>
      );
    case "heading": {
      const isLead = block.level <= 1;
      const size = isLead
        ? "text-article leading-article tracking-display"
        : "text-subheading leading-subheading tracking-focal";
      return (
        <div className="mt-snug pb-space-5">
          {isLead ? (
            <h2 className={`m-0 font-bold text-foreground ${size}`}>
              <Inlines inlines={block.inlines} />
            </h2>
          ) : (
            <h3 className={`m-0 font-semibold text-foreground ${size}`}>
              <Inlines inlines={block.inlines} />
            </h3>
          )}
        </div>
      );
    }
    case "list": {
      const List = block.isOrdered ? "ol" : "ul";
      return (
        <List
          className={
            block.isOrdered
              ? "list-decimal space-y-space-2 pr-space-6 pb-space-5 pl-space-10 text-lg leading-reading text-foreground"
              : "list-disc space-y-space-2 pr-space-6 pb-space-5 pl-space-10 text-lg leading-reading text-foreground"
          }
        >
          {block.items.map((item, position) => (
            <li key={position} className="whitespace-pre-line wrap-break-word">
              <Inlines inlines={item} />
            </li>
          ))}
        </List>
      );
    }
    case "quote":
      return (
        <blockquote className="mb-space-5 space-y-space-3 border-l-(length:--spacing-quote-rule) border-accent py-hair-gap pl-space-4 text-lg leading-reading text-secondary">
          {block.paragraphs.map((paragraph, position) => (
            <p key={position} className="whitespace-pre-line wrap-break-word">
              <Inlines inlines={paragraph} />
            </p>
          ))}
        </blockquote>
      );
    case "code":
      return (
        <div className="pb-space-5">
          <pre
            className="overflow-x-auto rounded-panel bg-surface-muted px-space-4 py-control-inset font-mono text-sm leading-code text-foreground shadow-ring-subtle"
            tabIndex={0}
            aria-label="Code block"
          >
            <code>{block.text}</code>
          </pre>
        </div>
      );
    case "figure":
      return <Picture figure={block} />;
  }
});

const renderPassage = (row: Row) => <Passage block={row.block} />;

function Heading({ article }: { article: Article }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  const details = [
    article.byline,
    article.published && calendarDate(article.published),
    readingTime(article.minutes),
  ].filter(Boolean);
  return (
    <header className="pt-article-top pb-space-5">
      <div className="text-sm leading-row font-semibold text-secondary">{article.site}</div>
      <h2
        ref={title}
        tabIndex={-1}
        className="m-0 pt-space-5 text-article font-bold leading-article tracking-display text-foreground outline-none"
      >
        {article.title}
      </h2>
      <div className="pt-space-5 text-sm leading-row text-muted tabular-nums">
        {details.join(" · ")}
      </div>
    </header>
  );
}

function Reading({ article }: { article: Article }) {
  const host = useHost();
  const rows = useMemo(
    () => article.blocks.map((block, position): Row => ({ key: String(position), block })),
    [article],
  );
  return (
    <Feed
      label={article.title}
      items={rows}
      identify={identify}
      estimate={estimate}
      renderRow={renderPassage}
      selected={null}
      isBusy={false}
      isActive
      isEndEnabled={false}
      onEndReached={nothing}
      header={
        <>
          <Heading article={article} />
          {article.image && <Picture figure={article.image} isLead />}
        </>
      }
    >
      <footer className="py-space-8 text-sm text-muted">
        <button
          type="button"
          className="cursor-pointer text-link hover:underline"
          onClick={() => void host.links.open(article.address)}
        >
          Open in browser
        </button>
      </footer>
    </Feed>
  );
}

function useFocusReturn() {
  useEffect(() => {
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
}

export function LinkedScreen() {
  const host = useHost();
  const linked = useLinked();
  useFocusReturn();
  if (linked === null) return null;
  const { site } = linkParts(linked.address);
  return (
    <Screen
      title={site}
      label="Linked article"
      crumbs={[{ title: "Post", open: host.links.close }]}
      onBack={host.links.close}
      actions={
        <div className="flex items-center gap-snug">
          {linked.status === "ready" && (
            <button
              type="button"
              className="flex h-title-action shrink-0 cursor-pointer items-center gap-snug rounded-control px-cozy text-xs font-medium text-foreground shadow-ring transition-colors ease-standard hover:bg-surface-muted motion-reduce:transition-none"
              onClick={() => void host.links.copy()}
            >
              Copy as Markdown
            </button>
          )}
          <a
            href={linked.address}
            aria-label="Open in browser"
            className="grid size-title-action shrink-0 cursor-pointer place-items-center rounded-control text-muted transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none shadow-ring"
            onClick={(event) => {
              event.preventDefault();
              void host.links.open(linked.address);
            }}
          >
            <Icon
              glyph={glyph.outward}
              size={iconSize.action}
              strokeWidth={stroke.regular}
              aria-hidden="true"
            />
          </a>
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-article flex-1 flex-col px-space-12">
        {linked.status === "loading" && (
          <div className="flex justify-center pt-space-16">
            <Spinner className="animate-appear" label={`Reading ${site}`} />
          </div>
        )}
        {linked.status === "failed" && (
          <div role="alert" className="pt-space-16">
            <EmptyState
              icon={
                <Icon
                  glyph={glyph.linkBroken}
                  size={iconSize.rail}
                  strokeWidth={stroke.regular}
                  aria-hidden="true"
                />
              }
              title="This page could not be read here"
              description={linked.reason}
              action={
                <EmptyAction
                  title="Open in browser"
                  onPress={() => void host.links.open(linked.address)}
                />
              }
            />
          </div>
        )}
        {linked.status === "ready" && <Reading article={linked.article} />}
      </div>
    </Screen>
  );
}
