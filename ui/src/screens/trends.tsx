import type { Trend } from "@basalt/sdk";
import { TrendingUp } from "lucide-react";
import { useHost, useSnapshotValue } from "@/host/context";
import { Empty } from "./empty";

function TrendRow({ trend }: { trend: Trend }) {
  const host = useHost();
  return (
    <li>
      <button
        className="flex w-full cursor-pointer flex-col gap-space-1 border-b border-border reading-padding py-space-3 text-left transition-colors ease-standard hover:bg-hover active:bg-row-hover motion-reduce:transition-none"
        type="button"
        onClick={() => host.navigation.select({ kind: "search", query: trend.query, tab: "top" })}
      >
        <span className="text-sm text-secondary">{trend.context ?? "Trending"}</span>
        <span className="text-base font-bold text-foreground">{trend.name}</span>
      </button>
    </li>
  );
}

export function Trends() {
  const trends = useSnapshotValue((snapshot) => snapshot.trends);
  if (trends.length === 0)
    return (
      <div className="pt-space-16">
        <Empty
          icon={TrendingUp}
          heading="Nothing trending yet"
          description="Trends will show up here in a moment."
        />
      </div>
    );
  return (
    <ul className="flex flex-col" aria-label="Trending">
      {trends.map((trend) => (
        <TrendRow key={trend.query} trend={trend} />
      ))}
    </ul>
  );
}
