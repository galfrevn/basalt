import type { Counts } from "@basalt/sdk";
import { BarChart3, Heart, MessageCircle, Repeat2 } from "lucide-react";
import { compactNumber } from "./number";

export function PostCounts({ counts }: { counts: Counts }) {
  const items = [
    { label: "Replies", value: counts.replies, Icon: MessageCircle },
    { label: "Reposts", value: counts.reposts, Icon: Repeat2 },
    { label: "Likes", value: counts.likes, Icon: Heart },
    { label: "Views", value: counts.views, Icon: BarChart3 },
  ];
  return (
    <div className="counts">
      {items.map(({ label, value, Icon }) =>
        value === null ? null : (
          <span key={label} aria-label={`${label}: ${value.toLocaleString("en-US")}`}>
            <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
            {compactNumber(value)}
          </span>
        ),
      )}
    </div>
  );
}
