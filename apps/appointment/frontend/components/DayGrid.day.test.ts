// APPOINTMENT-F01 and F16 on «By professional · Day»: the grid paints only what falls on the day it shows. The agenda
// may still hold another day's appointments and blocks (the day before, while the new day's answer comes): none of
// them is painted, and a block of another day is left out instead of cut to fit this one. A block that runs across
// midnight is painted for the part that falls on this day.
import { describe, expect, it } from 'vitest';

import { LUNCH } from '../__tests__/blocks';
import { mountAppointment, settle } from '../__tests__/mount-appointment';
import { appointmentRow } from '../__tests__/rows';
import type { LaneOut } from '../operations/agenda';
import type { AppointmentRow } from '../operations/appointments';
import type { BlockedTimeOut } from '../operations/blocked_times';
import DayGrid from './DayGrid.vue';

const DAY = '2026-12-30';
const ANA: LaneOut = { staff_id: 's1', name: 'Ana López', color: '', takes_bookings: true };

const block = (id: string, start: string, end: string): BlockedTimeOut => ({ ...LUNCH, id, title: `Lunch ${id}`, start: `${start}+01:00`, end: `${end}+01:00` });

const cut = (id: string, day: string, over: Partial<AppointmentRow> = {}) =>
  appointmentRow({ id, start: `${day}T11:00:00+01:00`, end: `${day}T11:30:00+01:00`, ...over });

async function setup(appointments: AppointmentRow[], blocks: BlockedTimeOut[], more: { loading?: boolean; locale?: 'en' | 'es' } = {}) {
  const m = await mountAppointment(DayGrid, {
    locale: more.locale,
    props: {
      loading: more.loading,
      day: DAY,
      zone: 'Europe/Madrid',
      lanes: [ANA],
      appointments,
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
  const blocks_ = () =>
    m.wrapper.findAll('[data-testid="appointment-grid-block"]').map((painted) => {
      const style = painted.attributes('style') ?? '';
      return [painted.text(), /top: ([\d.]+)px/.exec(style)?.[1], /height: ([\d.]+)px/.exec(style)?.[1]];
    });
  /** Each painted appointment, its id and the share of its column it takes. */
  const appointments_ = () =>
    m.wrapper
      .findAll('[data-testid="appointment-grid-appointment"]')
      .map((el) => [el.attributes('data-id'), /width: ([\d.]+)%/.exec(el.attributes('style') ?? '')?.[1]]);
  const lanes = () => m.wrapper.findAll('[data-testid="appointment-grid-lane"]').map((el) => el.attributes('data-lane'));
  return { ...m, blocks: blocks_, appointments: appointments_, lanes };
}

describe('DayGrid: only what falls on its day', () => {
  it('another day’s appointments and blocks, still held, are not painted, not even cut to fit this day', async () => {
    const s = await setup(
      [cut('a31', '2026-12-31'), cut('a29', '2026-12-29', { staff_id: null, staff_name: '' })],
      [block('31', '2026-12-31T12:00:00', '2026-12-31T12:30:00'), block('29', '2026-12-29T12:00:00', '2026-12-29T12:30:00')],
    );
    expect(s.appointments()).toEqual([]);
    expect(s.blocks()).toEqual([]);
    expect(s.lanes(), 'nor an «Unassigned» column for another day’s appointment without professional').toEqual(['s1']);
  });

  // Coming from the week, the agenda holds the week's appointments: the day's own take their column whole, beside none.
  it('the day’s own keep their slot, and a block across midnight is painted for the part on this day', async () => {
    const s = await setup(
      [cut('a30', DAY), cut('a31', '2026-12-31')],
      [block('30', `${DAY}T12:00:00`, `${DAY}T12:30:00`), block('night', '2026-12-29T22:00:00', `${DAY}T10:00:00`)],
    );
    expect(s.appointments()).toEqual([['a30', '100']]);
    expect(s.blocks()).toEqual([
      ['Lunch 30', '360', '60'],
      ['Lunch night', '0', '120'],
    ]);
  });

  it('while its appointments or blocks are on their way, an indeterminate bar says so, in English and in Spanish', async () => {
    const bar = async (loading: boolean, locale: 'en' | 'es') => {
      const s = await setup([], [], { loading, locale });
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
