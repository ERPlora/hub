// APPOINTMENT-F16 on «By professional · Day»: whoever may block time opens a painted block by tapping it, and taps the
// free slots even without booking; to anyone else a block is only painted. A tapped slot hands over the tap itself, so
// the page can open its choice right there.
import { describe, expect, it } from 'vitest';

import type { LaneOut } from '../operations/agenda';
import type { BlockedTimeOut } from '../operations/blocked_times';
import { click, mountAppointment, settle } from '../__tests__/mount-appointment';
import DayGrid from './DayGrid.vue';

const LANES: LaneOut[] = [{ staff_id: 's1', name: 'Ana López', color: '', takes_bookings: true }];
const BLOCK: BlockedTimeOut = {
  id: 'b1',
  title: 'Training',
  block_type: 'meeting',
  start: '2026-10-19T13:00:00+02:00',
  end: '2026-10-19T14:00:00+02:00',
  all_day: false,
  staff_id: null,
  staff_name: '',
  reason: '',
  series_id: null,
  repeat: null,
};

async function setup(props: Record<string, unknown>) {
  const m = await mountAppointment(DayGrid, {
    props: {
      day: '2026-10-19',
      zone: 'Europe/Madrid',
      lanes: LANES,
      appointments: [],
      blocks: [BLOCK],
      startHour: 8,
      endHour: 20,
      slotInterval: 30,
      now: new Date('2026-10-19T08:00:00+02:00'),
      canBook: true,
      canMove: true,
      canBlock: false,
      pxPerMinute: 2,
      ...props,
    },
  });
  await settle();
  const painted = () => m.wrapper.get('[data-testid="appointment-grid-block"]');
  return { ...m, painted };
}

describe('DayGrid: blocked time', () => {
  it('whoever may block opens a painted block by tapping it', async () => {
    const s = await setup({ canBlock: true });
    expect(s.painted().element.tagName).toBe('BUTTON');
    expect(s.painted().attributes('aria-label')).toBe('Blocked: Training');
    await click(s.painted().element);
    expect(s.wrapper.emitted('block')).toEqual([[BLOCK]]);
  });

  it('to anyone else a block is only painted', async () => {
    const s = await setup({ canBlock: false });
    expect(s.painted().element.tagName).toBe('DIV');
    await click(s.painted().element);
    expect(s.wrapper.emitted('block')).toBeUndefined();
  });

  it('the free slots are there to block even without booking, and a tap hands itself over', async () => {
    const s = await setup({ canBook: false, canBlock: true });
    await click(s.wrapper.get('[data-testid="appointment-grid-slot"][data-time="09:00"]').element);
    expect(s.wrapper.emitted('slot')).toEqual([[{ staffId: 's1', staffName: 'Ana López', time: '09:00' }, expect.any(Event)]]);
  });

  it('without booking nor blocking, a slot is no button', async () => {
    const s = await setup({ canBook: false, canBlock: false });
    expect(s.wrapper.findAll('[data-testid="appointment-grid-slot"]')).toHaveLength(0);
  });

  // Two blocks at once in a column share it side by side, as two appointments do, so each one is read and opened; a
  // column where only one of them falls keeps it whole.
  it('two blocks at once share the column side by side, and each one opens', async () => {
    const works = { ...BLOCK, id: 'b1', title: 'Works', all_day: true, start: '2026-10-19T00:00:00+02:00', end: '2026-10-20T00:00:00+02:00' };
    const away = { ...works, id: 'b2', title: 'Ana away', staff_id: 's1', staff_name: 'Ana López' };
    const bea: LaneOut = { staff_id: 's2', name: 'Bea Ruiz', color: '', takes_bookings: true };
    const s = await setup({ lanes: [...LANES, bea], blocks: [away, works], canBlock: true });
    const across = (lane: string) =>
      s.wrapper.findAll(`[data-testid="appointment-grid-lane"][data-lane="${lane}"] [data-testid="appointment-grid-block"]`).map((painted) => {
        const style = painted.attributes('style') ?? '';
        return [painted.text(), /left: ([\d.]+)%/.exec(style)?.[1], /width: ([\d.]+)%/.exec(style)?.[1]];
      });
    expect(across('s1')).toEqual([
      ['Ana away', '50', '50'],
      ['Works', '0', '50'],
    ]);
    expect(across('s2')).toEqual([['Works', '0', '100']]);
    const inAna = s.wrapper.findAll('[data-testid="appointment-grid-lane"][data-lane="s1"] [data-testid="appointment-grid-block"]');
    await click(inAna[0].element);
    await click(inAna[1].element);
    expect(s.wrapper.emitted('block')).toEqual([[away], [works]]);
  });
});
