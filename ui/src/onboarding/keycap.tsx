const glyphs: Readonly<Record<string, string>> = {
  mod: "⌘",
  ctrl: "⌃",
  alt: "⌥",
  shift: "⇧",
  enter: "↵",
  space: "Space",
  escape: "Esc",
};

const names: Readonly<Record<string, string>> = {
  mod: "Command",
  ctrl: "Control",
  alt: "Option",
  shift: "Shift",
  enter: "Return",
  space: "Space",
  escape: "Escape",
};

export function capsOf(chord: string): readonly string[] {
  return chord.split("+");
}

export function Keycap({ cap, isLit }: { cap: string; isLit: boolean }) {
  const glyph = glyphs[cap] ?? cap.toUpperCase();
  const width = cap === "enter" ? "min-w-keycap-wide" : "min-w-keycap";
  const face = isLit
    ? "bg-accent text-accent-foreground shadow-keycap-next"
    : "bg-background text-foreground shadow-keycap";
  return (
    <kbd
      className={`grid h-keycap place-items-center rounded-panel px-cozy font-mono text-keycap font-medium transition-colors ease-standard motion-reduce:transition-none ${width} ${face}`}
    >
      <span aria-hidden="true">{glyph}</span>
      <span className="sr-only">{names[cap] ?? cap.toUpperCase()}</span>
    </kbd>
  );
}
