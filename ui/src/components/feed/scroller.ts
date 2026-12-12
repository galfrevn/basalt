import { createContext, type RefObject } from "react";

export const ScrollerContext = createContext<RefObject<HTMLElement | null> | null>(null);
