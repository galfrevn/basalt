import type { DigestRules } from "@basalt/sdk";
import { X } from "lucide-react";
import { useId, useState } from "react";
import { useHost } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";

function Interest({
  label,
  values,
  placeholder,
  describe,
  onChange,
}: {
  label: string;
  values: readonly string[];
  placeholder: string;
  describe: (value: string) => string;
  onChange: (values: string[]) => void;
}) {
  const labelIdentifier = useId();
  const [draft, setDraft] = useState("");
  return (
    <div className="flex flex-col gap-space-2">
      <span id={labelIdentifier} className="text-sm text-secondary">
        {label}
      </span>
      <form
        aria-labelledby={labelIdentifier}
        className="flex flex-wrap items-center gap-space-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft === "") return;
          onChange([...values, draft]);
          setDraft("");
        }}
      >
        {values.map((value) => (
          <span
            key={value}
            className="flex h-control items-center gap-space-1 rounded-pill border border-border pr-space-1 pl-space-3 text-sm text-foreground"
          >
            {describe(value)}
            <button
              className="grid size-space-6 cursor-pointer place-items-center rounded-pill text-secondary transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
              type="button"
              aria-label={`Remove ${describe(value)}`}
              onClick={() => onChange(values.filter((candidate) => candidate !== value))}
            >
              <X size={iconSize.tiny} strokeWidth={stroke.strong} aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          className="h-control min-w-space-24 flex-1 rounded-pill border border-dashed border-border bg-transparent px-space-3 text-sm text-foreground outline-none placeholder:text-muted focus-visible:border-accent"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          spellCheck={false}
        />
      </form>
    </div>
  );
}

export function Interests({ rules }: { rules: DigestRules }) {
  const host = useHost();
  return (
    <div className="flex flex-col gap-space-3">
      <Interest
        label="People you never want to miss"
        values={rules.accounts}
        placeholder="Add a person"
        describe={(account) => `@${account}`}
        onChange={(accounts) => void host.digest.setRules({ accounts })}
      />
      <Interest
        label="Topics"
        values={rules.keywords}
        placeholder="Add a topic"
        describe={(keyword) => keyword}
        onChange={(keywords) => void host.digest.setRules({ keywords })}
      />
    </div>
  );
}
