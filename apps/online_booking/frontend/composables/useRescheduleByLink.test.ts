import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it, vi } from 'vitest';

import { fakeApi } from '../__tests__/fake-api';
import type { PublicBookingOut } from '../operations';
import { useRescheduleByLink } from './useRescheduleByLink';

const TOKEN = 't'.repeat(43);
const START = '2030-03-06T11:00:00+01:00';
const MOVED = { number: 'APT-1', status: 'confirmed', start: START, can_cancel: true } as unknown as PublicBookingOut;

describe('useRescheduleByLink', () => {
  it('moves the booking through the link to the chosen time and hands over the moved booking', async () => {
    let resolve: (value: unknown) => void = () => {};
    const { api, call } = fakeApi(() => new Promise((done) => { resolve = done; }));
    const moved = vi.fn();
    const link = useRescheduleByLink(api, () => TOKEN, moved);
    const running = link.reschedule(START);
    expect(link.pending.value).toBe(true);
    expect(call).toHaveBeenCalledWith('online_booking.public.reschedule', { token: TOKEN, start: START });
    resolve(MOVED);
    await running;
    expect(link.pending.value).toBe(false);
    expect(link.error.value).toBeNull();
    expect(moved).toHaveBeenCalledWith(MOVED);
  });

  it('keeps the refusal, hands over nothing, and forgets it on the next try', async () => {
    const refusal = new ApiError(409, 'online_booking.cannot_reschedule', 'This booking can no longer be moved.');
    const { api, call } = fakeApi(() => Promise.reject(refusal));
    const moved = vi.fn();
    const link = useRescheduleByLink(api, () => TOKEN, moved);
    await link.reschedule(START);
    expect(link.error.value).toBe(refusal);
    expect(link.pending.value).toBe(false);
    expect(moved).not.toHaveBeenCalled();
    call.mockImplementationOnce(() => Promise.resolve(MOVED));
    await link.reschedule(START);
    expect(link.error.value).toBeNull();
    expect(moved).toHaveBeenCalledWith(MOVED);
  });
});
