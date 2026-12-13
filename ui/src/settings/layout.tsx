import type { Arrangement, Density, Layout, Width } from "@basalt/sdk";
import { useHost, useLayout, useSnapshotValue } from "@/host/context";
import { Choice, Heading, Toggle, type Option } from "./row";

const arrangements: readonly Option[] = [
  { value: "single", label: "Single" },
  { value: "split", label: "Split" },
  { value: "columns", label: "Columns" },
];

const sidebars: readonly Option[] = [
  { value: "expanded", label: "Expanded" },
  { value: "collapsed", label: "Collapsed" },
];

const widths: readonly Option[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "wide", label: "Wide" },
];

const densities: readonly Option[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
];

function isArrangement(value: string): value is Arrangement {
  return arrangements.some((arrangement) => arrangement.value === value);
}

function isWidth(value: string): value is Width {
  return widths.some((width) => width.value === value);
}

function isDensity(value: string): value is Density {
  return densities.some((density) => density.value === value);
}

export function LayoutChoices() {
  const host = useHost();
  const layout = useLayout();
  const disabledPlugins = useSnapshotValue((snapshot) => snapshot.preferences.disabledPlugins);
  const update = (change: Partial<Layout>) => void host.layout.update(change);
  const hasFocusMode =
    host.plugins.list().some((plugin) => plugin.identifier === "focus") &&
    !disabledPlugins.includes("focus");
  return (
    <div className="flex flex-col">
      <Heading title="Layout" />
      {hasFocusMode && (
        <Toggle
          label="Focus mode"
          description="Hide the sidebar and quiet the actions until you point at them."
          isOn={layout.isFocusMode}
          onChange={(isFocusMode) => update({ isFocusMode })}
        />
      )}
      <Choice
        label="Arrangement"
        value={layout.arrangement}
        options={arrangements}
        onChange={(arrangement) => {
          if (isArrangement(arrangement)) update({ arrangement });
        }}
      />
      <Choice
        label="Sidebar"
        value={layout.isSidebarCollapsed ? "collapsed" : "expanded"}
        options={sidebars}
        onChange={(value) => update({ isSidebarCollapsed: value === "collapsed" })}
      />
      <Choice
        label="Column"
        value={layout.width}
        options={widths}
        onChange={(width) => {
          if (isWidth(width)) update({ width });
        }}
      />
      <Choice
        label="Density"
        value={layout.density}
        options={densities}
        onChange={(density) => {
          if (isDensity(density)) update({ density });
        }}
      />
      <Toggle
        label="Context panel"
        description="Show the assistant and inspector beside what you read."
        isOn={layout.isContextOpen}
        onChange={(isContextOpen) => update({ isContextOpen })}
      />
      <Toggle
        label="Remember reading position"
        description="Open each feed where you left it."
        isOn={layout.isReadingPositionRemembered}
        onChange={(isReadingPositionRemembered) => update({ isReadingPositionRemembered })}
      />
      <p className="mt-settings-note text-muted text-xs leading-note">
        Split and Columns need a wider window. Column sets how wide an article and focus mode read.
      </p>
    </div>
  );
}
