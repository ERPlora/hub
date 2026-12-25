// A write whose answer may be lost: sent with the key of its attempt, said as lost when no answer came, and tried again
// as the same attempt until it is made, refused as reused or started again.
import { ApiError } from '@erplora/ui/sdk';
import { shallowRef } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAttemptedWrite } from './attempted-write';

const command = vi.hoisted(() => ({ run: vi.fn(), error: { value: null as unknown } }));

vi.mock('@erplora/ui/sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/sdk')>()),
  useCommand: () => ({ ...command, pending: shallowRef(false) }),
}));

const SAID = { id: 'g1', note: 'Friday' };
const lost = () => Promise.reject(new TypeError('Failed to fetch'));
const refused = (code: string) => Promise.reject(new ApiError(409, code, 'Refused.'));
const made = () => Promise.resolve({ id: 'r1' });

function setup() {
  const write = useAttemptedWrite('service.grant.redeem', 'voucher-session');
  const tryIt = async (answer: () => Promise<unknown>) => {
    command.run.mockImplementationOnce(answer);
    return write.run(SAID).catch(() => null);
  };
  const keys = () => command.run.mock.calls.map(([sent]) => (sent as { attempt_key: string }).attempt_key);
  return { write, tryIt, keys };
}

beforeEach(() => {
  command.run.mockReset();
  command.error.value = null;
});

describe('useAttemptedWrite', () => {
  it('sends what it is given with the key of its attempt and hands back what was made', async () => {
    const s = setup();
    expect(await s.tryIt(made)).toEqual({ id: 'r1' });
    expect(command.run.mock.calls).toEqual([[{ ...SAID, attempt_key: expect.stringMatching(/^voucher-session-[0-9a-f-]{36}$/) }]]);
    expect(s.write.lost.value).toBe(false);
  });

  it('says whether the answer was lost: a refusal in the server’s words is an answer', async () => {
    const s = setup();
    await s.tryIt(lost);
    expect(s.write.lost.value).toBe(true);
    await s.tryIt(() => refused('service.grant_no_uses_left'));
    expect(s.write.lost.value).toBe(false);
  });

  it('says that it could not be confirmed in the window’s own words while the answer is lost, and else what the server said', async () => {
    const write = useAttemptedWrite('service.grant.redeem', 'voucher-session', () => 'Not confirmed.');
    command.run.mockImplementationOnce(lost);
    await write.run(SAID).catch(() => null);
    expect(write.error.value?.message).toBe('Not confirmed.');
    const refusal = new ApiError(409, 'service.grant_no_uses_left', 'Refused.');
    command.error.value = refusal;
    command.run.mockImplementationOnce(() => Promise.reject(refusal));
    await write.run(SAID).catch(() => null);
    expect(write.error.value).toBe(refusal);
  });

  it('keeps its attempt until it is made, started again or refused as reused', async () => {
    const s = setup();
    await s.tryIt(lost);
    await s.tryIt(made);
    await s.tryIt(lost);
    command.error.value = new ApiError(0, 'network_error', 'No connection.');
    s.write.start();
    expect([s.write.lost.value, s.write.error.value]).toEqual([false, null]);
    await s.tryIt(() => refused('service.attempt_key_reused'));
    await s.tryIt(lost);
    const [first, retry, next, started, afterReused] = s.keys();
    expect(retry).toBe(first);
    expect(new Set([first, next, started, afterReused]).size).toBe(4);
  });
});
