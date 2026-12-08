// ONLINE_BOOKING-F14: the customer picks a free time for her booking's day, from her link. Confirming sends the
// chosen start; no time chosen, nothing is sent.
import { describe, expect, it, vi } from 'vitest';

import type { PublicBookingOut } from '../operations';
import { click, ionValue, mountOnlineBooking, settle } from '../__tests__/mount-online-booking';
import RescheduleDialog from './RescheduleDialog.vue';

const BOOKING = {
  number: 'APT-1',
  start: '2030-03-05T10:00:00+01:00',
  end: '2030-03-05T10:30:00+01:00',
  service_ids: ['s1'],
  staff_id: 'p1',
} as unknown as PublicBookingOut;

const SLOT = (start: string) => ({ start, end: start, professionals: [] });

async function setup(loadSlots = vi.fn(async () => [SLOT('2030-03-05T11:00:00+01:00'), SLOT('2030-03-05T12:00:00+01:00')])) {
  const m = await mountOnlineBooking(RescheduleDialog, {
    props: { open: false, booking: BOOKING, token: 't'.repeat(43), pending: false, error: null, loadSlots },
    locale: 'en',
  });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  return { ...m, loadSlots };
}

describe('RescheduleDialog', () => {
  it('offers the free times of the booking’s day when it opens', async () => {
    const s = await setup();
    expect(s.loadSlots).toHaveBeenCalledWith('2030-03-05');
    expect(s.inDoc('ob-reschedule-time-0')?.textContent).toContain('11:00 AM');
    expect(s.inDoc('ob-reschedule-time-1')?.textContent).toContain('12:00 PM');
  });

  it('asks for the free times of another day when the day changes', async () => {
    const s = await setup();
    await ionValue(s.inDoc('ob-reschedule-day'), '2030-03-06');
    expect(s.loadSlots).toHaveBeenLastCalledWith('2030-03-06');
  });

  it('confirms with the chosen start only, and does nothing until a time is chosen', async () => {
    const s = await setup();
    await click(s.inDoc('ob-reschedule-submit'));
    expect(s.wrapper.emitted('confirm')).toBeUndefined();
    await click(s.inDoc('ob-reschedule-time-1'));
    await click(s.inDoc('ob-reschedule-submit'));
    expect(s.wrapper.emitted('confirm')).toEqual([['2030-03-05T12:00:00+01:00']]);
  });
});
