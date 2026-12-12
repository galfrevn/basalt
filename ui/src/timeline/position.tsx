import { isSameSurface, type Surface } from "@basalt/sdk";
import { createContext, useContext, useEffect, useMemo, useState, type RefObject } from "react";
import type { Virtualizer } from "@/components/feed/virtualizer";
import { useHost, useSnapshotValue } from "@/host/context";
import { watchReports } from "./report";
import { createRestorer } from "./restore";

export interface ReadingPosition {
  restore: { key: string; offset: number } | null;
  report(rows: readonly { key: string; offset: number }[]): void;
  acknowledge(): void;
}

export const PositionContext = createContext<ReadingPosition | null>(null);

export function useSurfacePosition(surface: Surface): ReadingPosition {
  const host = useHost();
  const restore = useSnapshotValue((snapshot) =>
    isSameSurface(snapshot.surface, surface) ? snapshot.restorePosition : null,
  );
  return useMemo(
    () => ({
      restore: restore ? { key: restore.identifier, offset: restore.offset } : null,
      report: (rows) => {
        void host.transport.rememberPosition(
          surface,
          rows.map(({ key, offset }) => ({ identifier: key, offset })),
        );
      },
      acknowledge: () => {
        void host.transport.acknowledgeRestore(surface);
      },
    }),
    [surface, restore, host],
  );
}

function rowStart(transform: string): number {
  return Number.parseFloat(transform.slice("translateY(".length)) || 0;
}

export function positionOffset(top: number, transform: string): number {
  return Math.round(top - rowStart(transform));
}

export function useReadingPosition<Item>(
  virtualizer: Virtualizer,
  scroller: RefObject<HTMLElement | null> | null,
  items: readonly Item[],
  identify: (item: Item) => string,
  isActive: boolean,
) {
  const position = useContext(PositionContext);
  const [restorer] = useState(createRestorer);

  useEffect(() => {
    if (isActive) return () => restorer.leave();
  }, [isActive, restorer]);

  useEffect(() => {
    const element = scroller?.current;
    if (!element || !position || !isActive) return;
    const request = position.restore;
    const acknowledge = () => position.acknowledge();
    const cancel = () => restorer.cancel(acknowledge);
    const cancelOnKey = (event: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key))
        cancel();
    };
    const cancelOnPointer = (event: PointerEvent) => {
      if (event.target === element) cancel();
    };
    element.addEventListener("wheel", cancel, { passive: true });
    element.addEventListener("touchmove", cancel, { passive: true });
    element.addEventListener("keydown", cancelOnKey);
    element.addEventListener("pointerdown", cancelOnPointer);
    restorer.restore(
      request !== null && items.some((item) => identify(item) === request.key),
      () => {
        if (request) virtualizer.restoreRow(request.key, request.offset);
      },
      acknowledge,
    );
    return () => {
      restorer.release();
      element.removeEventListener("wheel", cancel);
      element.removeEventListener("touchmove", cancel);
      element.removeEventListener("keydown", cancelOnKey);
      element.removeEventListener("pointerdown", cancelOnPointer);
    };
  }, [scroller, position, isActive, items, identify, virtualizer, restorer]);

  useEffect(() => {
    const element = scroller?.current;
    if (!element || !position || !isActive) return;
    return watchReports(element, window, document, () => {
      if (position.restore) return;
      const { anchor, last } = virtualizer.span;
      const rows = items.slice(anchor, last + 1).map((item) => {
        const key = identify(item);
        return { key, offset: positionOffset(virtualizer.top, virtualizer.positionOf(key)) };
      });
      if (rows.length > 0) position.report(rows);
    });
  }, [scroller, position, isActive, virtualizer, items, identify]);
}
