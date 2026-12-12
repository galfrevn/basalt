import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Tooltip } from "@/components/arc/tooltip/tooltip";

type Arming = "idle" | "pointer" | "focus";

export function LazyTooltip({ content, children }: { content: ReactNode; children: ReactElement }) {
  const [arming, setArming] = useState<Arming>("idle");
  const wrapper = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (arming !== "focus") return;
    const trigger = wrapper.current?.firstElementChild;
    if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
  }, [arming]);
  return (
    <span
      ref={wrapper}
      className="contents"
      onPointerOver={() => {
        if (arming === "idle") setArming("pointer");
      }}
      onFocus={() => {
        if (arming === "idle") setArming("focus");
      }}
    >
      {arming === "idle" ? children : <Tooltip content={content}>{children}</Tooltip>}
    </span>
  );
}
