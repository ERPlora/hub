// APPOINTMENT-F16 on «By professional · Day»: a block of another day is left out of the grid instead of cut to fit this
// one (the agenda may still hold the day before's while the new day's answer comes); one that runs across midnight is
// painted for the part that falls on this day. While its appointments or blocks are on their way, a bar says so.
import { describe, expect, it } from 'vitest';

import { LUNCH } from '../__tests__/blocks';
import { mountAppointment, settle } from '../__tests__/mount-appointment';
import type { LaneOut } from '../operations/agenda';
import type { BlockedTimeOut } from '../operations/blocked_times';
import DayGrid from './DayGrid.vue';

const DAY = '2026-12-30';
const ANA: LaneOut = { staff_id: 's1', name: 'Ana López', color: '', takes_bookings: true };

const block = (id: string, start: string, end: string): BlockedTimeOut => ({ ...LUNCH, id, title: `Lunch ${id}`, start: `${start}+01:00`, end: `${end}+01:00` });

async function setup(blocks: BlockedTimeOut[], more: { loading?: boolean; locale?: 'en' | 'es' } = {}) {
  const m = await mountAppointment(DayGrid, {
    locale: more.locale,
    props: {
      loading: more.loading,
      day: DAY,
      zone: 'Europe/Madrid',
      lanes: [ANA],
      appointments: [],
      blocks,
      startHour: 9,
      endHour: 19,
      slotInterval: 15,
      now: new Date('2026-12-29T08:00:00+01:00'),
      canBook: true,
      canMove: true,
      canBlock: true,
      pxPerMinute: 2,
    },
  });
  await settle();
  /** Each painted block, its title and where it lies down the grid (top and height, in px from the grid's 09:00). */
  const painted = () =>
    m.wrapper.findAll('[data-testid="appointment-grid-block"]').map((el) => {
      const style = el.attributes('style') ?? '';
      return [el.text(), /top: ([\d.]+)px/.exec(style)?.[1], /height: ([\d.]+)px/.exec(style)?.[1]];
    });
  return { ...m, painted };
}

describe('DayGrid: the blocks of its day', () => {
  it('a block of the day before or the day after is left out, not stretched to the opening or the closing', async () => {
    const s = await setup([block('31', '2026-12-31T12:00:00', '2026-12-31T12:30:00'), block('29', '2026-12-29T12:00:00', '2026-12-29T12:30:00')]);
    expect(s.painted()).toEqual([]);
  });

  it('the day’s own keeps its slot, and a block across midnight is painted for the part on this day', async () => {
    const s = await setup([block('30', `${DAY}T12:00:00`, `${DAY}T12:30:00`), block('night', '2026-12-29T22:00:00', `${DAY}T10:00:00`)]);
    expect(s.painted()).toEqual([
      ['Lunch 30', '360', '60'],
      ['Lunch night', '0', '120'],
    ]);
  });

  it('while its appointments or blocks are on their way, an indeterminate bar says so, in English and in Spanish', async () => {
    const bar = async (loading: boolean, locale: 'en' | 'es') => {
      const s = await setup([], { loading, locale });
      const found = s.wrapper.find('[data-testid="appointment-grid-loading"]');
      if (!found.exists()) return null;
      // Vue hands `type` to Ionic's element as a property, not as an attribute.
      const { type } = found.element as HTMLElement & { type?: string };
      return [found.element.tagName.toLowerCase(), type, found.attributes('aria-label')];
    };
    expect(await bar(true, 'en')).toEqual(['ion-progress-bar', 'indeterminate', 'Loading appointments…']);
    expect(await bar(true, 'es')).toEqual(['ion-progress-bar', 'indeterminate', 'Cargando citas…']);
    expect(await bar(false, 'en')).toBeNull();
  });
});
