// A Vitest run of the hub with TEST_CLOCK set (an ISO date and time) runs every test file on that instant, and its
// clock runs on from there. The CI sets it to another month and year than any day it runs on: a test about «this
// month» or «this year» has to set its own clock (`vi.setSystemTime`), or it would pass on the day it was written and
// fail on the first day of the next month. A clock a test sets itself, with fake timers or `vi.setSystemTime`, wins;
// once the test gives the real one back (`vi.useRealTimers()`), the next test is on the moved clock again.

/** The `Date` of a clock that reads `start` at `startedAt` and runs on from there. A date it is given stays as given,
 *  and what it makes is a real `Date`. */
export function movedDate(start: number, RealDate: DateConstructor = Date, startedAt: number = RealDate.now()): DateConstructor {
  const offset = start - startedAt;
  const now = () => RealDate.now() + offset;
  function MovedDate(...args: unknown[]): Date | string {
    if (!new.target) return new RealDate(now()).toString();
    return args.length ? (Reflect.construct(RealDate, args) as Date) : new RealDate(now());
  }
  return Object.assign(MovedDate, { now, parse: RealDate.parse, UTC: RealDate.UTC, prototype: RealDate.prototype }) as unknown as DateConstructor;
}

/** The instant TEST_CLOCK names, or null without one. */
export function testClock(env: Record<string, string | undefined> = process.env): number | null {
  const value = env.TEST_CLOCK;
  if (!value) return null;
  const start = Date.parse(value);
  if (Number.isNaN(start)) throw new Error(`TEST_CLOCK must be an ISO date and time, not «${value}».`);
  return start;
}

/** The scopes kept on the real clock (`keepRealClock`). */
const onRealClock = new WeakSet<object>();

/** Keeps the tests of a file on the real clock: those that compare it with a clock outside the process, as the time a
 *  file was written on disk or another process's, which no TEST_CLOCK moves. */
export function keepRealClock(scope: { Date: DateConstructor } = globalThis): void {
  onRealClock.add(scope);
  scope.Date = scope.Date.prototype.constructor as DateConstructor;
}

/** Puts a clock moved to `start` in `scope` now, and returns what puts it back whenever the real one is there again.
 *  Without a `start` the real clock stays. */
export function moveClock(start: number | null, scope: { Date: DateConstructor } = globalThis): () => void {
  if (start === null) return () => {};
  // A moved clock keeps the real prototype, so this is the real Date whatever clock is in place.
  const RealDate = scope.Date.prototype.constructor as DateConstructor;
  const moved = movedDate(start, RealDate);
  const putBack = () => {
    if (scope.Date === RealDate && !onRealClock.has(scope)) scope.Date = moved;
  };
  putBack();
  return putBack;
}
