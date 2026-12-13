import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { Screen } from "@/shell/screen";
import { iconSize, stroke } from "@/styles/icons";

export function Empty({
  icon: Icon,
  heading,
  description,
  action,
}: {
  icon: LucideIcon;
  heading: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="max-w-reading pt-space-16">
      <EmptyState
        icon={<Icon size={iconSize.large} strokeWidth={stroke.regular} aria-hidden="true" />}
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
  icon: LucideIcon;
  heading: string;
  description: string;
}) {
  return (
    <Screen title={title} label={title}>
      <Empty icon={icon} heading={heading} description={description} />
    </Screen>
  );
}
