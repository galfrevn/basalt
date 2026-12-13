import type { Arrangement, Density, DigestRules, FontCatalog, Layout, Width } from "@basalt/sdk";
import { lazy, Suspense, useEffect, useState, type CSSProperties } from "react";
import { Dialog, DialogContent } from "@/components/arc/dialog/dialog";
import { Kbd } from "@/components/arc/kbd/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/arc/popover/popover";
import SegmentedControl from "@/components/arc/segmented-control/segmented-control";
import { Switch } from "@/components/arc/switch/switch";
import { Interests } from "@/digest/interests";
import { FilterChoices } from "@/filters/rules";
import { useHost, useLayout, usePanel, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import type { FontPurpose } from "@/styles/fonts";
import { FontSetting } from "./fonts";
import { useReturnFocus } from "./focus";
import type { BridgeStatus } from "@/host/transport";

const AssistantChoices = lazy(() =>
  import("@/assistant/settings").then((settings) => ({ default: settings.AssistantChoices })),
);

const widths: readonly { value: Width; label: string }[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "wide", label: "Wide" },
];

const densities: readonly { value: Density; label: string }[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
];

const arrangements: readonly { value: Arrangement; label: string }[] = [
  { value: "single", label: "Single" },
  { value: "split", label: "Split" },
  { value: "columns", label: "Columns" },
];

function isArrangement(value: string): value is Arrangement {
  return arrangements.some((arrangement) => arrangement.value === value);
}

const textSizes: readonly { value: string; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
  { value: "extraLarge", label: "Extra large" },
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
  const isCrowded = options.length > 3;
  return (
    <div
      className={classes(
        "flex min-h-row gap-space-4",
        isCrowded ? "flex-col gap-space-2 pb-space-3" : "items-center justify-between",
      )}
    >
      <span className="text-sm text-secondary">{label}</span>
      <div className={isCrowded ? "w-full" : "w-choice shrink-0"}>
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

function TextSize({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const position = Math.max(
    0,
    textSizes.findIndex((size) => size.value === value),
  );
  const label = textSizes[position]?.label ?? "";
  return (
    <div className="flex min-h-row items-center justify-between gap-space-4">
      <span className="text-sm text-secondary">Text size</span>
      <div className="flex w-choice shrink-0 items-center gap-space-3">
        <span className="text-xs text-secondary" aria-hidden="true">
          A
        </span>
        <input
          type="range"
          min={0}
          max={textSizes.length - 1}
          step={1}
          value={position}
          aria-label="Text size"
          aria-valuetext={label}
          className="min-w-0 flex-1 cursor-pointer accent-accent"
          onChange={(event) => {
            const size = textSizes[Number(event.target.value)];
            if (size) onChange(size.value);
          }}
        />
        <span className="text-lg text-secondary" aria-hidden="true">
          A
        </span>
      </div>
    </div>
  );
}

function BridgeRow({ isEnabled }: { isEnabled: boolean }) {
  const host = useHost();
  const [status, setStatus] = useState<BridgeStatus | null>(null);
  const [isBusy, setBusy] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    if (!isEnabled) {
      return;
    }
    void host.bridge
      .settled()
      .then(() => host.transport.bridgeStatus())
      .then(
        (next) => {
          if (isCurrent) setStatus(next);
        },
        () => host.failure.set("The local bridge status could not be read."),
      );
    return () => {
      isCurrent = false;
    };
  }, [host, isEnabled]);
  const regenerate = async () => {
    setBusy(true);
    try {
      await host.transport.regenerateBridgeToken();
      setStatus(await host.transport.bridgeStatus());
    } catch {
      host.failure.set("The local bridge token could not be regenerated.");
    } finally {
      setBusy(false);
    }
  };
  const copy = (text: string, failure: string) =>
    void host.share.copy(text).catch(() => host.failure.set(failure));
  const configuration = status?.mcpConfiguration ?? null;
  return (
    <div className="flex flex-col gap-space-2">
      {isEnabled && status && (
        <div className="flex flex-col gap-space-2 text-xs text-secondary">
          <span>Address: {status.address}</span>
          <span className="break-all">Token: {status.token}</span>
          <div className="flex gap-space-4">
            <button
              type="button"
              className="text-link"
              onClick={() => copy(status.token, "The token could not be copied.")}
            >
              Copy token
            </button>
            {configuration !== null && (
              <button
                type="button"
                className="text-link"
                onClick={() => copy(configuration, "The MCP configuration could not be copied.")}
              >
                Copy MCP configuration
              </button>
            )}
          </div>
        </div>
      )}
      <button
        type="button"
        className="self-start text-xs text-link"
        disabled={isBusy}
        onClick={() => void regenerate()}
      >
        Regenerate
      </button>
      {isEnabled && !status && (
        <span className="text-xs text-secondary">
          Bridge unavailable. Turn it off and on to retry.
        </span>
      )}
    </div>
  );
}

const authorLimits = ["1", "2", "3", "5"].map((value) => ({ value, label: value }));

function DigestRow() {
  const host = useHost();
  const rules = useSnapshotValue((snapshot) => snapshot.preferences.digest);
  const update = (change: Partial<DigestRules>) => void host.digest.setRules(change);
  return (
    <div className="flex flex-col gap-space-1 pb-space-3">
      <Toggle
        label="Weigh engagement against each person's usual"
        isOn={rules.isEngagementWeighted}
        onChange={(isEngagementWeighted) => update({ isEngagementWeighted })}
      />
      <Toggle
        label="Lower reposts"
        isOn={rules.areRepostsDemoted}
        onChange={(areRepostsDemoted) => update({ areRepostsDemoted })}
      />
      <Toggle
        label="Lower replies"
        isOn={rules.areRepliesDemoted}
        onChange={(areRepliesDemoted) => update({ areRepliesDemoted })}
      />
      <Setting
        label="Posts per person"
        value={String(rules.authorLimit)}
        options={authorLimits}
        onChange={(value) => update({ authorLimit: Number(value) })}
      />
      <Interests rules={rules} />
    </div>
  );
}

export function Choices() {
  const host = useHost();
  const layout = useLayout();
  const preferences = useSnapshotValue((snapshot) => snapshot.preferences);
  const update = (change: Partial<Layout>) => void host.layout.update(change);
  const [catalog, setCatalog] = useState<FontCatalog | null>(null);
  const [openFont, setOpenFont] = useState<FontPurpose | null>(null);
  useEffect(() => {
    let isCurrent = true;
    void host.appearance.fonts().then(
      (next) => {
        if (isCurrent) setCatalog(next);
      },
      () => host.failure.set("The fonts could not be listed."),
    );
    return () => {
      isCurrent = false;
    };
  }, [host]);
  return (
    <div className="flex flex-col gap-space-6">
      <section aria-labelledby="settings-appearance" className="flex flex-col gap-space-1">
        <h3 id="settings-appearance" className="text-base font-bold text-foreground">
          Appearance
        </h3>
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
                data-appearance={theme.appearance}
                style={
                  {
                    "--preview-background": theme.tokens?.background,
                    "--preview-foreground": theme.tokens?.foreground,
                  } as CSSProperties
                }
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
        <FontSetting
          label="Text font"
          purpose="body"
          value={preferences.font}
          group={catalog?.body ?? null}
          isOpen={openFont === "body"}
          onToggle={() => setOpenFont(openFont === "body" ? null : "body")}
          onChange={(font) => void host.appearance.setFont(font)}
        />
        <FontSetting
          label="Code font"
          purpose="code"
          value={preferences.codeFont}
          group={catalog?.code ?? null}
          isOpen={openFont === "code"}
          onToggle={() => setOpenFont(openFont === "code" ? null : "code")}
          onChange={(codeFont) => void host.appearance.setCodeFont(codeFont)}
        />
        <TextSize
          value={preferences.textSize}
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
                className="accent-swatch h-control w-control rounded-pill border border-border"
                data-swatch={accent}
                onClick={() => void host.appearance.setAccent(accent)}
              />
            ))}
          </div>
        </fieldset>
      </section>
      <section aria-labelledby="settings-layout" className="flex flex-col gap-space-1">
        <h3 id="settings-layout" className="text-base font-bold text-foreground">
          Layout
        </h3>
        {host.plugins.list().some((plugin) => plugin.identifier === "focus") &&
          !preferences.disabledPlugins.includes("focus") && (
            <Toggle
              label="Focus mode"
              isOn={layout.isFocusMode}
              onChange={(isFocusMode) => update({ isFocusMode })}
            />
          )}
        <Setting
          label="Arrangement"
          value={layout.arrangement}
          options={arrangements}
          onChange={(arrangement) => {
            if (isArrangement(arrangement)) update({ arrangement });
          }}
        />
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
        <Toggle
          label="Remember reading position"
          isOn={layout.isReadingPositionRemembered}
          onChange={(isReadingPositionRemembered) => update({ isReadingPositionRemembered })}
        />
      </section>
      <FilterChoices />
      <section aria-labelledby="settings-plugins" className="flex flex-col gap-space-2">
        <h3 id="settings-plugins" className="text-base font-bold text-foreground">
          Plugins
        </h3>
        {host.plugins.list().map((plugin) => (
          <div key={plugin.identifier} className="flex flex-col gap-space-2">
            <div className="flex min-h-row items-center justify-between gap-space-4">
              <div className="flex flex-col">
                <span className="text-sm text-foreground">{plugin.title}</span>
                <span className="text-xs text-secondary">{plugin.description}</span>
                {plugin.isRequired && (
                  <Popover>
                    <PopoverTrigger className="self-start text-xs text-link">
                      Why required?
                    </PopoverTrigger>
                    <PopoverContent>Required plugins provide essential navigation.</PopoverContent>
                  </Popover>
                )}
              </div>
              <Switch
                aria-label={plugin.title}
                checked={
                  plugin.isRequired || !preferences.disabledPlugins.includes(plugin.identifier)
                }
                disabled={plugin.isRequired}
                onCheckedChange={(isEnabled) =>
                  void host.plugins.setEnabled(plugin.identifier, isEnabled)
                }
              />
            </div>
            {plugin.identifier === "bridge" && (
              <BridgeRow isEnabled={!preferences.disabledPlugins.includes(plugin.identifier)} />
            )}
            {plugin.identifier === "history" &&
              !preferences.disabledPlugins.includes(plugin.identifier) && (
                <Toggle
                  label="Pause history"
                  isOn={preferences.isHistoryPaused}
                  onChange={(isPaused) => void host.history.setPaused(isPaused)}
                />
              )}
            {plugin.identifier === "digest" &&
              !preferences.disabledPlugins.includes(plugin.identifier) && <DigestRow />}
            {plugin.identifier === "assistant" &&
              !preferences.disabledPlugins.includes(plugin.identifier) && (
                <Suspense fallback={null}>
                  <AssistantChoices />
                </Suspense>
              )}
          </div>
        ))}
      </section>
    </div>
  );
}

export function Settings() {
  const host = useHost();
  const panel = usePanel();
  const focus = useReturnFocus();
  const shortcuts = host.commands.list().find((command) => command.identifier === "panel.shortcuts")
    ?.keys[0];
  return (
    <Dialog
      open={panel === "settings"}
      onOpenChange={(open) => {
        if (open !== (host.panels.open === "settings")) host.panels.toggle("settings");
      }}
    >
      <DialogContent
        {...focus}
        title="Settings"
        description="Make the reader your own."
        className="w-settings! max-w-[calc(100vw-var(--space-8))]!"
      >
        <Choices />
        <div className="mt-space-3 flex flex-col border-t border-border pt-space-3">
          <button
            className="-mx-space-2 flex h-row cursor-pointer items-center justify-between rounded-control px-space-2 text-sm text-foreground transition-colors ease-standard hover:bg-row-hover active:bg-row-selected motion-reduce:transition-none"
            type="button"
            onClick={() => host.panels.toggle("shortcuts")}
          >
            <span>Keyboard shortcuts</span>
            {shortcuts && <Kbd keys={shortcuts} size="sm" />}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
