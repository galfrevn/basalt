import { createContext, type RefObject } from "react";

export const ScrollerContext = createContext<{
  viewport: RefObject<HTMLElement | null>;
  onDirectionChange?: (isDescending: boolean) => void;
} | null>(null);
