import type { FilterPreview, FilterRule, FilterSettings } from "@basalt/sdk";
import { useCallback, useEffect, useState } from "react";
import { Switch } from "@/components/arc/switch/switch";
import { ChipEditor } from "@/filters/chips";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const shown: readonly {
  readonly rule: FilterRule;
  readonly title: string;
  readonly what: string;
}[] = [
  { rule: "ads", title: "Ads", what: "Promoted posts in every feed." },
  {
    rule: "bait",
    title: "Engagement bait",
    what: "“Like if you agree”, giveaways, follow trains.",
  },
  { rule: "words", title: "Words", what: "Posts that contain a word from your list." },
];

export function hiddenByChosenRules(
  preview: FilterPreview,
  enabled: readonly FilterRule[],
): number {
  return preview.counts
    .filter((count) => enabled.includes(count.rule))
    .reduce((total, count) => total + count.count, 0);
}

export function FiltersStep() {
  const host = useHost();
  const filters = useSnapshotValue((snapshot) => snapshot.preferences.filters);
  const status = useSnapshotValue((snapshot) => snapshot.feed.status);
  const [preview, setPreview] = useState<FilterPreview | null>(null);
  const recount = useCallback(() => {
    void host.transport
      .filterPreview()
      .then(setPreview, () => host.failure.set("The hidden posts could not be counted."));
  }, [host]);
  useEffect(() => {
    if (status !== "loading") recount();
  }, [status, recount]);
  const save = (change: Partial<FilterSettings>) =>
    void host.filter.setRules({ ...filters, ...change }).then(recount);
  const examined = preview === null || preview.examined === 0 ? null : preview.examined;
  const countOf = (rule: FilterRule) =>
    preview?.counts.find((count) => count.rule === rule)?.count ?? 0;
  return (
    <>
      <div className="overflow-hidden rounded-media shadow-ring">
        {shown.map((choice) => (
          <div
            key={choice.rule}
            className="flex items-center gap-control-inset border-b border-border-subtle px-space-4 py-control-inset"
          >
            <span className="flex flex-1 flex-col gap-label-gap">
              <span className="text-label leading-metric font-semibold text-foreground">
                {choice.title}
              </span>
              <span className="text-xs leading-metric text-muted">{choice.what}</span>
            </span>
            <span className="text-xs leading-metric text-secondary tabular-nums">
              {examined === null ? "Counting…" : `${countOf(choice.rule)} in your last ${examined}`}
            </span>
            <Switch
              className="min-h-0!"
              aria-label={choice.title}
              checked={filters.enabled.includes(choice.rule)}
              onCheckedChange={(isOn) =>
                save({
                  enabled: isOn
                    ? [...filters.enabled, choice.rule]
                    : filters.enabled.filter((kept) => kept !== choice.rule),
                })
              }
            />
          </div>
        ))}
        <div className="px-space-4 py-space-3">
          <ChipEditor
            label="Words"
            words={filters.words}
            onChange={(words) => save({ words: [...words] })}
          />
        </div>
      </div>
      <p className="m-0 flex items-center gap-cozy rounded-panel bg-accent/8 px-control-inset py-space-3 text-sm leading-metric text-secondary">
        <Icon
          glyph={glyph.shield}
          className="shrink-0 text-accent"
          size={iconSize.small}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
        {examined === null || preview === null ? (
          <span>Counting what these rules would have hidden.</span>
        ) : (
          <span>
            With these rules,{" "}
            <b className="font-bold text-foreground">
              {hiddenByChosenRules(preview, filters.enabled)} of your last {examined} posts
            </b>{" "}
            would have been hidden.
          </span>
        )}
      </p>
    </>
  );
}
