import { useState } from "react";

export function createFocusReturn() {
  let previous: HTMLElement | null = null;
  return {
    onOpenAutoFocus: () => {
      previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    onCloseAutoFocus: (event: Event) => {
      if (!previous?.isConnected) return;
      event.preventDefault();
      previous.focus();
    },
  };
}

export function useReturnFocus() {
  const [focus] = useState(createFocusReturn);
  return focus;
}
