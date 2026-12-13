import type { ReactNode } from "react";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export function PanelHeader({
  title,
  icon,
  closeLabel,
  onClose,
}: {
  title: string;
  icon?: ReactNode;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <div className="box-content flex h-titlebar shrink-0 items-center gap-space-2 border-b border-border pr-space-2 pl-context">
      {icon}
      <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{title}</h2>
      <button
        className="pressable grid size-title-action shrink-0 cursor-pointer place-items-center rounded-control text-secondary transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
        type="button"
        aria-label={closeLabel}
        onClick={onClose}
      >
        <Icon
          glyph={glyph.close}
          size={iconSize.action}
          strokeWidth={stroke.strong}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
