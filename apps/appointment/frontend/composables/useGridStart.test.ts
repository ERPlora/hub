// Where «By professional · Day» opens, as the agendas of Google Calendar or Fresha: today, half an hour before the
// business's time now; another day, at the hour the business opens (Schedules); with neither, at the start of the
// calendar. It scrolls there when the day, the business's zone or its hours change, never as the clock ticks; a new
// size of the agenda (APPOINTMENT-F29) keeps the minute that was at the top.
import { describe, expect, it } from 'vitest';
import { nextTick, ref, shallowRef } from 'vue';

import { mountComposable } from '../__tests__/mount-appointment';
import { type GridStart, startMinute, useGridStart } from './useGridStart';

const ZONE = 'Europe/Madrid';
const TODAY = '2026-10-19';
/** 16:10 in Madrid on TODAY. */
const NOW = new Date('2026-10-19T16:10:00+02:00');
const OPEN_9_TO_20: Array<[number, number]> = [
  [0, 540],
  [1200, 1440],
];
const at = (over: Partial<GridStart> = {}): GridStart => ({ day: TODAY, zone: ZONE, now: NOW, closed: OPEN_9_TO_20, windowStart: 480, ...over });

describe('startMinute', () => {
  it('today, half an hour before the business’s time now', () => {
    expect(startMinute(at())).toBe(16 * 60 + 10 - 30);
    expect(startMinute(at({ zone: 'America/New_York' })), 'the business’s clock, not the device’s').toBe(10 * 60 + 10 - 30);
  });

  it('today before the calendar starts, at its start', () => {
    expect(startMinute(at({ now: new Date('2026-10-19T07:50:00+02:00') }))).toBe(480);
  });

  it('another day, at the hour the business opens; with no hours or closed all day, at the start of the calendar', () => {
    expect(startMinute(at({ day: '2026-10-20' }))).toBe(540);
    expect(startMinute(at({ day: '2026-10-20', closed: [] }))).toBe(480);
    expect(startMinute(at({ day: '2026-10-20', closed: [[0, 1440]] }))).toBe(480);
  });
});

describe('useGridStart', () => {
  it('scrolls the grid there once it is on screen and when the day changes, not as the clock ticks', async () => {
    const scroller = ref<{ scrollTop: number } | null>(null);
    const state = shallowRef(at());
    await mountComposable(() => useGridStart(scroller as never, () => state.value, () => 4));
    scroller.value = { scrollTop: 0 };
    await nextTick();
    expect(scroller.value.scrollTop).toBe((16 * 60 + 10 - 30 - 480) * 4);

    scroller.value.scrollTop = 12;
    state.value = at({ now: new Date('2026-10-19T16:11:00+02:00') });
    await nextTick();
    expect(scroller.value.scrollTop, 'the person’s own scroll stays').toBe(12);

    state.value = at({ day: '2026-10-20' });
    await nextTick();
    expect(scroller.value.scrollTop).toBe((540 - 480) * 4);
  });

  it('a new size keeps the minute that was at the top, wherever the person scrolled', async () => {
    const scroller = ref<{ scrollTop: number } | null>(null);
    const size = ref(2);
    await mountComposable(() => useGridStart(scroller as never, () => at({ day: '2026-10-20' }), () => size.value));
    scroller.value = { scrollTop: 0 };
    await nextTick();
    expect(scroller.value.scrollTop).toBe((540 - 480) * 2);

    scroller.value.scrollTop = 300;
    size.value = 3;
    await nextTick();
    await nextTick();
    expect(scroller.value.scrollTop).toBe(450);
  });

  // The day's appointments arrive after the grid is on screen, and one before the calendar's hours starts it earlier.
  it('when the grid starts earlier, it opens as if it always had; once the person scrolls, their minute stays', async () => {
    const scroller = ref<{ scrollTop: number } | null>(null);
    const state = shallowRef(at({ day: '2026-10-20', closed: [] }));
    await mountComposable(() => useGridStart(scroller as never, () => state.value, () => 2));
    scroller.value = { scrollTop: 0 };
    await nextTick();
    state.value = at({ day: '2026-10-20', closed: [], windowStart: 420 });
    await nextTick();
    await nextTick();
    expect(scroller.value.scrollTop, 'the first appointment is in view').toBe(0);

    scroller.value.scrollTop = 200; // 08:40
    state.value = at({ day: '2026-10-20', closed: [], windowStart: 360 });
    await nextTick();
    await nextTick();
    expect(scroller.value.scrollTop).toBe(320);
  });

  it('another day that also starts at another hour opens where that day does', async () => {
    const scroller = ref<{ scrollTop: number } | null>(null);
    const state = shallowRef(at({ day: '2026-10-20' }));
    await mountComposable(() => useGridStart(scroller as never, () => state.value, () => 2));
    scroller.value = { scrollTop: 0 };
    await nextTick();
    scroller.value.scrollTop = 300;
    state.value = at({ day: '2026-10-21', windowStart: 420 });
    await nextTick();
    await nextTick();
    expect(scroller.value.scrollTop).toBe((540 - 420) * 2);
  });
});
