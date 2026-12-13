import type { DigestRules } from "@basalt/sdk";
import { useState } from "react";
import { useHost } from "@/host/context";

export function Interests({ rules }: { rules: DigestRules }) {
  const host = useHost();
  const [draft, setDraft] = useState("");
  const submit = () => {
    const trimmed = draft.trim();
    if (trimmed === "") return;
    if (trimmed.startsWith("@")) {
      void host.digest.setRules({
        accounts: [...rules.accounts, trimmed.slice(1)],
      });
    } else {
      void host.digest.setRules({
        keywords: [...rules.keywords, trimmed],
      });
    }
    setDraft("");
  };
  return (
    <div className="flex flex-wrap items-center gap-chip-gap">
      <span className="text-xs text-secondary">Interests</span>
      {rules.accounts.map((handle) => (
        <button
          key={`@${handle}`}
          className="flex h-chip cursor-pointer items-center rounded-pill px-space-3 text-xs font-medium text-foreground shadow-ring bg-surface-raised hover:bg-row-selected"
          type="button"
          aria-label={`Remove @${handle}`}
          onClick={() =>
            void host.digest.setRules({
              accounts: rules.accounts.filter((candidate) => candidate !== handle),
            })
          }
        >
          @{handle}
        </button>
      ))}
      {rules.keywords.map((keyword) => (
        <button
          key={keyword}
          className="flex h-chip cursor-pointer items-center rounded-pill px-space-3 text-xs font-medium text-foreground shadow-ring bg-surface-raised hover:bg-row-selected"
          type="button"
          aria-label={`Remove ${keyword}`}
          onClick={() =>
            void host.digest.setRules({
              keywords: rules.keywords.filter((candidate) => candidate !== keyword),
            })
          }
        >
          {keyword}
        </button>
      ))}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          className="h-chip rounded-pill bg-transparent px-space-3 text-xs font-medium text-accent outline-none placeholder:text-accent"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={submit}
          placeholder="Add a topic"
          aria-label="Add a topic"
          autoComplete="off"
          spellCheck={false}
        />
      </form>
    </div>
  );
}
