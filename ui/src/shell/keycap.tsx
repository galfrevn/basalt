import type { ReactNode } from "react";

export function KeyCap({ children }: { children: ReactNode }) {
  return (
    <kbd className="flex h-hint shrink-0 items-center rounded-media-badge px-hint-inset font-mono text-key text-secondary shadow-ring">
      {children}
    </kbd>
  );
}
