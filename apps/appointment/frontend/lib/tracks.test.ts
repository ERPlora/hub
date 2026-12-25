import { describe, expect, it } from 'vitest';

import { sideBySide } from './tracks';

/** Where each stretch lies, each one given as `[id, from, to]` in minutes. */
const laidOut = (...stretches: [string, number, number][]) =>
  Object.fromEntries(sideBySide(stretches.map(([id, from, to]) => ({ id, from, to }))));

const WHOLE = { left: 0, width: 100 };
const LEFT_HALF = { left: 0, width: 50 };
const RIGHT_HALF = { left: 50, width: 50 };

describe('sideBySide', () => {
  it('gives what overlaps a track each, side by side, and what starts as they end the whole width again', () => {
    expect(laidOut(['a', 600, 660], ['b', 630, 660], ['c', 660, 690])).toEqual({ a: LEFT_HALF, b: RIGHT_HALF, c: WHOLE });
  });

  it('narrows only the two that overlap: the rest of the day keeps the whole width', () => {
    expect(
      laidOut(
        ['nine', 540, 570],
        ['half-nine', 570, 600],
        ['noon', 720, 750],
        ['four', 960, 990],
        ['cancelled-five', 1020, 1050],
        ['five', 1020, 1050],
      ),
    ).toEqual({ nine: WHOLE, 'half-nine': WHOLE, noon: WHOLE, four: WHOLE, 'cancelled-five': LEFT_HALF, five: RIGHT_HALF });
  });

  it('shares the width among a chain of overlaps by the tracks the chain needs, not by how many are in it', () => {
    expect(laidOut(['a', 600, 660], ['b', 630, 720], ['c', 690, 750])).toEqual({ a: LEFT_HALF, b: RIGHT_HALF, c: LEFT_HALF });
  });

  it('lets what starts as another ends take its track while a third still goes on', () => {
    expect(laidOut(['a', 600, 660], ['b', 630, 720], ['c', 660, 750])).toEqual({ a: LEFT_HALF, b: RIGHT_HALF, c: LEFT_HALF });
  });

  it('places by start, then by id, whatever the order it is given in', () => {
    const across = laidOut(['late', 700, 760], ['y', 600, 760], ['x', 600, 760]);
    expect(across.x?.left).toBe(0);
    expect(across.y?.left).toBeCloseTo(100 / 3);
    expect(across.late?.left).toBeCloseTo(200 / 3);
  });

  it('leaves what overlaps nothing the whole width, and nothing when there is nothing', () => {
    expect(laidOut(['a', 0, 1440])).toEqual({ a: WHOLE });
    expect(sideBySide([]).size).toBe(0);
  });
});
