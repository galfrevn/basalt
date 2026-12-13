import type { EntryIdentifier, FindRange } from "@basalt/sdk";

import type { FindView } from "./state";

export interface Marks {
  readonly ranges: readonly FindRange[];
  readonly isCurrent: boolean;
}

export interface EntryMarks {
  readonly text: Marks;
  readonly quoted: Marks;
}

export interface Piece {
  readonly text: string;
  readonly isMarked: boolean;
}

export const unmarked: Marks = { ranges: [], isCurrent: false };

const nothing: EntryMarks = { text: unmarked, quoted: unmarked };

export function marksOf(view: FindView, entry: EntryIdentifier | undefined): EntryMarks {
  if (entry === undefined || !view.isOpen) return nothing;
  const match = view.byEntry.get(entry);
  if (!match) return nothing;
  const isCurrent = view.matches[view.position]?.entry === entry;
  return {
    text: { ranges: match.ranges, isCurrent },
    quoted: { ranges: match.quoted, isCurrent },
  };
}

export function pieces(text: string, ranges: readonly FindRange[], offset: number): Piece[] {
  if (ranges.length === 0) return [{ text, isMarked: false }];
  const found: Piece[] = [];
  let cursor = 0;
  for (const range of ranges) {
    const start = Math.max(range.start - offset, 0);
    const end = Math.min(range.end - offset, text.length);
    if (end <= cursor || start >= text.length) continue;
    if (start > cursor) found.push({ text: text.slice(cursor, start), isMarked: false });
    found.push({ text: text.slice(start, end), isMarked: true });
    cursor = end;
  }
  if (found.length === 0) return [{ text, isMarked: false }];
  if (cursor < text.length) found.push({ text: text.slice(cursor), isMarked: false });
  return found;
}
