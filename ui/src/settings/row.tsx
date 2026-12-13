import { Switch } from "@/components/arc/switch/switch";
import { tabAfter } from "@/screens/tabs";
import { classes } from "@/styles/classes";

export interface Option {
  readonly value: string;
  readonly label: string;
}

export function Heading({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-snug flex items-baseline justify-between gap-space-3">
      <h2 className="font-semibold text-foreground text-sm leading-heading">{title}</h2>
      {note !== undefined && (
        <span className="text-muted text-xs leading-heading tabular-nums">{note}</span>
      )}
    </div>
  );
}

export function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
}) {
  const position = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  return (
    <div className="flex min-h-setting-row items-center justify-between gap-space-3 border-border-subtle border-b">
      <span className="font-medium text-foreground text-sm">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex shrink-0 gap-badge-gap rounded-pill bg-surface p-pill-inset shadow-ring"
      >
        {options.map((option, index) => {
          const isChosen = index === position;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isChosen}
              tabIndex={isChosen ? 0 : -1}
              className={classes(
                "pressable h-segment cursor-pointer rounded-pill px-space-3 text-xs whitespace-nowrap",
                isChosen
                  ? "bg-row-selected font-semibold text-foreground shadow-ring-outer"
                  : "font-medium text-secondary hover:text-foreground",
              )}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => {
                const target = tabAfter(event.key, position, options.length);
                if (target === null) return;
                const chosen = options[target];
                if (!chosen) return;
                event.preventDefault();
                onChange(chosen.value);
                const moved = event.currentTarget.parentElement?.children[target];
                if (moved instanceof HTMLElement) moved.focus();
              }}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Toggle({
  label,
  description,
  isOn,
  onChange,
}: {
  label: string;
  description?: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  return (
    <div className="flex min-h-setting-row-tall items-center justify-between gap-space-3 border-border-subtle border-b">
      <span className="flex min-w-0 flex-col gap-badge-gap">
        <span className="font-medium text-foreground text-sm">{label}</span>
        {description !== undefined && <span className="text-muted text-xs">{description}</span>}
      </span>
      <Switch aria-label={label} checked={isOn} onCheckedChange={onChange} />
    </div>
  );
}
