import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { useFind, useHost } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { findTally } from "./state";

function Step({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <button
      className="pressable grid size-title-action shrink-0 cursor-pointer place-items-center rounded-item text-muted transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
      type="button"
      aria-label={label}
      onClick={onPress}
    >
      {children}
    </button>
  );
}

export function FindBar() {
  const host = useHost();
  const view = useFind();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (view.isOpen) field.current?.focus();
  }, [view.isOpen]);
  if (!view.isOpen) return null;
  return (
    <div className="flex shrink-0 items-center gap-space-2 border-b border-border bg-surface-muted py-space-2 pr-cozy pl-row-block">
      <Search
        className="shrink-0 text-secondary"
        size={iconSize.item}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <input
        ref={field}
        className="min-w-0 flex-1 bg-transparent text-label text-foreground caret-accent outline-none placeholder:text-muted"
        type="text"
        aria-label="Find in the loaded posts"
        placeholder="Find in the loaded posts"
        autoComplete="off"
        value={view.query}
        onChange={(event) => host.find.ask(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            host.find.step(event.shiftKey ? -1 : 1);
          }
          if (event.key === "Escape") {
            event.preventDefault();
            host.find.close();
          }
        }}
      />
      <span className="shrink-0 text-xs text-muted tabular-nums" role="status">
        {findTally(view)}
      </span>
      <Step label="Previous match" onPress={() => host.find.step(-1)}>
        <ChevronUp size={iconSize.small} strokeWidth={stroke.regular} aria-hidden="true" />
      </Step>
      <Step label="Next match" onPress={() => host.find.step(1)}>
        <ChevronDown size={iconSize.small} strokeWidth={stroke.regular} aria-hidden="true" />
      </Step>
      <Step label="Close find" onPress={() => host.find.close()}>
        <X size={iconSize.small} strokeWidth={stroke.regular} aria-hidden="true" />
      </Step>
    </div>
  );
}
