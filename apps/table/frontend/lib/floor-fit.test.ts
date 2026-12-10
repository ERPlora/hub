import { describe, expect, it } from 'vitest';

import { tableRow } from '../__tests__/tables';
import { BOX, CELL } from './floor';
import { fitPlan, paintBox, paintedRatio } from './floor-fit';

const CONTENT = { w: 450, h: 186 };
/** 26 tables placed by the server, five a row in six rows (`tablesFrame`). */
const CROWDED = { w: 4 * CELL + BOX + 10, h: 5 * CELL + BOX + 10 };
/** The plan's stage, without its padding, on a landscape tablet whose window is 1280x761. */
const LANDSCAPE = { w: 976, h: 398 };
/** A table with its seats, top to bottom, against its side: each row of seats reaches out 15 percent. */
const SEAT_REACH = 1.3;

describe('fitPlan', () => {
  it('uses one at a zero-sized stage so an unhydrated screen remains measurable', () => {
    expect(fitPlan(CONTENT, { w: 0, h: 0 })).toEqual({ spread: 1, box: 1, plane: CONTENT, compact: false });
  });

  it('spreads positions to fit the stage and caps table growth at 1.3', () => {
    const fit = fitPlan(CONTENT, { w: 1100, h: 600 });
    expect(fit.spread).toBe(2.2);
    expect(fit.box).toBe(1.3);
    expect(fit.plane).toEqual({ w: 990, h: 409.2 });
  });

  it('frames a zone of six rows on a landscape tablet with compact tables, no smaller than a finger', () => {
    const fit = fitPlan(CROWDED, LANDSCAPE);
    expect(fit.compact).toBe(true);
    expect(fit.plane.w).toBeLessThanOrEqual(LANDSCAPE.w);
    expect(fit.plane.h).toBeLessThanOrEqual(LANDSCAPE.h);
    expect(BOX * fit.box).toBeGreaterThanOrEqual(48);
  });

  it('keeps the labels while the zone fits with them, and leaves them out only when it does not', () => {
    expect(fitPlan(CROWDED, { w: 976, h: 900 }).compact).toBe(false);
    expect(fitPlan(CONTENT, { w: 1100, h: 600 }).compact).toBe(false);
    expect(fitPlan(CONTENT, { w: 765, h: 600 }).compact).toBe(false);
    expect(fitPlan(CONTENT, { w: 760, h: 600 }).compact).toBe(true);
  });

  it('keeps a compact table and its seats inside its cell, so no row reaches the next one', () => {
    for (const h of [398, 440, 500, 600, 700, 880]) {
      const fit = fitPlan(CROWDED, { w: 976, h });
      expect(fit.compact).toBe(true);
      expect(BOX * fit.box * SEAT_REACH).toBeLessThanOrEqual(CELL * fit.spread);
    }
  });

  it('never paints a compact table larger than one with its label', () => {
    const tight = fitPlan(CROWDED, { w: 976, h: 880 });
    expect(tight.box).toBeLessThanOrEqual(fitPlan(CROWDED, { w: 976, h: 900 }).box);
  });

  it('keeps the labels at their legible size when told to, and lets the stage scroll', () => {
    const fit = fitPlan(CROWDED, LANDSCAPE, false);
    expect(fit).toMatchObject({ spread: 1.7, box: 1.2, compact: false });
    expect(fit.plane.h).toBeGreaterThan(LANDSCAPE.h);
  });

  it('lets a stage too small even for compact tables scroll, never shrinking a table under a finger', () => {
    const fit = fitPlan(CONTENT, { w: 300, h: 150 });
    expect(fit.compact).toBe(true);
    expect(BOX * fit.box).toBeCloseTo(48);
    expect(fit.plane.w).toBeGreaterThan(300);
  });

  it('shrinks the tables with a tight spread, so a row keeps room for its labels before the seats of the next', () => {
    expect(fitPlan(CONTENT, { w: 1100, h: 600 }).box).toBe(1.3);
    expect(fitPlan(CONTENT, { w: 810, h: 600 }).box).toBe(1.3);
    expect(fitPlan(CONTENT, { w: 770, h: 600 }).box).toBeCloseTo(1.211);
  });

  it('fits the default ten-table zone of a portrait tablet without scrolling', () => {
    const fit = fitPlan(CONTENT, { w: 770, h: 700 });
    expect(fit.plane.w).toBeLessThanOrEqual(770);
  });

  it('keeps an empty plan at one', () => {
    expect(fitPlan({ w: 0, h: 0 }, { w: 800, h: 600 })).toEqual({ spread: 1, box: 1, plane: { w: 0, h: 0 }, compact: false });
  });
});

describe('paintBox', () => {
  const fit = { spread: 2, box: 1.3, plane: { w: 900, h: 500 }, compact: false };
  const corner = { x: 0, y: 0 };

  it('scales positions by spread and centres the smaller table box', () => {
    expect(paintBox(tableRow({ position_x: 100, position_y: 50, width: 72, height: 72 }), fit, corner)).toEqual({
      x: 225.2,
      y: 125.2,
      width: 93.6,
      height: 93.6,
      slot: 144,
      unit: 93.6,
    });
  });

  it('lays the table out from the corner of the frame it is painted in, not from the corner of the plan', () => {
    const painted = paintBox(tableRow({ position_x: 448, position_y: 254 }), fit, { x: 448, y: 254 });
    expect([painted.x, painted.y]).toEqual([25.2, 25.2]);
    expect(paintBox(tableRow({ position_x: 500, position_y: 300 }), fit, { x: 448, y: 254 })).toMatchObject({ x: 129.2, y: 117.2 });
  });

  it('paints a nearly square rectangle at 68 percent height, centred in its box', () => {
    const painted = paintBox(tableRow({ shape: 'rectangle', position_x: 0, position_y: 0, width: 72, height: 72 }), fit, corner);
    expect(painted.width).toBe(93.6);
    expect(painted.height).toBeCloseTo(63.648);
    expect(painted.x).toBe(25.2);
    expect(painted.y).toBeCloseTo(40.176);
  });

  it('leaves a genuinely wide rectangle at its full height', () => {
    const painted = paintBox(tableRow({ shape: 'rectangle', width: 144, height: 72 }), fit, corner);
    expect(painted.height).toBe(93.6);
  });

  it('never paints a table smaller than a finger, its seats and its label around what is painted', () => {
    const crowded = { spread: 1, box: 2 / 3, plane: { w: 900, h: 500 }, compact: true };
    expect(paintBox(tableRow({ position_x: 100, position_y: 100, width: 24, height: 24 }), crowded, corner)).toMatchObject({ x: 88, y: 88, width: 48, height: 48 });
    expect(paintBox(tableRow({ position_x: 100, position_y: 100, shape: 'rectangle', width: 90 }), crowded, corner)).toMatchObject({ y: 112, width: 60, height: 48 });
  });

  it('says the side of the plan’s usual table, the same for a table of any size', () => {
    for (const size of [{ width: 160 }, { height: 160 }, { width: 40, height: 200 }, { width: 144, height: 144 }]) {
      expect(paintBox(tableRow(size), fit, corner).unit).toBe(93.6);
      expect(paintBox(tableRow(size), { ...fit, box: 2 / 3 }, corner).unit).toBe(48);
    }
  });

  it('owns the width of its place on the plan, which its label never leaves', () => {
    expect(paintBox(tableRow({ width: 144 }), fit, corner).slot).toBe(288);
    expect(paintBox(tableRow({ width: 72 }), { ...fit, spread: 1.7 }, corner).slot).toBe(122.4);
  });

  it('keeps the default ten-table grid clear of tables, seats and labels', () => {
    const fit = fitPlan(CONTENT, { w: 700, h: 500 }, false);
    const boxes = Array.from({ length: 10 }, (_, index) =>
      paintBox(tableRow({ position_x: 16 + (index % 5) * 88, position_y: 16 + Math.floor(index / 5) * 88 }), fit, corner),
    );
    const envelopes = boxes.map((box) => ({
      left: box.x - 14,
      right: box.x + box.width + 14,
      top: box.y - 14,
      bottom: box.y + box.height + 48,
    }));
    for (const [index, a] of envelopes.entries()) {
      for (const b of envelopes.slice(index + 1)) {
        const overlaps = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        expect(overlaps).toBe(false);
      }
    }
    const labels = boxes.slice(0, 5).map((box) => [box.x + box.width / 2 - box.slot / 2, box.x + box.width / 2 + box.slot / 2]);
    for (const [index, [, right]] of labels.slice(0, -1).entries()) expect(right).toBeLessThanOrEqual(labels[index + 1][0]);
  });
});

describe('paintedRatio', () => {
  it('is the width over the height of the table as painted, for its seats to go round it', () => {
    expect(paintedRatio(tableRow())).toBe(1);
    expect(paintedRatio(tableRow({ shape: 'rectangle' }))).toBeCloseTo(1 / 0.68);
    expect(paintedRatio(tableRow({ shape: 'rectangle', width: 144, height: 72 }))).toBe(2);
  });
});
