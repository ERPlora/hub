// APPOINTMENT-F16 on «By professional · Day»: moving to another day, the agenda paints nothing of the day it leaves while
// the new day's appointments and blocks are on their way, and says they are loading. A lunch from 12:00 to 12:30 of the
// day left behind is neither painted on the new day nor stretched to its opening or its closing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';
import { onTheGrid } from '../__tests__/agenda-grid';
import { LUNCH } from '../__tests__/blocks';
import { OWNER, page } from '../__tests__/mount-appointment';
import { appointmentRow } from '../__tests__/rows';

const LIST = 'appointment.appointment.list';
const BLOCKS = 'appointment.blocked_time.list';

const lunch = (day: string) => ({ ...LUNCH, id: `lunch-${day}`, title: `Lunch ${day.slice(8)}`, start: `${day}T12:00:00+01:00`, end: `${day}T12:30:00+01:00` });
const cut = (day: string) => appointmentRow({ id: `cut-${day}`, start: `${day}T11:00:00+01:00`, end: `${day}T11:30:00+01:00` });

/** The agenda «By professional» on 31 December with that day's cut at 11:00 and lunch from 12:00 to 12:30. */
async function onThe31st() {
  const m = await onTheGrid(OWNER, '/appointment/agenda?date=2026-12-31');
  await m.result(LIST, { ...page([cut('2026-12-31')], 1, 100), timezone: 'Europe/Madrid' });
  await m.result(BLOCKS, page([lunch('2026-12-31')], 1, 100));
  const all = (testid: string) => m.wrapper.findAll(`[data-testid="${testid}"]`);
  /** What the grid paints: each appointment by its id, each block by its title with its top and height in px. */
  const painted = () => ({
    appointments: all('appointment-grid-appointment').map((el) => el.attributes('data-id')),
    blocks: all('appointment-grid-block').map((el) => {
      const style = el.attributes('style') ?? '';
      return [el.text(), /top: ([\d.]+)px/.exec(style)?.[1], /height: ([\d.]+)px/.exec(style)?.[1]];
    }),
  });
  const loading = () => m.find('appointment-grid-loading').exists();
  const goTo = async (day: string) => {
    m.toolbar().vm.$emit('update:day', day);
    await m.reopen();
  };
  return { ...m, all, painted, loading, goTo };
}

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => vi.unstubAllGlobals());

describe('AgendaPage: another day, while its answer comes', () => {
  it('paints nothing of the day it leaves and says the day is loading, until the new day’s answer', async () => {
    const s = await onThe31st();
    expect(s.painted()).toEqual({ appointments: ['cut-2026-12-31'], blocks: [['Lunch 31', '360', '60']] });
    expect(s.loading()).toBe(false);

    await s.goTo('2026-12-30');
    expect(s.params(LIST)).toEqual([expect.objectContaining({ date_from: '2026-12-30', date_to: '2026-12-30' })]);
    expect(s.painted(), 'the 31st’s answer is still held, but none of it is the 30th’s').toEqual({ appointments: [], blocks: [] });
    expect(s.loading()).toBe(true);

    await s.result(LIST, { ...page([cut('2026-12-30')], 1, 100), timezone: 'Europe/Madrid' }, { date_from: '2026-12-30' });
    expect(s.loading(), 'its blocks are still on their way').toBe(true);
    await s.result(BLOCKS, page([lunch('2026-12-30')], 1, 100), { date_from: '2026-12-30' });
    expect(s.painted()).toEqual({ appointments: ['cut-2026-12-30'], blocks: [['Lunch 30', '360', '60']] });
    expect(s.loading()).toBe(false);
  });

  it('going back a day, the lunch of the day left is not stretched from the opening to 12:30', async () => {
    const s = await onThe31st();
    await s.goTo('2026-12-30');
    await s.result(BLOCKS, page([lunch('2026-12-30')], 1, 100), { date_from: '2026-12-30' });
    expect(s.loading(), 'its appointments are still on their way').toBe(true);
    await s.result(LIST, { ...page([], 0, 100), timezone: 'Europe/Madrid' }, { date_from: '2026-12-30' });
    expect(s.loading()).toBe(false);
    await s.goTo('2026-12-31');
    expect(s.painted()).toEqual({ appointments: [], blocks: [] });
    expect(s.loading()).toBe(true);
  });
});
