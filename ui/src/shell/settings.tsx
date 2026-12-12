import type { Density, Layout, Width } from "@basalt/sdk";
import { Settings2 } from "lucide-react";
import { useId } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/arc/popover/popover";
import SegmentedControl from "@/components/arc/segmented-control/segmented-control";
import { Switch } from "@/components/arc/switch/switch";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { useHost, useLayout, usePanel, useSnapshotValue } from "@/host/context";
import { Hint, Row } from "./row";

const widths: readonly { value: Width; label: string }[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "wide", label: "Wide" },
];

const densities: readonly { value: Density; label: string }[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
];

function isWidth(value: string): value is Width {
  return widths.some((width) => width.value === value);
}

function isDensity(value: string): value is Density {
  return densities.some((density) => density.value === value);
}

function Setting({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex min-h-row items-center justify-between gap-space-4">
      <span className="text-sm text-secondary">{label}</span>
      <div className="w-choice shrink-0">
        <SegmentedControl
          label={label}
          value={value}
          options={[...options]}
          onValueChange={onChange}
          fullWidth
        />
      </div>
    </div>
  );
}

function Toggle({
  label,
  isOn,
  onChange,
}: {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}) {
  return (
    <div className="flex min-h-row items-center justify-between gap-space-4">
      <span className="text-sm text-secondary">{label}</span>
      <Switch aria-label={label} checked={isOn} onCheckedChange={onChange} />
    </div>
  );
}

function Choices() {
  const host = useHost();
  const layout = useLayout();
  const preferences = useSnapshotValue((snapshot) => snapshot.preferences);
  const update = (change: Partial<Layout>) => void host.layout.update(change);
  return (
    <div className="flex flex-col gap-space-1">
      <fieldset className="flex flex-col gap-space-2 pb-space-3">
        <legend className="pb-space-2 text-sm text-secondary">Theme</legend>
        <div className="grid grid-cols-3 gap-space-2">
          {host.themes.list().map((theme) => (
            <button
              key={theme.identifier}
              type="button"
              aria-pressed={preferences.theme === theme.identifier}
              className="theme-preview flex flex-col items-start gap-space-2 rounded-control border border-border p-space-2 text-left text-sm text-foreground aria-pressed:border-accent"
              data-preview={theme.identifier}
              onClick={() => void host.themes.apply(theme.identifier)}
            >
              <span className="theme-preview-sample" aria-hidden="true">
                <span />
                <span />
              </span>
              {theme.title}
            </button>
          ))}
        </div>
      </fieldset>
      <Setting
        label="Font"
        value={preferences.font}
        options={[
          { value: "system", label: "System" },
          { value: "serif", label: "Serif" },
          { value: "rounded", label: "Rounded" },
          { value: "mono", label: "Mono" },
        ]}
        onChange={(font) => void host.appearance.setFont(font)}
      />
      <Setting
        label="Text size"
        value={preferences.textSize}
        options={[
          { value: "small", label: "Small" },
          { value: "medium", label: "Medium" },
          { value: "large", label: "Large" },
          { value: "extraLarge", label: "Extra large" },
        ]}
        onChange={(textSize) => void host.appearance.setTextSize(textSize)}
      />
      <fieldset className="flex flex-col gap-space-2 pb-space-3">
        <legend className="pb-space-2 text-sm text-secondary">Accent</legend>
        <div className="flex gap-space-2">
          {["blue", "violet", "pink", "orange", "green", "teal"].map((accent) => (
            <button
              key={accent}
              type="button"
              aria-label={accent}
              aria-pressed={preferences.accent === accent}
              className="accent-swatch h-control w-control rounded-pill border border-border aria-pressed:shadow-selected"
              data-swatch={accent}
              onClick={() => void host.appearance.setAccent(accent)}
            />
          ))}
        </div>
      </fieldset>
      <Setting
        label="Sidebar"
        value={layout.isSidebarCollapsed ? "collapsed" : "expanded"}
        options={[
          { value: "expanded", label: "Expanded" },
          { value: "collapsed", label: "Collapsed" },
        ]}
        onChange={(value) => update({ isSidebarCollapsed: value === "collapsed" })}
      />
      <Setting
        label="Column"
        value={layout.width}
        options={widths}
        onChange={(width) => {
          if (isWidth(width)) update({ width });
        }}
      />
      <Setting
        label="Density"
        value={layout.density}
        options={densities}
        onChange={(density) => {
          if (isDensity(density)) update({ density });
        }}
      />
      <Toggle
        label="Context panel"
        isOn={layout.isContextOpen}
        onChange={(isContextOpen) => update({ isContextOpen })}
      />
    </div>
  );
}

export function Settings() {
  const host = useHost();
  const panel = usePanel();
  const title = useId();
  const shortcut = host.commands.list().find((command) => command.identifier === "panel.settings")
    ?.keys[0];
  const shortcuts = host.commands.list().find((command) => command.identifier === "panel.shortcuts")
    ?.keys[0];
  return (
    <Popover
      open={panel === "settings"}
      onOpenChange={(open) => {
        if (open !== (host.panels.open === "settings")) host.panels.toggle("settings");
      }}
    >
      <Tooltip content={<Hint label="Settings" shortcut={shortcut} />} side="right">
        <PopoverTrigger asChild>
          <Row icon={Settings2} label="Settings" />
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent
        className="w-settings! max-w-none! p-space-4!"
        side="right"
        align="end"
        sideOffset={12}
        aria-labelledby={title}
      >
        <h2 className="pb-space-2 text-base font-bold text-foreground" id={title}>
          Settings
        </h2>
        <Choices />
        <div className="mt-space-3 flex flex-col border-t border-border pt-space-3">
          <button
            className="-mx-space-2 flex h-row cursor-pointer items-center justify-between rounded-control px-space-2 text-sm text-foreground transition-colors ease-standard hover:bg-row-hover motion-reduce:transition-none"
            type="button"
            onClick={() => host.panels.toggle("shortcuts")}
          >
            <span>Keyboard shortcuts</span>
            {shortcuts && <Kbd keys={shortcuts} size="sm" />}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
