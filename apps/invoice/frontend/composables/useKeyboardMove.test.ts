import { describe, expect, it } from 'vitest';

import { useKeyboardMove } from './useKeyboardMove';

function setup(start = ['a', 'b', 'c', 'd']) {
  let list = [...start];
  const say = (key: string, params: Record<string, unknown>) => `${key} ${JSON.stringify(params)}`;
  const move = useKeyboardMove<string>({
    position: (item) => list.indexOf(item),
    size: () => list.length,
    moveTo: (item, index) => {
      list = list.filter((kept) => kept !== item);
      list.splice(index, 0, item);
    },
    name: (item) => item.toUpperCase(),
    say,
  });
  const press = (item: string, key: string) => {
    const event = new KeyboardEvent('keydown', { key, cancelable: true });
    move.onKeydown(item, event);
    return event;
  };
  return { move, press, list: () => list };
}

describe('useKeyboardMove', () => {
  it('lifts with Space, moves with the arrows and drops with Space, saying each step', () => {
    const s = setup();
    expect(s.press('b', ' ').defaultPrevented).toBe(true);
    expect(s.move.lifted.value).toBe('b');
    expect(s.move.announcement.value).toBe('invoice.sheet.move.lifted {"name":"B"}');
    s.press('b', 'ArrowDown');
    s.press('b', 'ArrowDown');
    expect(s.list()).toEqual(['a', 'c', 'd', 'b']);
    expect(s.move.announcement.value).toBe('invoice.sheet.move.moved {"position":4,"count":4}');
    s.press('b', 'ArrowDown');
    expect(s.list()).toEqual(['a', 'c', 'd', 'b']);
    s.press('b', 'ArrowUp');
    s.press('b', ' ');
    expect(s.move.lifted.value).toBeNull();
    expect(s.list()).toEqual(['a', 'c', 'b', 'd']);
    expect(s.move.announcement.value).toBe('invoice.sheet.move.dropped {"name":"B","position":3,"count":4}');
  });

  it('puts it back where it was with Escape', () => {
    const s = setup();
    s.press('c', 'Enter');
    s.press('c', 'ArrowUp');
    s.press('c', 'ArrowUp');
    expect(s.list()).toEqual(['c', 'a', 'b', 'd']);
    s.press('c', 'Escape');
    expect(s.list()).toEqual(['a', 'b', 'c', 'd']);
    expect(s.move.lifted.value).toBeNull();
    expect(s.move.announcement.value).toBe('invoice.sheet.move.cancelled {"name":"C","position":3}');
  });

  it('leaves the arrows and Escape alone while nothing is lifted', () => {
    const s = setup();
    expect(s.press('a', 'ArrowDown').defaultPrevented).toBe(false);
    expect(s.press('a', 'Escape').defaultPrevented).toBe(false);
    expect(s.list()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('drops where it stands when the handle loses the focus', () => {
    const s = setup();
    s.press('a', ' ');
    s.press('a', 'ArrowDown');
    s.move.drop();
    expect(s.move.lifted.value).toBeNull();
    expect(s.list()).toEqual(['b', 'a', 'c', 'd']);
  });

  it('lifting another one drops the first where it stands', () => {
    const s = setup();
    s.press('a', ' ');
    s.press('a', 'ArrowDown');
    s.press('d', ' ');
    expect(s.move.lifted.value).toBe('d');
    s.press('d', 'Escape');
    expect(s.list()).toEqual(['b', 'a', 'c', 'd']);
  });
});
