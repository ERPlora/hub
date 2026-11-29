import { ApiError } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type HeldEntry, useHeldEntry } from './held-entry';

const door = vi.hoisted(() => ({ doorRequest: vi.fn() }));
vi.mock('./door-request', () => door);
const access = vi.hoisted(() => ({ leaveTo: vi.fn() }));
vi.mock('./access', async (original) => ({ ...(await original<typeof import('./access')>()), ...access }));

const TABLET = { name: 'Bar tablet', agent: 'Chrome · Android', last_user: 'Ana', duties: ['Prints on Bar'] };
const HELD: HeldEntry = { held: true, covered: 1, devices: [TABLET], plan_url: 'https://erplora.example/store/plans' };

const notHeld = () => new ApiError(404, 'base.entry_not_held', 'There is no entry waiting here any more: enter again.');

beforeEach(() => {
  door.doorRequest.mockReset();
  access.leaveTo.mockReset();
});

describe('useHeldEntry', () => {
  it('opens at once, waiting, and then says which devices would be signed out', async () => {
    let answer: (value: HeldEntry) => void = () => {};
    door.doorRequest.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const hold = useHeldEntry();
    const shown = hold.show();
    expect([hold.open.value, hold.pending.value, hold.entry.value]).toEqual([true, true, null]);
    answer(HELD);
    await shown;
    expect(door.doorRequest).toHaveBeenCalledWith({ method: 'GET', path: '/auth/entry' });
    expect([hold.pending.value, hold.entry.value]).toEqual([false, HELD]);
  });

  it('entering anyway goes, with a full load, where the entry was going', async () => {
    door.doorRequest.mockResolvedValueOnce(HELD).mockResolvedValueOnce({ next: '/sale/pos' });
    const hold = useHeldEntry();
    await hold.show();
    await hold.enter();
    expect(door.doorRequest).toHaveBeenLastCalledWith({ method: 'POST', path: '/auth/entry' });
    expect(access.leaveTo).toHaveBeenCalledWith('/sale/pos');
  });

  it('never goes to another origin, whatever the answer says', async () => {
    door.doorRequest.mockResolvedValueOnce({ next: '//elsewhere.example' });
    await useHeldEntry().enter();
    expect(access.leaveTo).toHaveBeenCalledWith('/');
  });

  it('when nobody would be signed out any more, it enters without asking', async () => {
    door.doorRequest.mockResolvedValueOnce({ ...HELD, devices: [] }).mockResolvedValueOnce({ next: '/sale/pos' });
    const hold = useHeldEntry();
    await hold.show();
    expect(access.leaveTo).toHaveBeenCalledWith('/sale/pos');
  });

  it('a refused entry stays open with its error, and can be tried again', async () => {
    const refusal = new ApiError(403, 'base.user_inactive', 'This account can no longer enter this business.');
    door.doorRequest.mockResolvedValueOnce(HELD).mockRejectedValueOnce(refusal);
    const hold = useHeldEntry();
    await hold.show();
    await hold.enter();
    expect([hold.open.value, hold.pending.value, hold.error.value]).toEqual([true, false, refusal]);
    expect(access.leaveTo).not.toHaveBeenCalled();
  });

  it('an entry no longer held closes, for the Access page to say so', async () => {
    door.doorRequest.mockResolvedValueOnce({ held: false });
    const hold = useHeldEntry();
    await hold.show();
    expect([hold.open.value, hold.gone.value]).toEqual([false, true]);
    expect(access.leaveTo).not.toHaveBeenCalled();
  });

  it('an entry that went while the question was open closes the same way', async () => {
    door.doorRequest.mockResolvedValueOnce(HELD).mockRejectedValueOnce(notHeld());
    const hold = useHeldEntry();
    await hold.show();
    await hold.enter();
    expect([hold.open.value, hold.gone.value, hold.error.value]).toEqual([false, true, null]);
  });

  it('a list that could not be read leaves the choice open: the error, entering and leaving', async () => {
    const offline = new TypeError('Failed to fetch');
    door.doorRequest.mockRejectedValueOnce(offline);
    const hold = useHeldEntry();
    await hold.show();
    expect([hold.open.value, hold.pending.value, hold.error.value, hold.entry.value]).toEqual([true, false, offline, null]);
  });

  it('leaving it signs nobody out and closes', async () => {
    door.doorRequest.mockResolvedValueOnce(HELD).mockResolvedValueOnce({});
    const hold = useHeldEntry();
    await hold.show();
    await hold.leave();
    expect(door.doorRequest).toHaveBeenLastCalledWith({ method: 'DELETE', path: '/auth/entry' });
    expect([hold.open.value, hold.entry.value]).toEqual([false, null]);
  });
});
