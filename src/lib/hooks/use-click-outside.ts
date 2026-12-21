"use client";

import { useEffect } from "react";
import type { RefObject } from "react";

type ClickOutsideRef = RefObject<HTMLElement | null>;

/**
 * Trigger a callback when an interaction occurs outside the given ref(s) (#289).
 *
 * Supports mouse and touch input. A compatibility mousedown generated after
 * touchstart is ignored so hybrid devices do not invoke the handler twice.
 */
export function useClickOutside(
  refs: ClickOutsideRef | ClickOutsideRef[],
  handler: (event: MouseEvent | TouchEvent) => void
) {
  useEffect(() => {
    const clickOutsideRefs = Array.isArray(refs) ? refs : [refs];
    let lastTouchTime = Number.NEGATIVE_INFINITY;

    const onOutsideInteraction = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;

      const isOutside = clickOutsideRefs.every(
        (ref) => !ref.current || !ref.current.contains(target)
      );

      if (isOutside) handler(event);
    };

    const onTouchStart = (event: TouchEvent) => {
      lastTouchTime = Date.now();
      onOutsideInteraction(event);
    };

    const onMouseDown = (event: MouseEvent) => {
      // Browsers may synthesize mousedown after touchstart. Do not report the
      // same physical interaction twice on touch-capable/hybrid devices.
      if (Date.now() - lastTouchTime < 750) return;
      onOutsideInteraction(event);
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("touchstart", onTouchStart, { passive: true });

    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("touchstart", onTouchStart);
    };
  }, [refs, handler]);
}
