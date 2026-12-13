import type { Trend } from "@basalt/sdk";
import { useEffect, useRef, useState } from "react";
import { useHost, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { freshnessTime } from "@/timeline/time";
import { Empty } from "./empty";
import { glyph } from "@/styles/glyphs";

const tick = 30_000;

function useFreshness(updatedAt: number | null): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), tick);
    return () => clearInterval(timer);
  }, []);
  return freshnessTime(updatedAt, now);
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea") !== null)
  );
}

export function trendAfter(key: string, position: number, count: number): number | null {
  if (count === 0) return null;
  if (key === "j") return Math.min(position + 1, count - 1);
  if (key === "k") return Math.max(position - 1, 0);
  return null;
}

function useTrendSelection(trends: readonly Trend[]): number {
  const host = useHost();
  const [position, setPosition] = useState(0);
  const selected = Math.min(position, Math.max(trends.length - 1, 0));
  useEffect(() => {
    const move = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || isTypingTarget(event.target)) return;
      if (host.palette.isOpen || host.panels.open !== null) return;
      if (event.key === "Enter" && event.target === document.body) {
        const trend = trends[selected];
        if (!trend) return;
        event.preventDefault();
        host.navigation.select({ kind: "search", query: trend.query, tab: "top" });
        return;
      }
      const target = trendAfter(event.key, selected, trends.length);
      if (target === null) return;
      event.preventDefault();
      setPosition(target);
    };
    window.addEventListener("keydown", move, true);
    return () => window.removeEventListener("keydown", move, true);
  }, [host, selected, trends]);
  return selected;
}

function TrendRow({
  trend,
  rank,
  isSelected,
}: {
  trend: Trend;
  rank: number;
  isSelected: boolean;
}) {
  const host = useHost();
  const row = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isSelected) row.current?.scrollIntoView({ block: "nearest" });
  }, [isSelected]);
  return (
    <li>
      <button
        ref={row}
        className={classes(
          "flex w-full cursor-pointer items-center gap-space-3 rounded-control px-space-2 py-cozy text-left transition-colors ease-standard hover:bg-row-hover motion-reduce:transition-none",
          isSelected && "bg-selection shadow-selected",
        )}
        type="button"
        aria-current={isSelected || undefined}
        onClick={() => host.navigation.select({ kind: "search", query: trend.query, tab: "top" })}
      >
        <span className="w-rank shrink-0 text-xs tabular-nums text-muted">{rank}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-xs text-muted">{trend.context ?? "Trending"}</span>
          <span className="truncate text-label font-semibold text-foreground">{trend.name}</span>
        </span>
        {trend.postCount && (
          <span className="shrink-0 text-xs tabular-nums whitespace-nowrap text-muted">
            {trend.postCount}
          </span>
        )}
      </button>
    </li>
  );
}

export function Trends() {
  const trends = useSnapshotValue((snapshot) => snapshot.trends);
  const selected = useTrendSelection(trends);
  const freshness = useFreshness(useSnapshotValue((snapshot) => snapshot.trendsUpdatedAt));
  if (trends.length === 0)
    return (
      <div className="pt-space-16">
        <Empty
          icon={glyph.trending}
          heading="Nothing trending yet"
          description="Trends will show up here in a moment."
        />
      </div>
    );
  return (
    <section className="flex flex-col">
      <div className="flex items-baseline justify-between px-space-1 pb-space-2">
        <h2 className="text-base font-semibold tracking-title text-foreground">Trends</h2>
        {freshness !== "" && <span className="text-xs text-muted">{`Updated ${freshness}`}</span>}
      </div>
      <ul className="flex flex-col" aria-label="Trending">
        {trends.map((trend, position) => (
          <TrendRow
            key={trend.query}
            trend={trend}
            rank={position + 1}
            isSelected={position === selected}
          />
        ))}
      </ul>
    </section>
  );
}
