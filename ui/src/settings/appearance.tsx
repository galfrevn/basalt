import type { FontCatalog } from "@basalt/sdk";
import { useEffect, useState, type CSSProperties } from "react";
import { useHost, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import type { FontPurpose } from "@/styles/fonts";
import { FontSetting } from "./fonts";

const accents: readonly { identifier: string; title: string }[] = [
  { identifier: "blue", title: "Blue" },
  { identifier: "violet", title: "Violet" },
  { identifier: "pink", title: "Pink" },
  { identifier: "orange", title: "Orange" },
  { identifier: "green", title: "Green" },
  { identifier: "teal", title: "Teal" },
];

const textSizes: readonly { value: string; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
  { value: "extraLarge", label: "Extra large" },
];

const sample =
  "Spinners are a promise you cannot keep. Show the last thing you knew and say how old it is.";

function TextSize({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const position = Math.max(
    0,
    textSizes.findIndex((size) => size.value === value),
  );
  const label = textSizes[position]?.label ?? "";
  const filled = `${(position / (textSizes.length - 1)) * 100}%`;
  return (
    <section aria-labelledby="settings-text-size" className="flex flex-col gap-cozy">
      <div className="flex items-baseline justify-between gap-space-3">
        <h2
          id="settings-text-size"
          className="font-semibold text-foreground text-sm leading-heading"
        >
          Text size
        </h2>
        <span className="text-secondary text-xs leading-heading">{label}</span>
      </div>
      <div className="flex min-h-slider-row items-center gap-space-3">
        <span aria-hidden="true" className="text-secondary text-xs leading-heading">
          A
        </span>
        <div className="relative flex h-slider flex-1 items-center">
          <input
            type="range"
            min={0}
            max={textSizes.length - 1}
            step={1}
            value={position}
            aria-label="Text size"
            aria-valuetext={label}
            className="peer absolute inset-0 z-10 w-full cursor-pointer appearance-none bg-transparent opacity-0"
            onChange={(event) => {
              const size = textSizes[Number(event.target.value)];
              if (size) onChange(size.value);
            }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-x-0 h-slider-track rounded-pill bg-border"
          />
          <span
            aria-hidden="true"
            className="absolute left-0 h-slider-track rounded-pill bg-accent"
            style={{ width: filled }}
          />
          <span aria-hidden="true" className="absolute inset-x-0 flex justify-between">
            {textSizes.map((size, index) => (
              <span
                key={size.value}
                className={classes("size-slider-stop rounded-pill", index > position && "bg-muted")}
              />
            ))}
          </span>
          <span
            aria-hidden="true"
            className="absolute size-slider-thumb rounded-pill bg-accent-foreground shadow-slider-thumb peer-focus-visible:shadow-notice-ring"
            style={{ left: `calc(${filled} - var(--spacing-slider-thumb) / 2)` }}
          />
        </div>
        <span aria-hidden="true" className="text-secondary text-lg leading-heading">
          A
        </span>
      </div>
      <p className="mt-snug rounded-panel bg-surface px-settings-note py-space-3 text-base text-foreground shadow-ring-subtle">
        {sample}
      </p>
    </section>
  );
}

export function AppearanceChoices() {
  const host = useHost();
  const preferences = useSnapshotValue((snapshot) => snapshot.preferences);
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
    <div className="flex flex-col gap-settings-gap">
      <section aria-labelledby="settings-theme" className="flex flex-col gap-cozy">
        <h2 id="settings-theme" className="font-semibold text-foreground text-sm leading-heading">
          Theme
        </h2>
        <div className="grid grid-cols-3 gap-cozy">
          {host.themes.list().map((theme) => (
            <button
              key={theme.identifier}
              type="button"
              aria-pressed={preferences.theme === theme.identifier}
              className={classes(
                "theme-preview flex cursor-pointer flex-col gap-space-2 rounded-media p-space-2 text-left",
                preferences.theme === theme.identifier ? "shadow-theme-selected" : "shadow-ring",
              )}
              data-preview={theme.identifier}
              data-appearance={theme.appearance}
              style={
                {
                  "--preview-background": theme.tokens?.background,
                  "--preview-foreground": theme.tokens?.foreground,
                  "--preview-border": theme.tokens?.border,
                } as CSSProperties
              }
              onClick={() => void host.themes.apply(theme.identifier)}
            >
              <span className="theme-preview-sample" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <span className="font-medium text-foreground text-xs leading-heading">
                {theme.title}
              </span>
            </button>
          ))}
        </div>
      </section>
      <section
        aria-labelledby="settings-accent"
        className="flex items-center justify-between gap-space-4"
      >
        <h2 id="settings-accent" className="font-semibold text-foreground text-sm leading-heading">
          Accent
        </h2>
        <div role="radiogroup" aria-label="Accent" className="flex gap-cozy">
          {accents.map((accent) => (
            <button
              key={accent.identifier}
              type="button"
              role="radio"
              aria-label={accent.title}
              aria-checked={preferences.accent === accent.identifier}
              className="accent-swatch size-swatch cursor-pointer rounded-pill"
              data-swatch={accent.identifier}
              onClick={() => void host.appearance.setAccent(accent.identifier)}
            />
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-cozy">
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
      </section>
      <TextSize
        value={preferences.textSize}
        onChange={(textSize) => void host.appearance.setTextSize(textSize)}
      />
    </div>
  );
}
