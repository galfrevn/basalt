import type { AssistantFailure, AssistantTask, Post } from "@basalt/sdk";
import { useEffect, useRef } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { Button } from "@/components/arc/button/button";
import { Kbd } from "@/components/arc/kbd/kbd";
import { TextShimmer } from "@/components/arc/text-shimmer/text-shimmer";
import type { AssistantView } from "@/host/assistant";
import { useAssistant, useHost, useSnapshotValue } from "@/host/context";
import { findPost } from "@/host/posts";
import { PanelHeader } from "@/shell/panel";
import { iconSize, stroke } from "@/styles/icons";
import { avatarSize } from "@/styles/images";
import { relativeTime } from "@/timeline/time";
import { plainText } from "@/timeline/text";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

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

function Source({ post }: { post: Post }) {
  const host = useHost();
  return (
    <div className="mx-context mt-space-3 flex shrink-0 flex-col gap-space-1 rounded-panel bg-surface px-space-3 py-cozy shadow-ring-subtle">
      <span className="flex min-w-0 items-center gap-snug text-xs">
        <Avatar
          className="size-avatar-source! shrink-0 border-0! bg-placeholder! text-2xs!"
          name={post.author.name}
          aria-hidden="true"
          {...(post.author.avatar
            ? { src: host.transport.image(post.author.avatar, avatarSize.small) }
            : {})}
        />
        <b className="min-w-0 truncate font-semibold text-foreground">{post.author.name}</b>
        <time className="shrink-0 text-muted" dateTime={post.createdAt}>
          · {relativeTime(post.createdAt)}
        </time>
      </span>
      <span className="line-clamp-2 text-xs leading-body text-secondary">
        {plainText(post.text)}
      </span>
    </div>
  );
}

function Disclosure({ address }: { address: string }) {
  const host = useHost();
  const question = useRef<HTMLHeadingElement>(null);
  useEffect(() => question.current?.focus(), []);
  const agree = () =>
    void host.assistant.consent().catch(() => host.failure.set("Your choice could not be saved."));
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-space-3 overflow-y-auto p-context text-sm text-secondary">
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
  const paragraphs = view.text.split("\n\n");
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-space-3 overflow-y-auto p-context">
      {view.text === "" && isStreaming ? (
        <TextShimmer className="text-label">Waiting for the model</TextShimmer>
      ) : (
        <div className="flex flex-col gap-space-3" aria-busy={isStreaming}>
          {paragraphs.map((paragraph, position) => (
            <p
              key={position}
              className="text-label leading-summary whitespace-pre-wrap text-foreground select-text"
            >
              {paragraph}
              {isStreaming && position === paragraphs.length - 1 && (
                <span
                  aria-hidden="true"
                  className="ml-px inline-block h-caret-tall w-caret rounded-caret bg-accent align-text-bottom"
                />
              )}
            </p>
          ))}
        </div>
      )}
      {view.phase === "failed" ? (
        <p role="status" className="text-xs text-secondary">
          {described(view.failure, view.task)}
        </p>
      ) : (
        <p role="status" className="sr-only">
          {view.phase === "stopped" ? "Stopped." : view.phase === "finished" ? "Done." : ""}
        </p>
      )}
      {view.phase !== "streaming" && view.phase !== "finished" && (
        <div className="flex flex-wrap items-center gap-space-2">
          <Button size="sm" variant="secondary" onClick={() => void host.assistant.run(view.task)}>
            Try again
          </Button>
          {view.phase === "failed" && settingsFailures.has(view.failure.kind) && (
            <Button size="sm" variant="ghost" onClick={() => host.panels.toggle("settings")}>
              Open settings
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Footer({ view }: { view: Exclude<AssistantView, { phase: "closed" }> }) {
  const host = useHost();
  const assistant = useSnapshotValue((snapshot) => snapshot.preferences.assistant);
  const isLocal = assistant.provider === "local";
  const model = isLocal ? assistant.localModel : assistant.remoteModel;
  const hasText = view.phase !== "consent" && view.text !== "";
  return (
    <div className="flex shrink-0 items-center gap-snug border-t border-border px-space-3 py-cozy">
      <span className="min-w-0 flex-1 truncate text-key text-muted">
        {isLocal ? "On this Mac" : "Remote"}
        {model === "" ? "" : ` · ${model}`}
      </span>
      {view.phase === "streaming" && (
        <button
          className="pressable flex h-title-action cursor-pointer items-center gap-snug rounded-control bg-surface px-cozy text-xs font-medium text-foreground shadow-ring"
          type="button"
          onClick={() => void host.assistant.cancel()}
        >
          Stop <Kbd keys="Escape" size="sm" />
        </button>
      )}
      {hasText && (
        <button
          className="pressable flex h-title-action cursor-pointer items-center rounded-control px-cozy text-xs font-medium text-secondary transition-colors ease-standard hover:text-foreground motion-reduce:transition-none"
          type="button"
          onClick={() =>
            void host.share
              .copy(view.text)
              .catch(() => host.failure.set("The answer could not be copied."))
          }
        >
          Copy
        </button>
      )}
    </div>
  );
}

export function AssistantPanel() {
  const host = useHost();
  const view = useAssistant();
  const task = view.phase === "closed" ? null : view.task;
  const post = useSnapshotValue((snapshot) =>
    task && "post" in task ? (findPost(snapshot, task.post) ?? null) : null,
  );
  if (view.phase === "closed") return null;
  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label="Assistant">
      <PanelHeader
        title={titles[view.task.kind]}
        icon={
          <Icon
            glyph={glyph.sparkle}
            className="shrink-0 text-secondary"
            size={iconSize.action}
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
        }
        closeLabel="Close assistant"
        onClose={() => void host.assistant.close()}
      />
      {post && <Source post={post} />}
      {view.phase === "consent" ? <Disclosure address={view.address} /> : <Answer view={view} />}
      <Footer view={view} />
    </section>
  );
}
