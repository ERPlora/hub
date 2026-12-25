// Where «By professional · Day» opens, as the agendas of Google Calendar or Fresha: today, half an hour before the
// business's time now; another day, at the hour the business opens; with neither, at the start of the calendar.
// A new size of the agenda (APPOINTMENT-F29), or a grid that starts at another hour because of an appointment outside
// the calendar's, keeps in view the minute that was at the top.
import { nextTick, type Ref, watch } from 'vue';

import { wallClockIn } from '../../../../base/frontend/lib/zone';
import { minutesOf } from '../lib/clock';

export interface GridStart {
  day: string;
  zone: string;
  now: Date;
  /** The closed periods of the day (Schedules), `[from, to)` in minutes. */
  closed: Array<[number, number]>;
  /** The first minute the grid draws. */
  windowStart: number;
}

/** The first minute of the day the business is open, or null when it is closed all day. */
function opening(closed: Array<[number, number]>): number | null {
  let minute = 0;
  for (const [from, to] of [...closed].sort((a, b) => a[0] - b[0])) if (from <= minute) minute = Math.max(minute, to);
  return minute < 24 * 60 ? minute : null;
}

/** The minute of the day the grid opens at. */
export function startMinute(at: GridStart): number {
  const wall = wallClockIn(at.zone, at.now);
  const target = wall.slice(0, 10) === at.day ? minutesOf(wall) - 30 : (opening(at.closed) ?? at.windowStart);
  return Math.max(at.windowStart, target);
}

/** Scrolls `scroller` there once it is on screen and when the day, the zone or the hours change: never as the clock
 *  ticks, which would take the person away from where they scrolled. */
export function useGridStart(scroller: Ref<HTMLElement | null>, at: () => GridStart, pxPerMinute: () => number): void {
  const key = (): string => {
    const { day, zone, closed } = at();
    return `${day}|${zone}|${closed.join(';')}`;
  };
  /** Where the grid opened, and for what: a scroll still there is not the person's. */
  let opened = { key: '', top: 0 };
  function open(element: HTMLElement): void {
    element.scrollTop = (startMinute(at()) - at().windowStart) * pxPerMinute();
    // Read back: the browser stops it at the end of the grid.
    opened = { key: key(), top: element.scrollTop };
  }
  watch(
    [scroller, key],
    ([element]) => {
      if (element) open(element);
    },
    { flush: 'post' },
  );
  // Read before the grid takes its new height, which may cut the scroll short, and set once it has it.
  watch([pxPerMinute, () => at().windowStart], async ([size, start], [sizeBefore, startBefore]) => {
    const element = scroller.value;
    if (!element || opened.key !== key()) return;
    const top = element.scrollTop;
    const untouched = top === opened.top;
    await nextTick();
    if (untouched && start !== startBefore) return open(element);
    element.scrollTop = (startBefore + top / sizeBefore - start) * size;
  });
}
