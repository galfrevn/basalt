import {
  animate,
  useMotionValue,
  useReducedMotion,
  type AnimationPlaybackControls,
  type MotionValue,
} from "motion/react";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { motionTokens } from "@/components/arc/lib/motion-tokens";

function centerOf(element: HTMLElement): number {
  return element.offsetLeft + element.offsetWidth / 2;
}

export function useGlide(): {
  readonly region: RefObject<HTMLDivElement | null>;
  readonly offset: MotionValue<number>;
} {
  const region = useRef<HTMLDivElement>(null);
  const offset = useMotionValue(0);
  const reduced = useReducedMotion();
  const center = useRef<number | null>(null);
  const glide = useRef<AnimationPlaybackControls | null>(null);

  useLayoutEffect(() => {
    const element = region.current;
    if (!element) return;
    const previous = center.current;
    const next = centerOf(element);
    center.current = next;
    if (previous === null || previous === next) return;
    glide.current?.stop();
    if (reduced) {
      offset.jump(0);
      return;
    }
    offset.jump(offset.get() + previous - next);
    glide.current = animate(offset, 0, motionTokens.spring.smooth);
  });

  useEffect(() => {
    const remember = () => {
      if (region.current) center.current = centerOf(region.current);
    };
    window.addEventListener("resize", remember);
    return () => window.removeEventListener("resize", remember);
  }, []);

  return { region, offset };
}
