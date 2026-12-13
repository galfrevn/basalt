import { hintLabels, hintOffset, type HintKind } from "./labels";

export interface HintTarget {
  readonly label: string;
  readonly element: HTMLElement;
  readonly left: number;
  readonly top: number;
}

interface Viewport {
  readonly width: number;
  readonly height: number;
}

const rowSelector = "[data-row]";
const actionSelector = ".post-actions > div > button";
const linkSelector = "a[href]";

function intersects(rectangle: DOMRect, viewport: Viewport): boolean {
  return rectangle.bottom > 0 && rectangle.top < viewport.height;
}

function isWithin(rectangle: DOMRect, viewport: Viewport): boolean {
  return (
    rectangle.top >= 0 &&
    rectangle.left >= 0 &&
    rectangle.bottom <= viewport.height &&
    rectangle.right <= viewport.width &&
    rectangle.width > 0
  );
}

function shownInRow(row: Element, viewport: Viewport): { element: HTMLElement; kind: HintKind }[] {
  const found = [
    ...[...row.querySelectorAll<HTMLElement>(actionSelector)].map((element) => ({
      element,
      kind: "action" as const,
    })),
    ...[...row.querySelectorAll<HTMLElement>(linkSelector)].map((element) => ({
      element,
      kind: "link" as const,
    })),
  ];
  return found.filter((candidate) => isWithin(candidate.element.getBoundingClientRect(), viewport));
}

export function collectTargets(root: ParentNode, viewport: Viewport): readonly HintTarget[] {
  const rows = [...root.querySelectorAll(rowSelector)].filter((row) =>
    intersects(row.getBoundingClientRect(), viewport),
  );
  return rows.flatMap((row, index) => {
    const found = shownInRow(row, viewport);
    const labels = hintLabels(
      index,
      found.map((candidate) => candidate.kind),
    );
    return found.flatMap((candidate, position) => {
      const label = labels[position];
      if (label === undefined || label === null) return [];
      const rectangle = candidate.element.getBoundingClientRect();
      const offset = hintOffset[candidate.kind];
      return [
        {
          label,
          element: candidate.element,
          left: rectangle.left + offset.left,
          top: rectangle.top + offset.top,
        },
      ];
    });
  });
}
