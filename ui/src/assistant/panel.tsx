import type { AssistantFailure, AssistantTask } from "@basalt/sdk";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/arc/button/button";
import { Kbd } from "@/components/arc/kbd/kbd";
import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import type { AssistantView } from "@/host/assistant";
import { useAssistant, useHost } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";

const titles: Record<AssistantTask["kind"], string> = {
  explain: "Explanation",
  summarize: "Conversation summary",
  translate: "Translation",
  missed: "What you missed",
};

function described(failure: AssistantFailure, task: AssistantTask): string {
  switch (failure.kind) {
    case "consentRequired":
      return "The provider needs your agreement first.";
    case "missingKey":
      return "Save a key for the remote provider in Settings.";
    case "missingModel":
      return "Choose a model in Settings, under Assistant.";
    case "invalidKey":
      return "The saved key has characters a key cannot have. Replace it in Settings.";
    case "invalidAddress":
      return "The provider address is not allowed. A local provider must run on this Mac, and a remote one must use https.";
    case "nothingToRead":
      return task.kind === "missed"
        ? "Nothing new since you last read."
        : "Those posts are not loaded anymore.";
    case "unreachable":
      return "The provider could not be reached. Check that it is running.";
    case "timedOut":
      return "The provider took too long to answer.";
    case "unauthorized":
      return "The provider refused the key.";
    case "rateLimited":
      return "The provider is limiting requests. Try again in a moment.";
    case "rejected":
      return `The provider answered with an error (${failure.status}).`;
    case "malformed":
      return "The answer could not be read.";
    case "interrupted":
      return "The provider stopped before finishing.";
    case "keychain":
      return "The Keychain could not be read.";
  }
}

const settingsFailures = new Set<AssistantFailure["kind"]>([
  "missingKey",
  "missingModel",
  "invalidKey",
  "invalidAddress",
]);

function Disclosure({ address }: { address: string }) {
  const host = useHost();
  const question = useRef<HTMLHeadingElement>(null);
  useEffect(() => question.current?.focus(), []);
  const agree = () =>
    void host.assistant.consent().catch(() => host.failure.set("Your choice could not be saved."));
  return (
    <div className="flex flex-col gap-space-3 text-sm text-secondary">
      <h3
        ref={question}
        tabIndex={-1}
        className="text-base font-semibold text-foreground outline-none"
      >
        Send posts to this provider?
      </h3>
      <p>
        To answer, Basalt sends the text of the posts you ask about, with their authors&apos; names
        and handles, to <span className="break-all text-foreground">{address}</span>.
      </p>
      <p>
        Nothing is sent until you run a command, and nothing else leaves this Mac. You will not be
        asked again for this address.
      </p>
      <div className="flex gap-space-2">
        <Button size="sm" variant="primary" onClick={agree}>
          Send
        </Button>
        <Button size="sm" variant="ghost" onClick={() => void host.assistant.close()}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function Answer({ view }: { view: Exclude<AssistantView, { phase: "closed" | "consent" }> }) {
  const host = useHost();
  const isStreaming = view.phase === "streaming";
  return (
    <div className="flex flex-col gap-space-3">
      {view.text === "" && isStreaming ? (
        <TextShimmer className="text-sm">Waiting for the model</TextShimmer>
      ) : (
        <p
          className="text-sm whitespace-pre-wrap text-foreground select-text"
          aria-busy={isStreaming}
        >
          {view.text}
        </p>
      )}
      <div role="status" className="text-xs text-secondary">
        {view.phase === "stopped" && "Stopped."}
        {view.phase === "finished" && "Done."}
        {view.phase === "failed" && described(view.failure, view.task)}
      </div>
      <div className="flex flex-wrap items-center gap-space-2">
        {isStreaming && (
          <Button size="sm" variant="secondary" onClick={() => void host.assistant.cancel()}>
            Stop <Kbd keys="Escape" size="sm" />
          </Button>
        )}
        {!isStreaming && view.text !== "" && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              void host.share
                .copy(view.text)
                .catch(() => host.failure.set("The answer could not be copied."))
            }
          >
            Copy
          </Button>
        )}
        {(view.phase === "failed" || view.phase === "stopped") && (
          <Button size="sm" variant="ghost" onClick={() => void host.assistant.run(view.task)}>
            Try again
          </Button>
        )}
        {view.phase === "failed" && settingsFailures.has(view.failure.kind) && (
          <Button size="sm" variant="ghost" onClick={() => host.panels.toggle("settings")}>
            Open settings
          </Button>
        )}
      </div>
    </div>
  );
}

export function AssistantPanel() {
  const host = useHost();
  const view = useAssistant();
  if (view.phase === "closed") return null;
  return (
    <section
      className="min-h-0 flex-1 overflow-y-auto px-space-4 pb-space-8"
      aria-label="Assistant"
    >
      <div className="mb-space-3 flex items-center justify-between gap-space-2">
        <h2 className="text-lg font-semibold text-foreground">{titles[view.task.kind]}</h2>
        <Tooltip content="Close" side="bottom">
          <button
            type="button"
            className="grid size-control cursor-pointer place-items-center rounded-pill text-secondary transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
            aria-label="Close assistant"
            onClick={() => void host.assistant.close()}
          >
            <X size={iconSize.small} strokeWidth={stroke.regular} aria-hidden="true" />
          </button>
        </Tooltip>
      </div>
      {view.phase === "consent" ? <Disclosure address={view.address} /> : <Answer view={view} />}
    </section>
  );
}
