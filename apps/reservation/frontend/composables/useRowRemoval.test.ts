// «Remove» on a row of Availability's two lists: offered only to whoever may change the list, sent once confirmed, and
// a refusal said in a toast with the server's words; either way the row is let go and the dialog closes.
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';

import { EMPLOYEE, flush, type MountOptions, mountReservation } from '../__tests__/mount-reservation';
import { slotRow } from '../__tests__/rows';
import type { TimeSlotOut } from '../../../../frontend/generated/operation-types/reservation';
import { useRowRemoval } from './useRowRemoval';

async function setup(options: MountOptions = {}) {
  let removal!: ReturnType<typeof useRowRemoval<TimeSlotOut>>;
  const Host = defineComponent({
    setup() {
      removal = useRowRemoval<TimeSlotOut>('reservation.time_slot.delete', 'reservation.change_timeslot');
      return () => null;
    },
  });
  const m = await mountReservation(Host, { path: '/reservation/availability?view=slots', ...options });
  return { ...m, removal };
}

describe('useRowRemoval', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('offers «Remove» to whoever may change the list, and nothing to whoever only looks', async () => {
    const owner = await setup();
    expect(owner.removal.actions.value).toEqual([{ id: 'remove', label: 'Remove', icon: 'trash-outline', color: 'danger' }]);
    expect(owner.removal.allowed.value).toBe(true);
    const host = await setup({ session: EMPLOYEE });
    expect([host.removal.actions.value, host.removal.allowed.value]).toEqual([[], false]);
  });

  it('removes the row it was asked about once confirmed, and lets it go', async () => {
    const s = await setup();
    s.removal.going.value = slotRow();
    s.answer(200, { id: 'ts1' });
    await s.removal.confirm();
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/reservation/time_slots/delete', query: {}, body: { id: 'ts1' } }]);
    expect(s.removal.going.value).toBeNull();
  });

  it('a removal the server refuses says why in a toast, and lets the row go', async () => {
    const s = await setup();
    s.removal.going.value = slotRow();
    s.answer(409, { error: { code: 'reservation.slot_in_use', message: 'That slot still has reservations to come.' } });
    await s.removal.confirm();
    await flush();
    expect(toastError).toHaveBeenCalledWith('That slot still has reservations to come.');
    expect(s.removal.going.value).toBeNull();
  });

  it('confirming with no row asked about sends nothing', async () => {
    const s = await setup();
    await s.removal.confirm();
    expect(s.sent()).toEqual([]);
  });
});
