import { onScopeDispose, shallowRef } from 'vue';

const DRAG_THRESHOLD = 5;
const TOUCH_HOLD_MS = 400;
const TOUCH_TOLERANCE = 10;

/** What is being dragged, whether to move it or to resize it, and how far the pointer has gone since it went down, in px. */
export interface Dragged<T> {
  item: T;
  mode: 'move' | 'resize';
  dx: number;
  dy: number;
}

export interface HoldDragOptions<T> {
  movable: (item: T) => boolean;
  drop: (dragged: Dragged<T>, event: PointerEvent) => void;
  open: (item: T) => void;
  resize?: (dragged: Dragged<T>, event: PointerEvent) => void;
}

interface Gesture<T> {
  item: T;
  mode: 'move' | 'resize';
  x: number;
  y: number;
  held: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

/** Drags with pointer events: the mouse at once, a finger after holding still for 400 ms, so that scrolling the agenda
 *  moves nothing. The click the browser sends after a drag is not a tap. A press on the grip (`onResizeDown`) resizes
 *  instead of moving, with the same hold. Appointments let the agenda scroll under a finger (`touch-action: pan-x pan-y`),
 *  so once one is held its `touchmove` must be cancelled, or the browser takes the move for a scroll and cancels the
 *  pointer. The window listens, not passively, while the agenda is on screen, as FullCalendar does: in the Android app a
 *  listener on the appointment itself got that move already uncancellable. */
export function useHoldDrag<T>({ movable, drop, open, resize }: HoldDragOptions<T>) {
  const drag = shallowRef<Dragged<T> | null>(null);
  let gesture: Gesture<T> | null = null;
  let swallowClick = false;

  function onPointerDown(event: PointerEvent, item: T, mode: 'move' | 'resize' = 'move'): void {
    // A finger drag ends without a click, so what was armed to swallow one goes with the next press.
    swallowClick = false;
    if (!movable(item)) return;
    cancelDrag();
    const touch = event.pointerType === 'touch';
    const started: Gesture<T> = { item, mode, x: event.clientX, y: event.clientY, held: !touch, timer: null };
    if (touch) started.timer = setTimeout(() => (started.held = true), TOUCH_HOLD_MS);
    gesture = started;
    (event.target as Element & { setPointerCapture?: (id: number) => void }).setPointerCapture?.(event.pointerId);
  }

  function onResizeDown(event: PointerEvent, item: T): void { if (resize) onPointerDown(event, item, 'resize'); }

  function onPointerMove(event: PointerEvent): void {
    if (!gesture) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.held) {
      // A finger that moves before the hold completes is scrolling: the gesture is dropped.
      if (Math.hypot(dx, dy) > TOUCH_TOLERANCE) cancelDrag();
      return;
    }
    if (!drag.value && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    drag.value = { item: gesture.item, mode: gesture.mode, dx, dy };
  }

  function onTouchMove(event: TouchEvent): void {
    if (gesture?.held && event.cancelable) event.preventDefault();
  }
  window.addEventListener('touchmove', onTouchMove, { passive: false });
  onScopeDispose(() => window.removeEventListener('touchmove', onTouchMove), true);

  function cancelDrag(): void {
    if (gesture?.timer) clearTimeout(gesture.timer);
    gesture = null;
    drag.value = null;
  }

  function onPointerUp(event: PointerEvent): void {
    const dropped = drag.value;
    cancelDrag();
    if (!dropped) return;
    swallowClick = true;
    if (dropped.mode === 'resize') resize?.(dropped, event);
    else drop(dropped, event);
  }

  function onClick(item: T): void {
    if (swallowClick) swallowClick = false;
    else open(item);
  }

  return { drag, onPointerDown, onResizeDown, onPointerMove, onPointerUp, cancelDrag, onClick };
}
