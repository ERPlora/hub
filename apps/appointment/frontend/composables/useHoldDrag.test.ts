// Dragging an appointment on the agenda: the mouse drags at once, a finger holds it 400 ms first so a scroll moves
// nothing, and the click that follows a drag is not a tap.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useHoldDrag } from './useHoldDrag';

interface Item {
  id: string;
}

const ITEM: Item = { id: 'a1' };

function setup(movable = true) {
  const drop = vi.fn();
  const open = vi.fn();
  const gesture = useHoldDrag<Item>({ movable: () => movable, drop, open });
  const capture = vi.fn();
  const at = (x: number, y: number, pointerType = 'mouse') =>
    ({ clientX: x, clientY: y, pointerId: 7, pointerType, target: { setPointerCapture: capture } }) as unknown as PointerEvent;
  return { ...gesture, drop, open, capture, at };
}

describe('useHoldDrag', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('the mouse drags once it moves 5 px, the drop gets how far it went, and the click after it is not a tap', () => {
    const s = setup();
    s.onPointerDown(s.at(100, 100), ITEM);
    expect(s.capture).toHaveBeenCalledWith(7);
    s.onPointerMove(s.at(103, 100));
    expect(s.drag.value).toBeNull();
    s.onPointerMove(s.at(220, 156));
    expect(s.drag.value).toEqual({ item: ITEM, dx: 120, dy: 56 });
    const up = s.at(230, 160);
    s.onPointerUp(up);
    expect(s.drop).toHaveBeenCalledExactlyOnceWith({ item: ITEM, dx: 120, dy: 56 }, up);
    expect(s.drag.value).toBeNull();
    s.onClick(ITEM);
    expect(s.open).not.toHaveBeenCalled();
    s.onClick(ITEM);
    expect(s.open).toHaveBeenCalledExactlyOnceWith(ITEM);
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
    expect(s.drag.value).toEqual({ item: ITEM, dx: 120, dy: 0 });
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
});
