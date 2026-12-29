// Dragging an appointment on the agenda: the mouse drags at once, a finger holds it 400 ms first so a scroll moves
// nothing, and the click that follows a drag is not a tap. A press on the bottom grip drags to resize instead of
// to move, with the same hold.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type EffectScope, effectScope } from 'vue';

import { useHoldDrag } from './useHoldDrag';

interface Item {
  id: string;
}

const ITEM: Item = { id: 'a1' };

const scopes: EffectScope[] = [];

/** The composable as a component holds it: alive until its scope stops, as when the agenda leaves the screen. */
function live<T extends object>(make: () => T): T & { scope: EffectScope } {
  const scope = effectScope();
  scopes.push(scope);
  return { ...scope.run(make)!, scope };
}

/** A finger's move as the window gets it, from wherever it lands on the page. */
function windowTouchMove(cancelable = true): Event {
  const event = new Event('touchmove', { bubbles: true, cancelable });
  window.dispatchEvent(event);
  return event;
}

function setup(movable = true, resize = vi.fn()) {
  const drop = vi.fn();
  const open = vi.fn();
  const gesture = live(() => useHoldDrag<Item>({ movable: () => movable, drop, open, resize }));
  const capture = vi.fn();
  const at = (x: number, y: number, pointerType = 'mouse') =>
    ({ clientX: x, clientY: y, pointerId: 7, pointerType, target: { setPointerCapture: capture } }) as unknown as PointerEvent;
  return { ...gesture, drop, open, resize, capture, at };
}

/** After a release the drag is gone and the first click is swallowed: only the next one opens. */
function expectReleasedThenClickOpens(s: ReturnType<typeof setup>): void {
  expect(s.drag.value).toBeNull();
  s.onClick(ITEM);
  expect(s.open).not.toHaveBeenCalled();
  s.onClick(ITEM);
  expect(s.open).toHaveBeenCalledExactlyOnceWith(ITEM);
}

describe('useHoldDrag', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    scopes.splice(0).forEach((scope) => scope.stop());
    vi.useRealTimers();
  });

  it('the mouse drags once it moves 5 px, the drop gets how far it went, and the click after it is not a tap', () => {
    const s = setup();
    s.onPointerDown(s.at(100, 100), ITEM);
    expect(s.capture).toHaveBeenCalledWith(7);
    s.onPointerMove(s.at(103, 100));
    expect(s.drag.value).toBeNull();
    s.onPointerMove(s.at(220, 156));
    expect(s.drag.value).toEqual({ item: ITEM, mode: 'move', dx: 120, dy: 56 });
    const up = s.at(230, 160);
    s.onPointerUp(up);
    expect(s.drop).toHaveBeenCalledExactlyOnceWith({ item: ITEM, mode: 'move', dx: 120, dy: 56 }, up);
    expectReleasedThenClickOpens(s);
  });

  it('a finger that moves before holding 400 ms is scrolling: nothing drags', () => {
    const s = setup();
    s.onPointerDown(s.at(100, 100, 'touch'), ITEM);
    vi.advanceTimersByTime(399);
    s.onPointerMove(s.at(220, 100, 'touch'));
    vi.advanceTimersByTime(1);
    s.onPointerMove(s.at(240, 100, 'touch'));
    s.onPointerUp(s.at(240, 100, 'touch'));
    expect(s.drop).not.toHaveBeenCalled();
    s.onClick(ITEM);
    expect(s.open).toHaveBeenCalledExactlyOnceWith(ITEM);
  });

  it('a finger that holds 400 ms, trembling less than 10 px, then drags the appointment', () => {
    const s = setup();
    s.onPointerDown(s.at(100, 100, 'touch'), ITEM);
    s.onPointerMove(s.at(108, 100, 'touch'));
    vi.advanceTimersByTime(400);
    s.onPointerMove(s.at(220, 100, 'touch'));
    expect(s.drag.value).toEqual({ item: ITEM, mode: 'move', dx: 120, dy: 0 });
    s.onPointerUp(s.at(220, 100, 'touch'));
    expect(s.drop).toHaveBeenCalledOnce();
  });

  it('a new press starts afresh: the drag before it stops showing', () => {
    const s = setup();
    s.onPointerDown(s.at(100, 100), ITEM);
    s.onPointerMove(s.at(220, 100));
    const other: Item = { id: 'a2' };
    s.onPointerDown(s.at(300, 100), other);
    expect(s.drag.value).toBeNull();
    s.onPointerMove(s.at(303, 100));
    expect(s.drag.value).toBeNull();
  });

  it('what may not move starts nothing, and tapping it opens it', () => {
    const s = setup(false);
    s.onPointerDown(s.at(100, 100), ITEM);
    s.onPointerMove(s.at(220, 100));
    s.onPointerUp(s.at(220, 100));
    expect(s.capture).not.toHaveBeenCalled();
    expect(s.drop).not.toHaveBeenCalled();
    s.onClick(ITEM);
    expect(s.open).toHaveBeenCalledExactlyOnceWith(ITEM);
  });

  it('once a finger holds the appointment, its moves stop scrolling the agenda; before the hold they still scroll', () => {
    const s = setup();
    s.onPointerDown(s.at(100, 100, 'touch'), ITEM);
    vi.advanceTimersByTime(399);
    expect(windowTouchMove().defaultPrevented).toBe(false);
    vi.advanceTimersByTime(1);
    expect(windowTouchMove().defaultPrevented).toBe(true);
    s.onPointerMove(s.at(220, 100, 'touch'));
    expect(windowTouchMove().defaultPrevented).toBe(true);
    s.onPointerUp(s.at(220, 100, 'touch'));
    expect(windowTouchMove().defaultPrevented).toBe(false);
  });

  it('the window listens to the moves, not passively, so the browser asks before scrolling; only while the agenda is on screen', () => {
    const listen = vi.spyOn(window, 'addEventListener');
    const s = setup();
    expect(listen).toHaveBeenCalledWith('touchmove', expect.any(Function), { passive: false });
    listen.mockRestore();
    s.onPointerDown(s.at(100, 100, 'touch'), ITEM);
    vi.advanceTimersByTime(400);
    s.scope.stop();
    expect(windowTouchMove().defaultPrevented).toBe(false);
  });

  it('a move the browser no longer lets be cancelled is left alone', () => {
    const s = setup();
    s.onPointerDown(s.at(100, 100, 'touch'), ITEM);
    vi.advanceTimersByTime(400);
    const event = new Event('touchmove', { cancelable: false });
    const prevent = vi.spyOn(event, 'preventDefault');
    window.dispatchEvent(event);
    expect(prevent).not.toHaveBeenCalled();
  });

  it('after a finger drag the browser sends no click: the next tap on an appointment still opens it', () => {
    const s = setup();
    s.onPointerDown(s.at(100, 100, 'touch'), ITEM);
    vi.advanceTimersByTime(400);
    s.onPointerMove(s.at(220, 100, 'touch'));
    s.onPointerUp(s.at(220, 100, 'touch'));
    expect(s.drop).toHaveBeenCalledOnce();
    s.onPointerDown(s.at(220, 100, 'touch'), ITEM);
    s.onPointerUp(s.at(220, 100, 'touch'));
    s.onClick(ITEM);
    expect(s.open).toHaveBeenCalledExactlyOnceWith(ITEM);
  });

  it('after a drag, a tap on an appointment that may not move opens it', () => {
    const fixed: Item = { id: 'a2' };
    const drop = vi.fn();
    const open = vi.fn();
    const s = live(() => useHoldDrag<Item>({ movable: (item) => item !== fixed, drop, open }));
    const at = (x: number) => ({ clientX: x, clientY: 100, pointerId: 7, pointerType: 'touch', target: {} }) as unknown as PointerEvent;
    s.onPointerDown(at(100), ITEM);
    vi.advanceTimersByTime(400);
    s.onPointerMove(at(220));
    s.onPointerUp(at(220));
    s.onPointerDown(at(300), fixed);
    s.onPointerUp(at(300));
    s.onClick(fixed);
    expect(open).toHaveBeenCalledExactlyOnceWith(fixed);
  });

  it('a cancelled pointer drops the drag: nothing lands and the next tap opens', () => {
    const s = setup();
    s.onPointerDown(s.at(100, 100), ITEM);
    s.onPointerMove(s.at(220, 100));
    s.cancelDrag();
    expect(s.drag.value).toBeNull();
    s.onPointerUp(s.at(220, 100));
    expect(s.drop).not.toHaveBeenCalled();
    s.onClick(ITEM);
    expect(s.open).toHaveBeenCalledExactlyOnceWith(ITEM);
  });

  it('a press on the grip drags to resize: the drop is a resize, not a move, and the click after it is not a tap', () => {
    const s = setup();
    s.onResizeDown(s.at(100, 190), ITEM);
    expect(s.capture).toHaveBeenCalledWith(7);
    s.onPointerMove(s.at(100, 250));
    expect(s.drag.value).toEqual({ item: ITEM, mode: 'resize', dx: 0, dy: 60 });
    const up = s.at(100, 250);
    s.onPointerUp(up);
    expect(s.resize).toHaveBeenCalledExactlyOnceWith({ item: ITEM, mode: 'resize', dx: 0, dy: 60 }, up);
    expect(s.drop).not.toHaveBeenCalled();
    expectReleasedThenClickOpens(s);
  });

  it('a finger must hold the grip 400 ms before it resizes; moving before that is scrolling', () => {
    const s = setup();
    s.onResizeDown(s.at(100, 190, 'touch'), ITEM);
    vi.advanceTimersByTime(399);
    s.onPointerMove(s.at(100, 250, 'touch'));
    s.onPointerUp(s.at(100, 250, 'touch'));
    expect(s.resize).not.toHaveBeenCalled();
    s.onResizeDown(s.at(100, 190, 'touch'), ITEM);
    vi.advanceTimersByTime(400);
    s.onPointerMove(s.at(100, 250, 'touch'));
    expect(s.drag.value).toEqual({ item: ITEM, mode: 'resize', dx: 0, dy: 60 });
    s.onPointerUp(s.at(100, 250, 'touch'));
    expect(s.resize).toHaveBeenCalledOnce();
  });

  it('what may not move does not resize either, and tapping its grip opens it', () => {
    const s = setup(false);
    s.onResizeDown(s.at(100, 190), ITEM);
    s.onPointerMove(s.at(100, 250));
    s.onPointerUp(s.at(100, 250));
    expect(s.capture).not.toHaveBeenCalled();
    expect(s.resize).not.toHaveBeenCalled();
    s.onClick(ITEM);
    expect(s.open).toHaveBeenCalledExactlyOnceWith(ITEM);
  });

  it('without a resize callback the grip starts nothing and the tile still moves', () => {
    const drop = vi.fn();
    const open = vi.fn();
    const s = live(() => useHoldDrag<Item>({ movable: () => true, drop, open }));
    const at = (x: number, y: number) =>
      ({ clientX: x, clientY: y, pointerId: 7, pointerType: 'mouse', target: {} }) as unknown as PointerEvent;
    s.onResizeDown(at(100, 190), ITEM);
    s.onPointerMove(at(100, 250));
    expect(s.drag.value).toBeNull();
    s.onPointerUp(at(100, 250));
    s.onPointerDown(at(100, 100), ITEM);
    s.onPointerMove(at(100, 250));
    s.onPointerUp(at(100, 250));
    expect(drop).toHaveBeenCalledOnce();
  });

  it('a tap on the grip without a drag opens the appointment', () => {
    const s = setup();
    s.onResizeDown(s.at(100, 190), ITEM);
    s.onPointerUp(s.at(100, 190));
    expect(s.resize).not.toHaveBeenCalled();
    s.onClick(ITEM);
    expect(s.open).toHaveBeenCalledExactlyOnceWith(ITEM);
  });

  it('a cancelled resize drops nothing and the next tap opens', () => {
    const s = setup();
    s.onResizeDown(s.at(100, 190), ITEM);
    s.onPointerMove(s.at(100, 250));
    s.cancelDrag();
    expect(s.drag.value).toBeNull();
    s.onPointerUp(s.at(100, 250));
    expect(s.resize).not.toHaveBeenCalled();
    s.onClick(ITEM);
    expect(s.open).toHaveBeenCalledExactlyOnceWith(ITEM);
  });
});
