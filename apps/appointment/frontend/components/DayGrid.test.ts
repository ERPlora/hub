// APPOINTMENT-F01, F04, F25: «By professional · Day», as the day view of the salon agendas: a column per bookable
// professional, then whoever no longer takes bookings but keeps appointments that day (with the warning above), then
// «Unassigned» when an appointment has nobody; the calendar window's hours down the side. Each appointment says whole
// who and what as far as its length lets it. Tapping a free slot books there (with that professional and time; in a
// column that takes no bookings, only the time); tapping an appointment opens it; dragging one moves it to another
// time or column (the mouse at once, a finger after holding it), never into the past; its bottom grip stretches it
// in slot steps, never below one slot nor past the window; the blocked periods are painted.
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LaneOut } from '../operations/agenda';
import type { AppointmentRow } from '../operations/appointments';
import { appointmentRow } from '../__tests__/rows';
import type { BlockedTimeOut } from '../operations/blocked_times';
import type { DayHours } from './DayGrid.vue';
import { click, mountAppointment, settle } from '../__tests__/mount-appointment';
import DayGrid from './DayGrid.vue';

const NOW = new Date('2026-10-19T08:00:00+02:00');
const LANES: LaneOut[] = [
  { staff_id: 's1', name: 'Ana López', color: '#AA3300', takes_bookings: true },
  { staff_id: 's2', name: 'Bea Ruiz', color: '', takes_bookings: true },
  { staff_id: 's3', name: 'Carla Sanz', color: '', takes_bookings: false },
];
const row = (id: string, staff: string | null, start: string, minutes = 30, over: Partial<AppointmentRow> = {}): AppointmentRow =>
  appointmentRow({
    id,
    number: `APT-${id}`,
    staff_id: staff,
    staff_name: staff ? 'x' : 'Ana López',
    start: `2026-10-19T${start}:00+02:00`,
    end: `2026-10-19T${start}:00+02:00`,
    duration_minutes: minutes,
    ...over,
  });
const BLOCK: BlockedTimeOut = {
  id: 'b1',
  title: 'Training',
  block_type: 'other',
  start: '2026-10-19T13:00:00+02:00',
  end: '2026-10-19T14:00:00+02:00',
  all_day: false,
  staff_id: null,
  staff_name: '',
  reason: '',
  series_id: null,
  repeat: null,
};

/** Each column 200 px wide, side by side after a 56 px column of hours, as the browser would lay them out. */
function layColumnsOut(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const lane = (this as HTMLElement).dataset?.lane;
    const index = lane ? [...this.parentElement!.querySelectorAll('[data-testid="appointment-grid-lane"]')].indexOf(this) : -1;
    const left = index < 0 ? 0 : 56 + index * 200;
    return DOMRect.fromRect({ x: left, y: 0, width: index < 0 ? 0 : 200, height: 1440 });
  });
}

async function setup(appointments: AppointmentRow[] = [], props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountAppointment(DayGrid, {
    locale,
    props: {
      day: '2026-10-19',
      zone: 'Europe/Madrid',
      lanes: LANES,
      appointments,
      blocks: [BLOCK],
      startHour: 8,
      endHour: 20,
      slotInterval: 30,
      now: NOW,
      canBook: true,
      canMove: true,
      pxPerMinute: 2,
      ...props,
    },
  });
  const lanes = () => m.wrapper.findAll('[data-testid="appointment-grid-lane"]').map((l) => l.attributes('data-lane'));
  const block = (id: string) => m.wrapper.find(`[data-testid="appointment-grid-appointment"][data-id="${id}"]`);
  const pointer = async (el: Element, type: string, x: number, y: number, pointerType = 'mouse') => {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType }));
    await settle();
  };
  /** Presses the appointment `id` at (100, 300), moves to `to` and lets go there. */
  const drag = async (id: string, [x, y]: [number, number], pointerType = 'mouse') => {
    const el = block(id).element;
    await pointer(el, 'pointerdown', 100, 300, pointerType);
    await pointer(el, 'pointermove', x, y, pointerType);
    await pointer(el, 'pointerup', x, y, pointerType);
  };
  const grip = (id: string) => block(id).find('[data-testid="appointment-grid-resize"]');
  /** Presses the grip of `id` at (100, 300), moves `dy` px down (up when negative) and lets go. */
  const stretch = async (id: string, dy: number, pointerType = 'mouse') => {
    const el = grip(id).element;
    await pointer(el, 'pointerdown', 100, 300, pointerType);
    await pointer(el, 'pointermove', 100, 300 + dy, pointerType);
    await pointer(el, 'pointerup', 100, 300 + dy, pointerType);
  };
  return { ...m, lanes, block, grip, pointer, drag, stretch };
}

afterEach(() => vi.restoreAllMocks());

describe('DayGrid', () => {
  it('a column per bookable professional, then who keeps appointments, then Unassigned; the hours down the side', async () => {
    const s = await setup([row('a1', 's3', '10:00'), row('a2', null, '11:00')]);
    expect(s.lanes()).toEqual(['s1', 's2', 's3', 'unassigned']);
    const heads = s.wrapper.findAll('[data-testid="appointment-grid-head"]').map((h) => [h.attributes('data-lane'), h.text()]);
    expect(heads).toEqual([
      ['s1', 'Ana López'],
      ['s2', 'Bea Ruiz'],
      ['s3', 'Carla Sanz'],
      ['unassigned', 'Unassigned'],
    ]);
    expect(s.find('appointment-grid-kept').text()).toBe(
      'Carla Sanz no longer takes new appointments: their appointments for the day stay in their column so you can move them to someone else.',
    );
    const hours = s.wrapper.findAll('[data-testid="appointment-grid-hour"]');
    expect(hours.map((h) => h.text())).toHaveLength(12);
    expect(hours[0].attributes('style')).toContain('height: 120px');
  });

  it('a screen reader hears the day of the grid as a date of the reader’s language, never the raw 2026-10-19', async () => {
    const nameIn = async (locale: 'en' | 'es') => (await setup([], {}, locale)).find('appointment-grid-scroller').attributes('aria-label');
    expect(await nameIn('es')).toBe('Agenda del lunes, 19 de octubre de 2026');
    expect(await nameIn('en')).toBe('Agenda of Monday, October 19, 2026');
  });

  it('a column that keeps no appointment that day is not shown, and no warning either', async () => {
    const s = await setup([], { lanes: LANES.slice(0, 2) });
    expect(s.lanes()).toEqual(['s1', 's2']);
    expect(s.find('appointment-grid-kept').exists()).toBe(false);
  });

  it('a column says its whole name: it wraps, never ends cut, and the whole name is its title', async () => {
    const s = await setup();
    const head = s.wrapper.find('[data-testid="appointment-grid-head"][data-lane="s1"]');
    expect(head.attributes('title')).toBe('Ana López');
    expect(s.wrapper.find('[data-testid="appointment-grid-lane"][data-lane="s1"]').attributes('aria-label')).toBe('Ana López');
  });

  // 120 px an hour, as the market's agendas: half an hour is 60 px tall, room for three lines of the column's width, so
  // the customer and the service read whole; a shorter one shows the lines it has, and the whole appointment is its title.
  it('an appointment shows as many lines as its length holds, and the whole appointment is its title', async () => {
    const s = await setup([
      row('a1', 's1', '10:00', 30, { customer_name: 'Lucía Gómez Santamaría', service_names: 'Corte de mujer' }),
      row('a2', 's1', '11:00', 45),
      row('a3', 's2', '10:00', 15),
    ]);
    const block = s.block('a1');
    expect(block.attributes('style')).toContain('height: 60px');
    expect(block.attributes('title')).toBe('10:00 AM Lucía Gómez Santamaría — Corte de mujer');
    expect(block.attributes('title')).toBe(block.attributes('aria-label'));
    expect(block.find('strong').text()).toBe('Lucía Gómez Santamaría');
    const lines = (id: string) => s.block(id).find('.day-grid__text').attributes('style');
    expect([lines('a1'), lines('a2'), lines('a3')]).toEqual(['--day-grid-lines: 3;', '--day-grid-lines: 5;', '--day-grid-lines: 1;']);
    const column = s.wrapper.find('[data-testid="appointment-grid-lane"][data-lane="s1"]').attributes('style');
    expect(column).toContain('height: 1440px');
    expect(column).toContain('background-size: 100% 120px');
  });

  it('today it opens half an hour before the business’s time now', async () => {
    const s = await setup([], { now: new Date('2026-10-19T16:10:00+02:00') });
    expect((s.wrapper.find('.day-grid__scroller').element as HTMLElement).scrollTop).toBe((15 * 60 + 40 - 8 * 60) * 2);
  });

  it('places each appointment by its time and length, and paints the blocks', async () => {
    const s = await setup([row('a1', 's1', '10:30', 45, { customer_name: '' })]);
    const style = s.block('a1').attributes('style');
    expect(style).toContain('top: 300px');
    expect(style).toContain('height: 90px');
    expect(s.block('a1').text()).toContain('Deleted customer');
    // The business's block is painted in each of the three columns, alone there the whole width, with the lines of its title it holds.
    expect(s.wrapper.findAll('[data-testid="appointment-grid-block"]').map((b) => b.attributes('style'))).toEqual(
      Array(3).fill('top: 600px; height: 120px; left: 0%; width: 100%; --day-grid-lines: 7;'),
    );
  });

  // hub#636: the axis is the business's wall clock, so the block ends at the wall time the appointment ends at. The
  // nights the clock changes that is not its start plus its length.
  it.each([
    { name: 'an hour over the jump takes two on the wall', day: '2027-03-28', start: '2027-03-28T01:30:00+01:00', end: '2027-03-28T03:30:00+02:00', minutes: 60, top: 180, height: 240 },
    { name: 'an hour and a half into the repeated hour takes half an hour', day: '2026-10-25', start: '2026-10-25T01:37:00+02:00', end: '2026-10-25T02:07:00+01:00', minutes: 90, top: 194, height: 60 },
  ])('the nights the clock changes: $name', async ({ day, start, end, minutes, top, height }) => {
    const s = await setup([row('a1', 's1', '10:00', minutes, { start, end })], { day, startHour: 0, endHour: 6 });
    const style = s.block('a1').attributes('style');
    expect(style).toContain(`top: ${top}px`);
    expect(style).toContain(`height: ${height}px`);
  });

  it('an appointment that ends at or before its start on the wall, in the repeated hour, stays painted for its length', async () => {
    const s = await setup(
      [
        row('a1', 's1', '10:00', 60, { start: '2026-10-25T02:30:00+02:00', end: '2026-10-25T02:30:00+01:00' }),
        row('a2', 's2', '10:00', 30, { start: '2026-10-25T02:45:00+02:00', end: '2026-10-25T02:15:00+01:00' }),
      ],
      { day: '2026-10-25', startHour: 0, endHour: 6 },
    );
    expect(s.block('a1').attributes('style')).toContain('height: 120px');
    expect(s.block('a2').attributes('style')).toContain('height: 60px');
  });

  it('an hour over the jump is seen in a window that opens after its start plus its length', async () => {
    // 01:30 plus 60 real minutes ends at 03:30 on the wall; its start plus its length would end at 02:30, before 03:00.
    const s = await setup(
      [row('a1', 's1', '10:00', 60, { start: '2027-03-28T01:30:00+01:00', end: '2027-03-28T03:30:00+02:00' })],
      { day: '2027-03-28', startHour: 3, endHour: 6 },
    );
    const style = s.block('a1').attributes('style');
    expect(style).toContain('top: 0px');
    expect(style).toContain('height: 60px');
  });

  it('two appointments the jump of the clock makes overlap on the wall take a track each', async () => {
    const s = await setup(
      [
        row('a1', 's1', '10:00', 60, { start: '2027-03-28T01:30:00+01:00', end: '2027-03-28T03:30:00+02:00' }),
        row('a2', 's1', '10:00', 30, { start: '2027-03-28T03:00:00+02:00', end: '2027-03-28T03:30:00+02:00' }),
      ],
      { day: '2027-03-28', startHour: 0, endHour: 6 },
    );
    const left = (id: string) => /left: ([\d.]+)%/.exec(s.block(id).attributes('style') ?? '')?.[1];
    expect(left('a1')).not.toBe(left('a2'));
  });

  it('an appointment that ends the next day is painted up to the end of the window', async () => {
    const s = await setup(
      [row('a1', 's1', '10:00', 60, { start: '2026-10-19T19:30:00+02:00', end: '2026-10-19T20:30:00+02:00' })],
    );
    expect(s.block('a1').attributes('style')).toContain('height: 60px');
    const overnight = await setup(
      [row('a2', 's1', '10:00', 60, { start: '2026-10-19T23:30:00+02:00', end: '2026-10-20T00:30:00+02:00' })],
      { startHour: 22, endHour: 24 },
    );
    expect(overnight.block('a2').attributes('style')).toContain('height: 60px');
  });

  // Two appointments of the same professional at once share the column side by side (a track each, as Google Calendar),
  // never one on top of the other; one that follows takes the whole column back.
  it('appointments at the same time share the column, each in its own track; the one after them takes it whole', async () => {
    const s = await setup([row('a1', 's1', '10:00', 60), row('a2', 's1', '10:30', 30), row('a3', 's1', '11:00', 30)]);
    const across = (id: string) => {
      const style = s.block(id).attributes('style') ?? '';
      return [/left: ([\d.]+)%/.exec(style)?.[1], /width: ([\d.]+)%/.exec(style)?.[1]];
    };
    expect([across('a1'), across('a2'), across('a3')]).toEqual([
      ['0', '50'],
      ['50', '50'],
      ['0', '100'],
    ]);
  });

  it('tapping a free slot books there; in a column that takes no bookings, only the time', async () => {
    const s = await setup([row('a1', 's3', '10:00')]);
    await click(s.wrapper.find('[data-testid="appointment-grid-slot"][data-lane="s2"][data-time="16:30"]').element);
    await click(s.wrapper.find('[data-testid="appointment-grid-slot"][data-lane="s3"][data-time="09:00"]').element);
    expect(s.wrapper.emitted('slot')).toEqual([
      [{ staffId: 's2', staffName: 'Bea Ruiz', time: '16:30' }, expect.any(Event)],
      [{ staffId: null, staffName: '', time: '09:00' }, expect.any(Event)],
    ]);
    const slot = s.wrapper.find('[data-testid="appointment-grid-slot"][data-lane="s2"][data-time="16:30"]');
    expect(slot.attributes('aria-label')).toBe('Book with Bea Ruiz at 4:30 PM');
    expect(slot.attributes('style')).toBe('top: 1020px; height: 60px;');
  });

  it('a slot of Unassigned, or of who takes no bookings, names no one: it books at that time, the professional to pick', async () => {
    const namesIn = async (locale: 'en' | 'es') => {
      const s = await setup([row('a1', 's3', '10:00'), row('a2', null, '11:00')], {}, locale);
      const slot = (lane: string) => s.wrapper.find(`[data-testid="appointment-grid-slot"][data-lane="${lane}"][data-time="09:00"]`);
      return ['s3', 'unassigned'].map((lane) => slot(lane).attributes('aria-label'));
    };
    expect(await namesIn('es')).toEqual(['Reservar a las 9:00', 'Reservar a las 9:00']);
    expect(await namesIn('en')).toEqual(['Book at 9:00 AM', 'Book at 9:00 AM']);
  });

  it('shades the hours the business is closed (Schedules) and books none of them', async () => {
    const hours = (over: Partial<DayHours> = {}): DayHours => ({
      date: '2026-10-19',
      source: 'weekly',
      rule_id: null,
      name: '',
      is_closed: false,
      intervals: [],
      spans: [
        { start: '2026-10-19T09:00:00', end: '2026-10-19T14:00:00' },
        { start: '2026-10-19T16:00:00', end: '2026-10-19T19:00:00' },
      ],
      ...over,
    });
    const closed = (s: Awaited<ReturnType<typeof setup>>) =>
      s.wrapper.findAll('[data-testid="appointment-grid-lane"][data-lane="s1"] [data-testid="appointment-grid-closed"]').map((c) => c.attributes('style'));
    const slot = (s: Awaited<ReturnType<typeof setup>>, time: string) => s.wrapper.find(`[data-testid="appointment-grid-slot"][data-lane="s1"][data-time="${time}"]`);

    const open = await setup([], { hours: hours() });
    // 08:00–09:00, 14:00–16:00 and 19:00–20:00 of the 08:00–20:00 window, at 2 px a minute.
    expect(closed(open)).toEqual(['top: 0px; height: 120px;', 'top: 720px; height: 240px;', 'top: 1320px; height: 120px;']);
    expect(['08:30', '09:00', '14:30', '16:00', '19:00'].map((time) => slot(open, time).exists())).toEqual([false, true, false, true, false]);

    const shut = await setup([], { hours: hours({ is_closed: true, spans: [] }) });
    expect(closed(shut)).toEqual(['top: 0px; height: 1440px;']);
    expect(shut.wrapper.findAll('[data-testid="appointment-grid-slot"]')).toHaveLength(0);

    // No rule of hours at all: nothing is shaded (the business never refuses on hours).
    const free = await setup([], { hours: hours({ source: 'none', spans: [] }) });
    expect(closed(free)).toEqual([]);
    expect(slot(free, '08:30').exists()).toBe(true);
  });

  // APPOINTMENT-F29: the agenda's size, 60 to 240 px an hour; every time keeps its place at any of them.
  it('at another size the hours, the appointments, the blocks and the lines they hold keep their times', async () => {
    const s = await setup([row('a1', 's1', '10:00', 30)], { pxPerMinute: 3 });
    expect(s.wrapper.findAll('[data-testid="appointment-grid-hour"]')[0].attributes('style')).toContain('height: 180px');
    const column = s.wrapper.find('[data-testid="appointment-grid-lane"][data-lane="s1"]').attributes('style');
    expect(column).toContain('height: 2160px');
    expect(column).toContain('background-size: 100% 180px');
    expect(s.block('a1').attributes('style')).toContain('top: 360px; height: 90px;');
    expect(s.block('a1').find('.day-grid__text').attributes('style')).toBe('--day-grid-lines: 5;');
    expect(s.wrapper.find('[data-testid="appointment-grid-block"]').attributes('style')).toBe('top: 900px; height: 180px; left: 0%; width: 100%; --day-grid-lines: 10;');
    const slot = s.wrapper.find('[data-testid="appointment-grid-slot"][data-time="09:00"]');
    expect(slot.attributes('style')).toBe('top: 180px; height: 90px;');
  });

  it('at another size a drag moves by the time under the pointer', async () => {
    const item = row('a1', 's1', '10:00');
    const s = await setup([item], { pxPerMinute: 1 });
    layColumnsOut();
    const el = s.block('a1').element;
    await s.pointer(el, 'pointerdown', 100, 300);
    await s.pointer(el, 'pointermove', 100, 360); // 60 px down: an hour at 60 px an hour
    expect(s.block('a1').attributes('style')).toContain('transform: translate(0px, 60px)');
    await s.pointer(el, 'pointerup', 100, 360);
    expect(s.wrapper.emitted('move')).toEqual([[{ row: item, staffId: 's1', time: '11:00' }]]);
  });

  it('a new size keeps the hour that was at the top of the agenda', async () => {
    const s = await setup([], { day: '2026-10-20' });
    const scroller = s.wrapper.find('.day-grid__scroller').element as HTMLElement;
    scroller.scrollTop = 600; // 13:00 at 120 px an hour
    await s.wrapper.setProps({ pxPerMinute: 4 });
    await settle();
    expect(scroller.scrollTop).toBe(1200);
    await s.wrapper.setProps({ pxPerMinute: 1 });
    await settle();
    expect(scroller.scrollTop).toBe(300);
  });

  it('tapping an appointment opens it', async () => {
    const item = row('a1', 's1', '10:00');
    const s = await setup([item]);
    await click(s.block('a1').element);
    expect(s.wrapper.emitted('open')).toEqual([[item]]);
  });

  it('dragging an appointment moves it to another time and to the column under the pointer', async () => {
    const item = row('a1', 's1', '10:00');
    const s = await setup([item]);
    layColumnsOut();
    const el = s.block('a1').element;
    await s.pointer(el, 'pointerdown', 100, 300);
    await s.pointer(el, 'pointermove', 310, 420); // one hour down, over the second column
    expect(s.block('a1').attributes('style')).toContain('transform: translate(210px, 120px)');
    await s.pointer(el, 'pointerup', 310, 420);
    expect(s.wrapper.emitted('move')).toEqual([[{ row: item, staffId: 's2', time: '11:00' }]]);
    await click(el);
    expect(s.wrapper.emitted('open')).toBeUndefined();
  });

  it('dropped past the last column it goes to the last one; down the hours it keeps its column', async () => {
    const item = row('a1', 's1', '10:00');
    const s = await setup([item]);
    layColumnsOut();
    await s.drag('a1', [2000, 300]);
    await s.drag('a1', [100, 340]);
    expect(s.wrapper.emitted('move')).toEqual([[{ row: item, staffId: 's3', time: '10:00' }], [{ row: item, staffId: 's1', time: '10:30' }]]);
  });

  it('a finger must hold the appointment before dragging it, and nothing moves into the past', async () => {
    const s = await setup([row('a1', 's1', '10:00')]);
    layColumnsOut();
    await s.drag('a1', [100, 420], 'touch');
    expect(s.wrapper.emitted('move')).toBeUndefined();
    await s.drag('a1', [100, -300]);
    expect(s.wrapper.emitted('move')).toBeUndefined();
  });

  it('a finished or charged appointment does not move, and without the right nothing is booked', async () => {
    const s = await setup([row('a1', 's1', '10:00', 30, { status: 'completed' })], { canBook: false });
    layColumnsOut();
    await s.drag('a1', [100, 420]);
    expect(s.wrapper.emitted('move')).toBeUndefined();
    expect(s.wrapper.findAll('[data-testid="appointment-grid-slot"]')).toHaveLength(0);
  });

  it('only an appointment that may move carries the grip, with its hint as title', async () => {
    const s = await setup([row('a1', 's1', '10:00'), row('a2', 's1', '11:00', 30, { status: 'completed' })]);
    expect(s.grip('a1').exists()).toBe(true);
    expect(s.grip('a1').attributes('title')).toBe('Drag to change the duration');
    expect(s.grip('a1').attributes('aria-hidden')).toBe('true');
    expect(s.grip('a2').exists()).toBe(false);
    const fixed = await setup([row('a1', 's1', '10:00')], { canMove: false });
    expect(fixed.grip('a1').exists()).toBe(false);
  });

  it('dragging the grip stretches the appointment, previews the new length and says it, not a move', async () => {
    const item = row('a1', 's1', '10:00');
    const s = await setup([item]);
    const el = s.grip('a1').element;
    await s.pointer(el, 'pointerdown', 100, 300);
    await s.pointer(el, 'pointermove', 100, 360); // 60 px down: half an hour more at 2 px a minute
    const style = s.block('a1').attributes('style') ?? '';
    expect(style).toContain('height: 120px');
    expect(style).not.toContain('transform');
    await s.pointer(el, 'pointerup', 100, 360);
    expect(s.wrapper.emitted('resize')).toEqual([[{ row: item, minutes: 60 }]]);
    expect(s.wrapper.emitted('move')).toBeUndefined();
    await click(s.block('a1').element);
    expect(s.wrapper.emitted('open')).toBeUndefined();
  });

  it('a stretch snaps to the slot step: 20 minutes of pointer become half an hour, 10 become nothing', async () => {
    const item = row('a1', 's1', '10:00');
    const s = await setup([item]);
    await s.stretch('a1', 40);
    expect(s.wrapper.emitted('resize')).toEqual([[{ row: item, minutes: 60 }]]);
    await s.stretch('a1', 20);
    expect(s.wrapper.emitted('resize')).toHaveLength(1);
  });

  it('a stretch never goes below one slot, nor past the end of the window', async () => {
    const short = row('a1', 's1', '10:00', 60);
    const s = await setup([short]);
    await s.stretch('a1', -120);
    expect(s.wrapper.emitted('resize')).toEqual([[{ row: short, minutes: 30 }]]);
    const late = row('a2', 's1', '19:00');
    const t = await setup([late]);
    await t.stretch('a2', 240);
    expect(t.wrapper.emitted('resize')).toEqual([[{ row: late, minutes: 60 }]]);
    const full = row('a3', 's1', '19:00', 60);
    const u = await setup([full]);
    await u.stretch('a3', 60);
    expect(u.wrapper.emitted('resize')).toBeUndefined();
  });

  it('a finger must hold the grip before it stretches', async () => {
    const s = await setup([row('a1', 's1', '10:00')]);
    await s.stretch('a1', 60, 'touch');
    expect(s.wrapper.emitted('resize')).toBeUndefined();
  });
});
