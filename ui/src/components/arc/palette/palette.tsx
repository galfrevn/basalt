"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import type { Transition, ValueAnimationTransition, Variants } from "motion/react";
import { Check, Command as CommandIcon, Search } from "lucide-react";
import { Kbd } from "../kbd/kbd";
import { motionTokens } from "../lib/motion-tokens";
import styles from "./palette.module.css";

export interface CommandItem { id: string; label: string; group?: string; icon?: ReactNode; shortcut?: string; trailing?: "check"; /** A second line under the label, for a result that stands for a person. */ sublabel?: string; /** A short state word at the right edge, before the shortcut. */ badge?: string; /** How tall the row stands: a plain row by default, taller for two lines, shorter for a follow-up action. */ height?: "person" | "compact"; }
export interface CommandPaletteProps { items: CommandItem[]; placeholder?: string; query: string; onQueryChange: (query: string) => void; /** hasModifier is true when the reader held the platform modifier, for a caller that offers a second way to run the item. */
  onSelect?: (item: CommandItem, hasModifier: boolean) => void; onActiveChange?: (item: CommandItem | undefined) => void; onClose?: () => void; label?: string; footer?: ReactNode; /** Drawn at the right edge of the field, in place of the close key. */ field?: ReactNode; /** The icon at the left of the field. */ fieldIcon?: ReactNode; }

const enter: Transition = { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] };
const leave: Transition = { duration: motionTokens.duration.instant, ease: [...motionTokens.ease.standard] };
const GLIDE_ROWS = 6;
/** The list scrolls past about ten rows, so an open builds a few more than that and leaves the rest to the frame after it paints. */
const FIRST_SCREEN_ROWS = 16;
/** Rows fade out while the rest glide into their place; when the list snaps they leave at once so nothing overlaps the new rows. */
const rowExit: Variants = { exit: (glide: boolean) => ({ opacity: 0, transition: glide ? leave : { duration: 0 } }) };

/** The caller filters, scores and orders the items; this draws them, keeps the groups it is given and runs the one the reader picks. */
export function CommandPalette({ items, placeholder = "Search commands", query, onQueryChange, onSelect, onActiveChange, onClose, label = "Command palette", footer, field, fieldIcon }: CommandPaletteProps) {
  const inputId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [listHeight, setListHeight] = useState<number | "auto">("auto");
  const reduced = useReducedMotion();
  const listRef = useRef<HTMLDivElement>(null);
  const lastPointer = useRef({ x: -1, y: -1 });
  const highlightShown = useRef(false);
  /** Keyboard moves land the highlight instantly; only pointer moves glide. */
  const keyboardMove = useRef(false);
  const highlightY = useMotionValue(0);
  const highlightHeight = useMotionValue(0);
  const highlightOpacity = useMotionValue(0);
  // The list reads top to bottom in the order it was given, so arrow keys walk what you see.
  const { groupedItems, filtered } = useMemo(() => {
    const grouped = new Map<string, CommandItem[]>();
    for (const item of items) {
      const group = item.group ?? "Actions";
      grouped.set(group, [...(grouped.get(group) ?? []), item]);
    }
    const flat: CommandItem[] = [];
    const groups = [...grouped.entries()].map(([group, entries]) => [group, entries.map(item => ({ item, index: flat.push(item) - 1 }))] as const);
    return { groupedItems: groups, filtered: flat };
  }, [items]);
  // The rows below the fold are built one frame later, so opening costs a screen of rows rather than the whole list.
  const [builtRows, setBuiltRows] = useState(FIRST_SCREEN_ROWS);
  const shownGroups = useMemo(() => builtRows >= filtered.length ? groupedItems : groupedItems.map(([group, entries]) => [group, entries.filter(({ index }) => index < builtRows)] as const).filter(([, entries]) => entries.length > 0), [groupedItems, filtered.length, builtRows]);
  const [shift, setShift] = useState({ list: filtered, glide: true });
  if (shift.list !== filtered) {
    const before = new Map(shift.list.map((item, index) => [item.id, index]));
    setShift({ list: filtered, glide: filtered.every((item, index) => Math.abs((before.get(item.id) ?? index) - index) <= GLIDE_ROWS) });
  }
  const glide = shift.glide && !reduced;
  // The first result is active until the pointer or the arrow keys pick another, so Enter always has a target.
  const safeActiveIndex = filtered.length ? Math.min(activeIndex ?? 0, filtered.length - 1) : -1;
  const activeId = filtered[safeActiveIndex]?.id;

  useEffect(() => {
    if (builtRows >= filtered.length) return;
    const handle = requestAnimationFrame(() => setBuiltRows(filtered.length));
    return () => cancelAnimationFrame(handle);
  }, [builtRows, filtered.length]);

  // The results frame follows the list height, so filtering closes or opens the gap instead of snapping.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(([entry]) => setListHeight(Math.round(entry?.borderBoxSize?.[0]?.blockSize ?? list.offsetHeight)));
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  // One highlight follows the active result: it glides on a snappy spring for the pointer, lands instantly for arrow keys, and fades in when it first appears.
  useLayoutEffect(() => {
    const node = activeId ? document.getElementById(`${inputId}-${activeId}`) : null;
    if (!node) {
      highlightShown.current = false;
      animate(highlightOpacity, 0, { duration: reduced ? 0 : motionTokens.duration.instant });
      return;
    }
    const move: ValueAnimationTransition<number> = !highlightShown.current || reduced || keyboardMove.current ? { duration: 0 } : motionTokens.spring.snappy;
    // Rows sit inside positioned groups, so their offset is summed up to the list (layout transforms stay out of it).
    let top = 0;
    for (let element: HTMLElement | null = node; element && element !== listRef.current; element = element.offsetParent as HTMLElement | null) top += element.offsetTop + (element === node ? 0 : element.clientTop);
    animate(highlightY, top, move);
    animate(highlightHeight, node.offsetHeight, move);
    animate(highlightOpacity, 1, { duration: reduced ? 0 : motionTokens.duration.instant });
    highlightShown.current = true;
  }, [activeId, filtered, inputId, reduced, highlightY, highlightHeight, highlightOpacity]);

  useEffect(() => {
    if (!activeId) return;
    document.getElementById(`${inputId}-${activeId}`)?.scrollIntoView({ block: "nearest" });
  }, [activeId, inputId]);

  const active = filtered[safeActiveIndex];
  useEffect(() => { onActiveChange?.(active); }, [active, onActiveChange]);

  function choose(item: CommandItem, hasModifier = false) {
    onSelect?.(item, hasModifier);
    setActiveIndex(null);
  }
  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) keyboardMove.current = true;
    if (event.key === "ArrowDown") { event.preventDefault(); setActiveIndex(Math.min(safeActiveIndex + 1, Math.max(filtered.length - 1, 0))); }
    if (event.key === "ArrowUp") { event.preventDefault(); setActiveIndex(Math.max(safeActiveIndex - 1, 0)); }
    if (event.key === "Home") { event.preventDefault(); setActiveIndex(0); }
    if (event.key === "End") { event.preventDefault(); setActiveIndex(Math.max(filtered.length - 1, 0)); }
    // Enter runs the highlighted result; after typing, with nothing highlighted yet, it runs the top match.
    const target = filtered[safeActiveIndex];
    if (event.key === "Enter" && target) { event.preventDefault(); choose(target, event.metaKey || event.ctrlKey); }
    if (event.key === "Escape") { event.preventDefault(); onClose?.(); }
  }

  return <motion.div className={styles.palette} initial={reduced ? false : { opacity: 0, y: 6, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={reduced ? { duration: 0 } : { default: motionTokens.spring.smooth, opacity: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.enter] } }}>
    <div className={styles.searchRow}>
      <span className={styles.searchIcon}>{fieldIcon ?? <Search width={16} height={16} strokeWidth={1.75} aria-hidden="true"/>}</span>
      <label className={styles.visuallyHidden} htmlFor={inputId}>{label}</label>
      <input id={inputId} role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls={`${inputId}-results`} aria-activedescendant={activeId ? `${inputId}-${activeId}` : undefined} value={query} onChange={event => { onQueryChange(event.target.value); setActiveIndex(null); }} onKeyDown={handleKeyDown} placeholder={placeholder} autoComplete="off"/>
      {field ?? (onClose ? <button className={styles.closeButton} type="button" aria-label="Close command palette" onClick={onClose}>Esc</button> : null)}
    </div>
    <motion.div className={styles.resultsFrame} initial={false} animate={{ height: listHeight }} transition={reduced ? { duration: 0 } : motionTokens.spring.smooth}>
      <motion.div ref={listRef} layoutScroll id={`${inputId}-results`} className={styles.results} role="listbox" aria-label="Command results">
        <motion.span className={styles.highlight} style={{ y: highlightY, height: highlightHeight, opacity: highlightOpacity }} aria-hidden="true"/>
        {/* Results leave before the empty state arrives, so the frame makes one height change instead of two. */}
        <AnimatePresence mode="wait" initial={false}>
          {filtered.length ? <motion.div key="results" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, transition: leave }} transition={enter}>
            {/* Filtered-out rows pop out of the flow as they fade, so the rest glide up and the frame starts closing on the same keystroke. */}
            <AnimatePresence mode="popLayout" initial={false} custom={glide}>
              {shownGroups.map(([group, entries]) => <motion.div layout={glide ? "position" : false} className={styles.group} role="group" aria-label={group} key={group} variants={rowExit} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit="exit" transition={reduced ? { duration: 0 } : { default: enter, layout: motionTokens.spring.smooth }}>
                <span className={styles.groupHeading} aria-hidden="true">{group}</span>
                <AnimatePresence mode="popLayout" initial={false} custom={glide}>{entries.map(({ item, index }) => <motion.button layout={glide ? "position" : false} key={item.id} id={`${inputId}-${item.id}`} className={`${styles.result} ${item.height === "person" ? styles.personResult : item.height === "compact" ? styles.compactResult : ""} ${index === safeActiveIndex ? styles.activeResult : ""}`} type="button" role="option" aria-selected={index === safeActiveIndex} onClick={() => choose(item)} onPointerMove={event => {
                  // Ignore the synthetic moves browsers send while the list scrolls under a still pointer.
                  if (event.clientX === lastPointer.current.x && event.clientY === lastPointer.current.y) return;
                  lastPointer.current = { x: event.clientX, y: event.clientY };
                  keyboardMove.current = false;
                  if (index !== safeActiveIndex) setActiveIndex(index);
                }} variants={rowExit} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit="exit" transition={reduced ? { duration: 0 } : { default: enter, layout: motionTokens.spring.smooth }}><span className={styles.itemIcon} aria-hidden="true">{item.icon ?? <CommandIcon width={15} height={15}/>}</span>{item.sublabel ? <span className={styles.labels}><span className={styles.resultLabel}>{item.label}</span><span className={styles.sublabel}>{item.sublabel}</span></span> : <span className={styles.resultLabel}>{item.label}</span>}{item.badge && <span className={styles.badge}>{item.badge}</span>}{item.trailing === "check" && <span className={styles.check}><Check width={14} height={14} strokeWidth={2.25} aria-label="Current"/></span>}{item.shortcut && <Kbd className={styles.shortcut} keys={item.shortcut} size="sm"/>}</motion.button>)}</AnimatePresence>
              </motion.div>)}
            </AnimatePresence>
          </motion.div> : <motion.div key="empty" className={styles.empty} initial={reduced ? false : { opacity: 0, y: 6, filter: `blur(${motionTokens.blur.subtle}px)` }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4, transition: leave }} transition={enter}><span><Search width={20} height={20} aria-hidden="true"/></span><strong>No results for “{query.trim()}”</strong><small>Try a different word or clear the search.</small></motion.div>}
        </AnimatePresence>
      </motion.div>
    </motion.div>
    {footer && <div className={styles.footer}>{footer}</div>}
    <span className={styles.visuallyHidden} role="status" aria-live="polite">{query.trim() ? filtered.length ? `${filtered.length} ${filtered.length === 1 ? "result" : "results"}` : "No results" : ""}</span>
  </motion.div>;
}

export default CommandPalette;
