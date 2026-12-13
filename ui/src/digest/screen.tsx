import type { Digest, DigestRules, DigestSectionKind, PostEntry } from "@basalt/sdk";
import { memo, useCallback, useMemo } from "react";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { Feed, type FeedRow } from "@/components/feed/feed";
import { Spinner } from "@/components/spinner";
import { useCurrentSelection, useHost, useSnapshotValue } from "@/host/context";
import { Empty } from "@/screens/empty";
import { Screen } from "@/shell/screen";
import { iconSize, stroke } from "@/styles/icons";
import { Post } from "@/timeline/post";
import { estimatePost } from "@/timeline/timeline";
import { Interests } from "./interests";
import { Summary } from "./summary";
import { Icon } from "@/components/icon";
import { glyph, type Glyph } from "@/styles/glyphs";

const title = "What I missed";
const headingHeight = 40;

const sections: Record<DigestSectionKind, { title: string; icon: Glyph }> = {
  closely: { title: "From people you never want to miss", icon: glyph.personTrusted },
  topics: { title: "Topics you follow", icon: glyph.hash },
  discussed: { title: "Most discussed", icon: glyph.discussion },
  links: { title: "Links", icon: glyph.link },
  media: { title: "Media", icon: glyph.picture },
  rest: { title: "Everything else", icon: glyph.rows },
};

type Row =
  | { kind: "heading"; identifier: string; section: DigestSectionKind; count: number }
  | {
      kind: "post";
      identifier: string;
      section: DigestSectionKind;
      entry: PostEntry;
      position: number;
    };

function rowsOf(digest: Digest): Row[] {
  let position = 0;
  return digest.sections.flatMap((section): Row[] => [
    {
      kind: "heading",
      identifier: `heading-${section.kind}`,
      section: section.kind,
      count: section.entries.length,
    },
    ...section.entries.map((entry): Row => ({
      kind: "post",
      identifier: entry.identifier,
      section: section.kind,
      entry,
      position: ++position,
    })),
  ]);
}

function identify(row: Row): string {
  return row.identifier;
}

function estimate(row: Row): number {
  return row.kind === "heading" ? headingHeight : estimatePost({ kind: "post", ...row.entry });
}

function countLabel(count: number): string {
  return `${count} new ${count === 1 ? "post" : "posts"}`;
}

const Heading = memo(function Heading({
  section,
  count,
}: {
  section: DigestSectionKind;
  count: number;
}) {
  const { title: heading, icon } = sections[section];
  return (
    <h2 className="flex h-row items-center gap-space-2 border-b border-border-subtle bg-surface-muted px-space-6 text-xs font-semibold text-secondary">
      <Icon
        glyph={icon}
        className="text-secondary"
        size={iconSize.action}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate">{heading}</span>
      <span className="text-xs text-muted tabular-nums">{count}</span>
    </h2>
  );
});

const DigestPost = memo(function DigestPost({
  entry,
  position,
  total,
  isSelected,
  isAlwaysShown,
}: {
  entry: PostEntry;
  position: number;
  total: number;
  isSelected: boolean;
  isAlwaysShown: boolean;
}) {
  const host = useHost();
  const { author } = entry.post;
  return (
    <div className="group relative">
      <Post
        entry={entry}
        position={position}
        total={total}
        isSelected={isSelected}
        isLeftOffShown={false}
      />
      {!isAlwaysShown && (
        <Tooltip content="Always show me this person" side="left">
          <button
            className="absolute top-space-2 right-space-3 grid size-context cursor-pointer place-items-center rounded-pill text-secondary opacity-0 transition-opacity ease-standard group-hover:opacity-100 group-has-[[data-selected]]:opacity-100 hover:bg-control-hover hover:text-accent focus-visible:opacity-100 motion-reduce:transition-none"
            type="button"
            aria-label={`Always show me ${author.name}`}
            onClick={() =>
              void host.digest.setRules({
                accounts: [...host.snapshot.preferences.digest.accounts, author.handle],
              })
            }
          >
            <Icon
              glyph={glyph.personAdded}
              size={iconSize.regular}
              strokeWidth={stroke.regular}
              aria-hidden="true"
            />
          </button>
        </Tooltip>
      )}
    </div>
  );
});

function Overview({ digest, rules }: { digest: Digest; rules: DigestRules }) {
  const shown = digest.sections.reduce((total, section) => total + section.entries.length, 0);
  return (
    <div className="flex flex-col gap-section border-b border-border-subtle px-space-6 pt-space-6 pb-space-4">
      <p className="text-xl font-semibold tracking-display text-foreground">
        {digest.missed === shown
          ? `${countLabel(digest.missed)} since your last visit.`
          : `${countLabel(digest.missed)} since your last visit, ${shown} picked for you.`}
      </p>
      <Summary digest={digest} />
      <Interests rules={rules} />
    </div>
  );
}

function nothing() {}

export function DigestScreen() {
  const host = useHost();
  const digest = useSnapshotValue((snapshot) => snapshot.digest);
  const rules = useSnapshotValue((snapshot) => snapshot.preferences.digest);
  const selected = useCurrentSelection();
  const rows = useMemo(() => (digest ? rowsOf(digest) : []), [digest]);
  const total = rows.length - (digest?.sections.length ?? 0);
  const renderRow = useCallback(
    (row: Row, { isSelected }: FeedRow) =>
      row.kind === "heading" ? (
        <Heading section={row.section} count={row.count} />
      ) : (
        <DigestPost
          entry={row.entry}
          position={row.position}
          total={total}
          isSelected={isSelected}
          isAlwaysShown={row.section === "closely"}
        />
      ),
    [total],
  );
  return (
    <Screen
      title={title}
      label={title}
      onBack={() => host.navigation.go("home")}
      actions={
        <button
          className="pressable flex h-title-action cursor-pointer items-center gap-snug rounded-control px-cozy text-xs font-medium text-foreground shadow-ring transition-colors ease-standard hover:bg-control-hover motion-reduce:transition-none"
          type="button"
          onClick={() => void host.digest.markSeen()}
        >
          <Icon
            glyph={glyph.checkAll}
            size={iconSize.action}
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
          Mark all as seen
        </button>
      }
    >
      {digest === null ? (
        <div className="flex justify-center pt-space-16">
          <Spinner label="Gathering what you missed" />
        </div>
      ) : (
        <Feed
          label={title}
          items={rows}
          identify={identify}
          estimate={estimate}
          renderRow={renderRow}
          selected={selected}
          entryCount={total}
          isEndEnabled={false}
          isBusy={false}
          isActive
          onEndReached={nothing}
          header={<Overview digest={digest} rules={rules} />}
        >
          {digest.sections.length === 0 && (
            <Empty
              icon={glyph.checkAll}
              heading="You are all caught up"
              description="Nothing new arrived on Home since your last visit."
            />
          )}
        </Feed>
      )}
    </Screen>
  );
}
