import type { DigestRules, Plugin } from "@basalt/sdk";
import { ChevronDown } from "lucide-react";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Switch } from "@/components/arc/switch/switch";
import { Interests } from "@/digest/interests";
import { useHost, useSnapshotValue } from "@/host/context";
import type { BridgeStatus } from "@/host/transport";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Choice, Heading, Toggle, type Option } from "./row";

const AssistantChoices = lazy(() =>
  import("@/assistant/settings").then((settings) => ({ default: settings.AssistantChoices })),
);

const authorLimits: readonly Option[] = ["1", "2", "3", "5"].map((value) => ({
  value,
  label: value,
}));

function Bridge() {
  const host = useHost();
  const [status, setStatus] = useState<BridgeStatus | null>(null);
  const [isBusy, setBusy] = useState(false);
  useEffect(() => {
    let isCurrent = true;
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
  }, [host]);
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
      {status && (
        <div className="flex flex-col gap-space-2 text-muted text-xs">
          <span>Address: {status.address}</span>
          <span className="break-all">Token: {status.token}</span>
          <div className="flex gap-space-4">
            <button
              type="button"
              className="cursor-pointer text-link"
              onClick={() => copy(status.token, "The token could not be copied.")}
            >
              Copy token
            </button>
            {configuration !== null && (
              <button
                type="button"
                className="cursor-pointer text-link"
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
        className="cursor-pointer self-start text-link text-xs"
        disabled={isBusy}
        onClick={() => void regenerate()}
      >
        Regenerate
      </button>
      {!status && (
        <span className="text-muted text-xs">Bridge unavailable. Turn it off and on to retry.</span>
      )}
    </div>
  );
}

function History() {
  const host = useHost();
  const isPaused = useSnapshotValue((snapshot) => snapshot.preferences.isHistoryPaused);
  return (
    <Toggle
      label="Pause history"
      isOn={isPaused}
      onChange={(next) => void host.history.setPaused(next)}
    />
  );
}

function Digest() {
  const host = useHost();
  const rules = useSnapshotValue((snapshot) => snapshot.preferences.digest);
  const update = (change: Partial<DigestRules>) => void host.digest.setRules(change);
  return (
    <div className="flex flex-col">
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
      <Choice
        label="Posts per person"
        value={String(rules.authorLimit)}
        options={authorLimits}
        onChange={(value) => update({ authorLimit: Number(value) })}
      />
      <div className="pt-space-3">
        <Interests rules={rules} />
      </div>
    </div>
  );
}

function detailsOf(identifier: string): ReactNode {
  if (identifier === "bridge") return <Bridge />;
  if (identifier === "history") return <History />;
  if (identifier === "digest") return <Digest />;
  if (identifier === "assistant")
    return (
      <Suspense fallback={null}>
        <AssistantChoices />
      </Suspense>
    );
  return null;
}

function Required() {
  return (
    <span className="rounded-chip bg-surface px-chip-inset py-px font-semibold text-chip text-muted shadow-ring">
      Required
    </span>
  );
}

function PluginRow({ plugin, isOn }: { plugin: Plugin; isOn: boolean }) {
  const host = useHost();
  const [isExpanded, setExpanded] = useState(false);
  const details = isOn ? detailsOf(plugin.identifier) : null;
  return (
    <div className="flex flex-col border-border-subtle border-b">
      <div className="flex min-h-plugin-row items-center gap-space-3">
        <span className="flex min-w-0 flex-1 flex-col gap-px">
          <span className="flex items-center gap-chip-gap font-medium text-foreground text-sm">
            {plugin.title}
            {plugin.isRequired && <Required />}
          </span>
          {plugin.description !== undefined && (
            <span className="truncate text-muted text-xs">{plugin.description}</span>
          )}
        </span>
        {details !== null && (
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-label={`${plugin.title} settings`}
            className="flex size-hint cursor-pointer items-center justify-center rounded-item text-secondary hover:text-foreground"
            onClick={() => setExpanded(!isExpanded)}
          >
            <ChevronDown
              size={iconSize.tiny}
              strokeWidth={stroke.strong}
              className={classes(isExpanded && "rotate-180")}
              aria-hidden="true"
            />
          </button>
        )}
        <Switch
          aria-label={plugin.title}
          checked={isOn}
          disabled={plugin.isRequired}
          onCheckedChange={(next) => void host.plugins.setEnabled(plugin.identifier, next)}
        />
      </div>
      {details !== null && isExpanded && <div className="pb-space-3">{details}</div>}
    </div>
  );
}

export function PluginChoices() {
  const host = useHost();
  const disabledPlugins = useSnapshotValue((snapshot) => snapshot.preferences.disabledPlugins);
  const list = host.plugins
    .list()
    .toSorted(
      (first, second) => Number(second.isRequired ?? false) - Number(first.isRequired ?? false),
    );
  const isOn = (plugin: Plugin) =>
    (plugin.isRequired ?? false) || !disabledPlugins.includes(plugin.identifier);
  const running = list.filter(isOn).length;
  return (
    <div className="flex flex-col">
      <Heading title="Plugins" note={`${running} of ${list.length} on`} />
      {list.map((plugin) => (
        <PluginRow key={plugin.identifier} plugin={plugin} isOn={isOn(plugin)} />
      ))}
    </div>
  );
}
