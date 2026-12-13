import type { FontChoice, FontGroup } from "@basalt/sdk";
import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { classes } from "@/styles/classes";
import { fontFamily, type FontPurpose } from "@/styles/fonts";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export type FontRow = { kind: "heading"; title: string } | { kind: "font"; choice: FontChoice };

const samples: Readonly<Record<FontPurpose, string>> = {
  body: "The quick brown fox",
  code: "const calm = true;",
};
const overscan = 4;
const unmeasuredRows = 12;

function section(title: string, choices: readonly FontChoice[]): FontRow[] {
  if (choices.length === 0) return [];
  return [
    { kind: "heading", title },
    ...choices.map((choice) => ({ kind: "font" as const, choice })),
  ];
}

export function fontRows(group: FontGroup, query: string): FontRow[] {
  const needle = query.trim().toLowerCase();
  const matches = (title: string) => title.toLowerCase().includes(needle);
  const curated = group.curated.filter((choice) => matches(choice.title));
  const installed = group.installed
    .filter(matches)
    .map((family) => ({ identifier: family, title: family }));
  return [...section("Suggested", curated), ...section("Installed fonts", installed)];
}

function rowPosition(index: number): CSSProperties {
  return { transform: `translateY(calc(var(--spacing-font-row) * ${index}))` };
}

function FontList({
  label,
  purpose,
  rows,
  value,
  onChange,
}: {
  label: string;
  purpose: FontPurpose;
  rows: readonly FontRow[];
  value: string;
  onChange: (identifier: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const shouldFocus = useRef(false);
  const [measure, setMeasure] = useState({ height: 0, rowHeight: 0 });
  const [first, setFirst] = useState(0);
  const [focused, setFocused] = useState<string | null>(null);
  const fonts = rows.flatMap((row, index) => (row.kind === "font" ? [index] : []));
  const indexOf = (identifier: string | null) =>
    rows.findIndex((row) => row.kind === "font" && row.choice.identifier === identifier);
  const focusedIndex = indexOf(focused);
  const selectedIndex = indexOf(value);
  const activeIndex =
    focusedIndex >= 0 ? focusedIndex : selectedIndex >= 0 ? selectedIndex : (fonts[0] ?? -1);
  const start = measure.rowHeight ? Math.max(0, first - overscan) : 0;
  const end = measure.rowHeight
    ? Math.min(rows.length, first + Math.ceil(measure.height / measure.rowHeight) + overscan)
    : Math.min(rows.length, unmeasuredRows);
  const shown = rows.flatMap((row, index) =>
    (index >= start && index < end) || index === activeIndex ? [{ row, index }] : [],
  );

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const row = element.querySelector<HTMLElement>("[data-font-row]");
      setMeasure({ height: element.clientHeight, rowHeight: row?.offsetHeight ?? 0 });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    const element = scroller.current;
    if (!element || activeIndex < 0) return;
    if (measure.rowHeight) {
      const visible = Math.floor(measure.height / measure.rowHeight);
      if (activeIndex < first) element.scrollTop = activeIndex * measure.rowHeight;
      else if (activeIndex >= first + visible)
        element.scrollTop = (activeIndex - visible + 1) * measure.rowHeight;
    }
    element
      .querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
      ?.focus({ preventScroll: true });
  }, [activeIndex, first, measure]);

  const move = (target: number | undefined) => {
    const row = target === undefined ? undefined : rows[target];
    if (row?.kind !== "font") return;
    shouldFocus.current = true;
    setFocused(row.choice.identifier);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const position = fonts.indexOf(activeIndex);
    if (event.key === "ArrowDown") move(fonts[Math.min(fonts.length - 1, position + 1)]);
    else if (event.key === "ArrowUp") move(fonts[Math.max(0, position - 1)]);
    else if (event.key === "Home") move(fonts[0]);
    else if (event.key === "End") move(fonts.at(-1));
    else if (event.key === "Enter" || event.key === " ") {
      const row = rows[activeIndex];
      if (row?.kind === "font") onChange(row.choice.identifier);
    } else return;
    event.preventDefault();
  };

  if (rows.length === 0)
    return <p className="px-space-2 py-space-3 text-sm text-secondary">No fonts match.</p>;
  return (
    <div
      ref={scroller}
      className="relative max-h-font-list overflow-y-auto overscroll-contain"
      onScroll={(event) => {
        if (!measure.rowHeight) return;
        setFirst(Math.floor(event.currentTarget.scrollTop / measure.rowHeight));
      }}
    >
      <div
        role="listbox"
        aria-label={label}
        className="relative"
        style={{ height: `calc(var(--spacing-font-row) * ${rows.length})` }}
        onKeyDown={onKeyDown}
      >
        {shown.map(({ row, index }) => {
          if (row.kind === "heading")
            return (
              <div
                key={`heading-${row.title}`}
                aria-hidden="true"
                data-font-row
                className="absolute inset-x-0 top-0 flex h-font-row items-end px-space-2 pb-space-1 text-xs text-secondary"
                style={rowPosition(index)}
              >
                {row.title}
              </div>
            );
          const { identifier, title } = row.choice;
          const isSelected = identifier === value;
          const family = { fontFamily: fontFamily(identifier, purpose) };
          return (
            <div
              key={identifier}
              role="option"
              aria-selected={isSelected}
              tabIndex={index === activeIndex ? 0 : -1}
              data-index={index}
              data-font-row
              className="absolute inset-x-0 top-0 flex h-font-row cursor-pointer items-center gap-space-3 rounded-control px-space-2 outline-none hover:bg-row-hover focus-visible:bg-row-selected"
              style={rowPosition(index)}
              onClick={() => {
                setFocused(identifier);
                onChange(identifier);
              }}
            >
              <span className="min-w-0 flex-1 truncate text-base text-foreground" style={family}>
                {title}
              </span>
              <span className="min-w-0 shrink truncate text-sm text-secondary" style={family}>
                {samples[purpose]}
              </span>
              <Icon
                glyph={glyph.check}
                size={iconSize.small}
                strokeWidth={stroke.strong}
                className={classes("shrink-0 text-accent", !isSelected && "invisible")}
                aria-hidden="true"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FontSetting({
  label,
  purpose,
  value,
  group,
  isOpen,
  onToggle,
  onChange,
}: {
  label: string;
  purpose: FontPurpose;
  value: string;
  group: FontGroup | null;
  isOpen: boolean;
  onToggle: () => void;
  onChange: (identifier: string) => void;
}) {
  const picker = useId();
  const [query, setQuery] = useState("");
  const rows = useMemo(() => (group ? fontRows(group, query) : []), [group, query]);
  const title = group?.curated.find((choice) => choice.identifier === value)?.title ?? value;
  return (
    <div className="flex flex-col gap-space-2">
      <div className="flex items-center justify-between gap-space-3">
        <h2 className="font-semibold text-foreground text-sm leading-heading">{label}</h2>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={picker}
          aria-label={`${label}, ${title}`}
          className={classes(
            "flex h-control w-choice shrink-0 cursor-pointer items-center justify-between gap-space-2 rounded-control bg-surface px-cozy text-foreground shadow-ring hover:bg-row-hover",
            purpose === "code" ? "text-xs" : "text-sm",
          )}
          onClick={onToggle}
        >
          <span className="truncate" style={{ fontFamily: fontFamily(value, purpose) }}>
            {title}
          </span>
          <Icon
            glyph={glyph.chevronDown}
            size={iconSize.tiny}
            strokeWidth={stroke.strong}
            className={classes("shrink-0 text-secondary", isOpen && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      </div>
      {isOpen && (
        <div
          id={picker}
          className="flex flex-col gap-space-2 rounded-control border border-border p-space-2"
        >
          <label className="flex h-control items-center gap-space-2 rounded-control bg-surface-muted px-space-3">
            <Icon
              glyph={glyph.search}
              size={iconSize.small}
              strokeWidth={stroke.regular}
              className="shrink-0 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              placeholder="Search fonts"
              aria-label={`Search ${label.toLowerCase()}s`}
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {group ? (
            <FontList
              key={query}
              label={label}
              purpose={purpose}
              rows={rows}
              value={value}
              onChange={onChange}
            />
          ) : (
            <p className="px-space-2 py-space-3 text-sm text-secondary">Loading fonts</p>
          )}
        </div>
      )}
    </div>
  );
}
