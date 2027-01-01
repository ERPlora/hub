// APPOINTMENT-F01, F04, F19: «By professional · Day» stretches past the calendar's hours to show every appointment of the
// day. The free slots stay those of the calendar, and an appointment out there is stretched and dragged like any other.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountAppointment, settle } from '../__tests__/mount-appointment';
import { appointmentRow } from '../__tests__/rows';
import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import DayGrid from './DayGrid.vue';

const EARLY = appointmentRow({ id: 'early', start: '2026-10-19T07:00:00+02:00', end: '2026-10-19T07:30:00+02:00' });
const LATE = appointmentRow({ id: 'late', start: '2026-10-19T20:30:00+02:00', end: '2026-10-19T21:00:00+02:00' });

async function setup(appointments: AppointmentRow[]) {
  const m = await mountAppointment(DayGrid, {
    props: {
      day: '2026-10-19',
      zone: 'Europe/Madrid',
      lanes: [{ staff_id: 's1', name: 'Ana López', color: '', takes_bookings: true }],
      appointments,
      blocks: [],
      startHour: 8,
      endHour: 20,
      slotInterval: 30,
      now: new Date('2026-10-19T06:00:00+02:00'),
      canBook: true,
      canMove: true,
      canBlock: false,
      pxPerMinute: 2,
    },
  });
  const all = (testid: string) => m.wrapper.findAll(`[data-testid="${testid}"]`);
  const block = (id: string) => m.wrapper.find(`[data-testid="appointment-grid-appointment"][data-id="${id}"]`);
  /** Presses `el`, moves `dy` px down (up when negative) and lets go. */
  const drag = async (el: Element, dy: number) => {
    for (const [type, y] of [['pointerdown', 300], ['pointermove', 300 + dy], ['pointerup', 300 + dy]] as const) {
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: 100, clientY: y, pointerId: 1, pointerType: 'mouse' }));
      await settle();
    }
  };
  return { ...m, all, block, drag };
}

afterEach(() => vi.restoreAllMocks());

describe('DayGrid: appointments outside the hours of the calendar', () => {
  it('stretches to show them, before and after, and still offers only the slots of the calendar', async () => {
    const s = await setup([EARLY, LATE]);
    const hours = s.all('appointment-grid-hour').map((hour) => hour.text());
    expect([hours.length, hours[0], hours.at(-1)]).toEqual([14, '7:00 AM', '8:00 PM']);
    expect(s.block('early').attributes('style')).toContain('top: 0px; height: 60px;');
    expect(s.block('late').attributes('style')).toContain('top: 1620px; height: 60px;');
    const slots = s.all('appointment-grid-slot');
    expect([slots.length, slots[0].attributes('data-time'), slots.at(-1)?.attributes('data-time')]).toEqual([24, '08:00', '19:30']);
    expect(slots[0].attributes('style')).toBe('top: 120px; height: 60px;');
  });

  it('goes back to the calendar’s hours once none is out there', async () => {
    const s = await setup([LATE]);
    expect(s.all('appointment-grid-hour')).toHaveLength(13);
    await s.wrapper.setProps({ appointments: [] });
    expect(s.all('appointment-grid-hour')).toHaveLength(12);
  });

  it('one after the calendar’s end moves and shrinks', async () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 1560 }));
    const long = { ...LATE, start: '2026-10-19T20:00:00+02:00', duration_minutes: 60 };
    const s = await setup([long]);
    await s.drag(s.block('late').find('[data-testid="appointment-grid-resize"]').element, -60);
    expect(s.wrapper.emitted('resize')).toEqual([[{ row: long, minutes: 30 }]]);
    await s.drag(s.block('late').element, -120);
    expect(s.wrapper.emitted('move')).toEqual([[{ row: long, staffId: 's1', time: '19:00' }]]);
  });
});
