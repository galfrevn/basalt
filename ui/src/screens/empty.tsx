import type { ReactNode } from "react";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { Screen } from "@/shell/screen";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import type { Glyph } from "@/styles/glyphs";

export function EmptyAction({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <button
      type="button"
      className="pressable h-action cursor-pointer rounded-pill bg-inverse px-tab-inset text-xs font-semibold text-inverse-foreground"
      onClick={onPress}
    >
      {title}
    </button>
  );
}

export function Empty({
  icon,
  heading,
  description,
  action,
}: {
  icon: Glyph;
  heading: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="max-w-reading pt-space-16">
      <EmptyState
        icon={
          <Icon glyph={icon} size={iconSize.rail} strokeWidth={stroke.regular} aria-hidden="true" />
        }
        title={heading}
        description={description}
        {...(action ? { action } : {})}
      />
    </div>
  );
}

export function Unopened({
  title,
  icon,
  heading,
  description,
}: {
  title: string;
  icon: Glyph;
  heading: string;
  description: string;
}) {
  return (
    <Screen title={title} label={title}>
      <Empty icon={icon} heading={heading} description={description} />
    </Screen>
  );
}
