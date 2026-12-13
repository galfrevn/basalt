import { useState } from "react";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export interface ChipEditorProps {
  label: string;
  words: readonly string[];
  onChange: (words: readonly string[]) => void;
}

export function withWord(words: readonly string[], draft: string): readonly string[] {
  const word = draft.trim().toLowerCase();
  if (word.length === 0 || words.includes(word)) return words;
  return [...words, word];
}

export function withoutWord(words: readonly string[], word: string): readonly string[] {
  return words.filter((kept) => kept !== word);
}

export function ChipEditor({ label, words, onChange }: ChipEditorProps) {
  const [isWriting, setWriting] = useState(false);
  const [draft, setDraft] = useState("");

  const remove = (word: string) => onChange(withoutWord(words, word));

  const commit = () => {
    setDraft("");
    const next = withWord(words, draft);
    if (next !== words) onChange(next);
  };

  return (
    <div className="flex flex-wrap items-center gap-chip-gap" role="group" aria-label={label}>
      {words.map((word) => (
        <span
          key={word}
          className="inline-flex h-chip items-center gap-chip-gap rounded-pill pr-space-2 pl-space-3 text-xs text-foreground inset-ring inset-ring-border"
        >
          {word}
          <button
            type="button"
            aria-label={`Remove ${word}`}
            className="flex cursor-pointer text-secondary transition-colors ease-standard hover:text-foreground motion-reduce:transition-none"
            onClick={() => remove(word)}
          >
            <Icon
              glyph={glyph.close}
              size={iconSize.tiny}
              strokeWidth={stroke.strong}
              aria-hidden="true"
            />
          </button>
        </span>
      ))}
      {isWriting ? (
        <input
          autoFocus
          value={draft}
          aria-label={`Add a word to ${label}`}
          className="h-chip min-w-chip-field rounded-pill bg-background px-space-3 text-xs text-foreground outline-none inset-ring inset-ring-accent"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            commit();
            setWriting(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
              return;
            }
            if (event.key === "Escape") {
              event.preventDefault();
              setDraft("");
              setWriting(false);
              return;
            }
            if (event.key === "Backspace" && draft.length === 0) {
              const last = words[words.length - 1];
              if (last !== undefined) remove(last);
            }
          }}
        />
      ) : (
        <button
          type="button"
          className="inline-flex h-chip cursor-pointer items-center gap-chip-gap rounded-pill border border-dashed border-border px-space-3 text-xs text-secondary transition-colors ease-standard hover:text-foreground motion-reduce:transition-none"
          onClick={() => setWriting(true)}
        >
          <Icon
            glyph={glyph.plus}
            size={iconSize.tiny}
            strokeWidth={stroke.strong}
            aria-hidden="true"
          />
          Add a word
        </button>
      )}
    </div>
  );
}
