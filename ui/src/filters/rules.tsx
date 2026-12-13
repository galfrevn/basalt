import type { FilterRule, FilterSettings } from "@basalt/sdk";
import { Switch } from "@/components/arc/switch/switch";
import { useHost, useSnapshotValue } from "@/host/context";
import { ChipEditor } from "./chips";
import { mutedSince } from "./since";

const order: readonly FilterRule[] = [
  "ads",
  "bait",
  "words",
  "emojiReply",
  "youngAccount",
  "repeatedPost",
];

const titles: Readonly<Record<FilterRule, string>> = {
  ads: "Ads",
  bait: "Engagement bait",
  words: "Word list",
  emojiReply: "Replies with only emoji",
  youngAccount: "Accounts younger than 30 days",
  repeatedPost: "Same post, many accounts",
};

const descriptions: Readonly<Record<FilterRule, string>> = {
  ads: "Promoted posts in every feed.",
  bait: "Calls to like, repost or follow for a reward.",
  words: "",
  emojiReply: "Under posts you open.",
  youngAccount: "In replies and search.",
  repeatedPost: "Copies of a post you already saw today.",
};

const proposals: readonly FilterRule[] = ["emojiReply", "youngAccount", "repeatedPost"];

function wordSummary(words: readonly string[]): string {
  return `${words.length} ${words.length === 1 ? "word" : "words"} · whole words only`;
}

function Proposal() {
  return (
    <span className="inline-flex h-proposal items-center rounded-pill bg-accent-subtle px-space-2 font-bold text-key text-accent whitespace-nowrap">
      Proposal
    </span>
  );
}

function Rule({
  rule,
  description,
  count,
  isOn,
  onChange,
}: {
  rule: FilterRule;
  description: string;
  count: number | null;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  return (
    <div className="flex min-h-filter-row items-center gap-space-3 border-border-subtle border-b">
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="flex items-center gap-chip-gap font-medium text-foreground text-sm">
          {titles[rule]}
          {proposals.includes(rule) && <Proposal />}
        </span>
        <span className="text-muted text-xs">{description}</span>
      </span>
      <span className="text-secondary text-xs tabular-nums">
        {count === null ? "—" : `${count} this week`}
      </span>
      <Switch aria-label={titles[rule]} checked={isOn} onCheckedChange={onChange} />
    </div>
  );
}

function initials(handle: string): string {
  return handle.slice(0, 2).toUpperCase();
}

function Muted() {
  const host = useHost();
  const muted = useSnapshotValue((snapshot) => snapshot.preferences.muted);
  if (muted.length === 0) return null;
  return (
    <section aria-labelledby="settings-filters-muted" className="flex flex-col pt-settings-note">
      <h4 id="settings-filters-muted" className="mb-space-1 font-medium text-foreground text-sm">
        Muted accounts
      </h4>
      <ul>
        {muted.map((account) => (
          <li key={account.handle} className="flex h-muted-row items-center gap-space-2">
            <span
              aria-hidden="true"
              className="grid size-avatar-muted shrink-0 place-items-center rounded-pill bg-placeholder font-bold text-2xs text-foreground"
            >
              {initials(account.handle)}
            </span>
            <span className="min-w-0 flex-1 truncate text-foreground text-sm">
              @{account.handle}
            </span>
            <span className="text-muted text-xs">{mutedSince(account.mutedAt)}</span>
            <button
              type="button"
              className="h-chip cursor-pointer rounded-pill px-settings-note font-semibold text-secondary text-sm transition-colors ease-standard hover:text-foreground motion-reduce:transition-none"
              aria-label={`Unmute ${account.handle}`}
              onClick={() => void host.filter.setMuted(account.handle, false)}
            >
              Unmute
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FilterChoices() {
  const host = useHost();
  const filters = useSnapshotValue((snapshot) => snapshot.preferences.filters);
  const week = useSnapshotValue((snapshot) => snapshot.filteredThisWeek);
  const save = (change: Partial<FilterSettings>) =>
    void host.filter.setRules({ ...filters, ...change });
  const toggle = (rule: FilterRule, isOn: boolean) =>
    save({
      enabled: isOn ? [...filters.enabled, rule] : filters.enabled.filter((kept) => kept !== rule),
    });
  const countOf = (rule: FilterRule) =>
    week.counts.find((count) => count.rule === rule)?.count ?? 0;
  return (
    <section aria-labelledby="settings-filters" className="flex flex-col">
      <div className="mb-space-1 flex items-baseline justify-between gap-space-3">
        <h3 id="settings-filters" className="font-semibold text-foreground text-sm leading-heading">
          Filters
        </h3>
        <span className="text-muted text-xs leading-caption tabular-nums">
          {week.total} hidden this week
        </span>
      </div>
      {order.map((rule) => {
        const isOn = filters.enabled.includes(rule);
        return (
          <Rule
            key={rule}
            rule={rule}
            description={rule === "words" ? wordSummary(filters.words) : descriptions[rule]}
            count={isOn ? countOf(rule) : null}
            isOn={isOn}
            onChange={(next) => toggle(rule, next)}
          />
        );
      })}
      <div className="flex min-h-filter-row items-center gap-space-3 border-border-subtle border-b">
        <span className="flex min-w-0 flex-1 flex-col gap-px">
          <span className="font-medium text-foreground text-sm">Show filtered inline</span>
          <span className="text-muted text-xs">
            Keep a hidden post in its place in the column, with its reason and a way to show it.
          </span>
        </span>
        <Switch
          aria-label="Show filtered inline"
          checked={filters.isShownInline}
          onCheckedChange={(isShownInline) => save({ isShownInline })}
        />
      </div>
      <div className="flex flex-col gap-space-2 border-border-subtle border-b py-settings-note">
        <span className="font-medium text-foreground text-sm">Word list</span>
        <ChipEditor
          label="Word list"
          words={filters.words}
          onChange={(words) => save({ words: [...words] })}
        />
      </div>
      <Muted />
    </section>
  );
}
