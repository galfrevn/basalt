import { createContext, type RefObject } from "react";

export const ScrollerContext = createContext<RefObject<HTMLElement | null> | null>(null);
export const StickyHeaderContext = createContext<RefObject<HTMLElement | null> | null>(null);
export const ScrollDirectionContext = createContext<((isDescending: boolean) => void) | null>(null);
export const CoveredContext = createContext(false);
