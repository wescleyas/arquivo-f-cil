// Touch gestures on an item: holding it selects it, and in the list a sideways swipe favourites or trashes it.
import { useEffect, useRef, type PointerEvent } from "react";
import type { Entry } from "./model";

const HOLD_MS = 500;
const MOVE_TOLERANCE = 10;
const SWIPE_DISTANCE = 85;
const SWIPE_DRIFT = 35;

export function useEntryGestures(options: {
  swipe: boolean;
  onHold: (entry: Entry) => void;
  onSwipe: (entry: Entry, direction: "right" | "left") => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointer = useRef({ x: 0, y: 0, held: false });
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return {
    cancel,
    /** True once after a hold or swipe, so the click that follows it does not also open the item. */
    consumeHold() {
      const held = pointer.current.held;
      pointer.current.held = false;
      return held;
    },
    pointerDown(event: PointerEvent, entry: Entry) {
      if (event.button !== 0) return;
      pointer.current = { x: event.clientX, y: event.clientY, held: false };
      timer.current = setTimeout(() => {
        pointer.current.held = true;
        options.onHold(entry);
      }, HOLD_MS);
    },
    pointerMove(event: PointerEvent) {
      if (
        Math.abs(event.clientX - pointer.current.x) > MOVE_TOLERANCE ||
        Math.abs(event.clientY - pointer.current.y) > MOVE_TOLERANCE
      )
        cancel();
    },
    pointerUp(event: PointerEvent, entry: Entry) {
      cancel();
      const dx = event.clientX - pointer.current.x;
      const dy = event.clientY - pointer.current.y;
      if (
        options.swipe &&
        Math.abs(dx) > SWIPE_DISTANCE &&
        Math.abs(dy) < SWIPE_DRIFT &&
        !entry.trashed
      ) {
        pointer.current.held = true;
        options.onSwipe(entry, dx > 0 ? "right" : "left");
      }
    },
  };
}
