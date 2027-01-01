// @vitest-environment node
// The clock a Vitest run of the hub can be moved to (TEST_CLOCK, vitest.clock.ts): the CI runs the suite on another
// month and year than the day it runs, so a test that writes today's month or year by hand instead of setting its own
// clock fails on the branch that adds it, not on the first day of the next month.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { keepRealClock, moveClock, movedDate, testClock } from './vitest.clock';

const RealDate = Date.prototype.constructor as DateConstructor;
const START = RealDate.parse('2028-02-15T10:00:00+01:00');

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('movedDate', () => {
  it('reads the moved instant when it is made and runs on from there at the real pace', () => {
    const startedAt = RealDate.now();
    const moved = movedDate(START, RealDate, startedAt);
    vi.spyOn(RealDate, 'now').mockReturnValue(startedAt + 1_500);
    expect(moved.now()).toBe(START + 1_500);
    expect(new moved().getTime()).toBe(START + 1_500);
    expect(moved()).toBe(new RealDate(START + 1_500).toString());
  });

  it('keeps a date it is given as it is given, and is the real Date to whoever checks', () => {
    const moved = movedDate(START);
    expect(new moved('2026-12-03T00:00:00Z').toISOString()).toBe('2026-12-03T00:00:00.000Z');
    expect(new moved(2026, 11, 3).getMonth()).toBe(11);
    expect(new moved()).toBeInstanceOf(RealDate);
    expect(new RealDate()).toBeInstanceOf(moved);
    expect(moved.parse('2026-12-03T00:00:00Z')).toBe(RealDate.parse('2026-12-03T00:00:00Z'));
    expect(moved.UTC(2026, 11, 3)).toBe(RealDate.UTC(2026, 11, 3));
  });
});

describe('testClock', () => {
  it('is the instant TEST_CLOCK names, and nothing without one', () => {
    expect(testClock({ TEST_CLOCK: '2028-02-15T10:00:00+01:00' })).toBe(START);
    expect(testClock({})).toBeNull();
    expect(testClock({ TEST_CLOCK: '' })).toBeNull();
  });

  it('refuses a TEST_CLOCK that names no instant, rather than run on the real clock', () => {
    expect(() => testClock({ TEST_CLOCK: 'next February' })).toThrow('TEST_CLOCK must be an ISO date and time, not «next February».');
  });
});

describe('moveClock', () => {
  it('puts the moved clock in place of the real one, and back again once a test has given the real one back', () => {
    const scope = { Date: RealDate };
    const putBack = moveClock(START, scope);
    expect(new scope.Date().getFullYear()).toBe(2028);
    scope.Date = RealDate;
    putBack();
    expect(new scope.Date().getFullYear()).toBe(2028);
  });

  it('steps aside for the clock a test sets itself', () => {
    const scope = { Date: RealDate };
    const putBack = moveClock(START, scope);
    const own = movedDate(RealDate.parse('2026-12-15T10:00:00Z'));
    scope.Date = own;
    putBack();
    expect(scope.Date).toBe(own);
  });

  it('keeps the real clock for a file whose tests compare it with a clock outside the process, as a file\'s time on disk', () => {
    const scope = { Date: RealDate };
    const putBack = moveClock(START, scope);
    keepRealClock(scope);
    expect(scope.Date).toBe(RealDate);
    putBack();
    expect(scope.Date).toBe(RealDate);
  });

  it('leaves the real clock alone without TEST_CLOCK', () => {
    const scope = { Date: RealDate };
    moveClock(null, scope)();
    expect(scope.Date).toBe(RealDate);
  });

  it('is where the fake timers of a test start, and where they leave the clock when they end', () => {
    const before = globalThis.Date;
    try {
      moveClock(START);
      vi.useFakeTimers({ toFake: ['Date'] });
      expect(new Date().getFullYear()).toBe(2028);
      vi.useRealTimers();
      expect(new Date().getFullYear()).toBe(2028);
    } finally {
      globalThis.Date = before;
    }
  });

  it('gives way to vi.setSystemTime, and comes back for the next test once vi.useRealTimers() undoes it', () => {
    const before = globalThis.Date;
    try {
      const putBack = moveClock(START);
      vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
      putBack();
      expect(new Date().getUTCFullYear()).toBe(2026);
      vi.useRealTimers();
      putBack();
      expect(new Date().getFullYear()).toBe(2028);
    } finally {
      globalThis.Date = before;
    }
  });
});

describe('the run', () => {
  /** The run's clock: on the instant TEST_CLOCK names, or the real one without it. */
  function expectTheRunsClock(): void {
    const start = testClock();
    if (start === null) {
      expect(Date).toBe(RealDate);
    } else {
      // The file started on that instant a moment ago, and its clock has run on since.
      expect(Date.now() - start).toBeGreaterThanOrEqual(0);
      expect(Date.now() - start).toBeLessThan(10 * 60_000);
    }
  }

  it('runs every test on the instant TEST_CLOCK names, or on the real clock without one', () => {
    expectTheRunsClock();
  });

  it('lets a test set its own clock and give the real one back', () => {
    vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
    expect(new Date().toISOString()).toBe('2026-12-15T10:00:00.000Z');
    vi.useRealTimers();
    expect(Date).toBe(RealDate);
  });

  it('runs the test after it on the run\'s clock again', () => {
    expectTheRunsClock();
  });
});
