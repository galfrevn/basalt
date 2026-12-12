import { useEffect, useRef } from "react";

export function useRegionFocus(focusedRegion: string) {
  const regions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = regions.current;
    const active = document.activeElement;
    if (!container || !(active instanceof HTMLElement) || !container.contains(active)) return;
    if (active.closest("[data-region]")?.getAttribute("data-region") === focusedRegion) return;
    const region = container.querySelector<HTMLElement>(`[data-region="${focusedRegion}"]`);
    const selected = region?.querySelector<HTMLElement>("[data-selected]");
    (selected ?? region)?.focus({ preventScroll: true });
  }, [focusedRegion]);
  return regions;
}
