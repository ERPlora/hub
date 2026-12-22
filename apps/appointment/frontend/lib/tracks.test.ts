import { describe, expect, it } from 'vitest';

import { sideBySide } from './tracks';

describe('sideBySide', () => {
  it('gives what overlaps a track each, side by side, and lets what follows take a freed track', () => {
    const across = sideBySide([
      { id: 'a', from: 600, to: 660 },
      { id: 'b', from: 630, to: 660 },
      { id: 'c', from: 660, to: 690 },
    ]);
    expect(Object.fromEntries(across)).toEqual({
      a: { left: 0, width: 50 },
      b: { left: 50, width: 50 },
      c: { left: 0, width: 50 },
    });
  });

  it('places by start, then by id, whatever the order it is given in', () => {
    const across = sideBySide([
      { id: 'late', from: 700, to: 760 },
      { id: 'y', from: 600, to: 760 },
      { id: 'x', from: 600, to: 760 },
    ]);
    expect(across.get('x')?.left).toBe(0);
    expect(across.get('y')?.left).toBeCloseTo(100 / 3);
    expect(across.get('late')?.left).toBeCloseTo(200 / 3);
  });

  it('leaves what overlaps nothing the whole width, and nothing when there is nothing', () => {
    expect(sideBySide([{ id: 'a', from: 0, to: 1440 }]).get('a')).toEqual({ left: 0, width: 100 });
    expect(sideBySide([]).size).toBe(0);
  });
});
