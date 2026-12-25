// A write of the drawer whose answer was lost (CASH_REGISTER-F05, F06): said as lost, and tried again as the same
// attempt; once recorded, refused as reused or started again, the next write is another attempt.
import { describe, expect, it } from 'vitest';

import { mountComposable, settle } from '../__tests__/mount-cash-register';
import { useAttemptedWrite } from './useAttemptedWrite';

const CHANGE = { session_id: 's1', type: 'in' as const, amount: 1000, description: 'Change' };
const lost = () => Promise.reject(new TypeError('Failed to fetch'));
const refusal = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });

async function setup() {
  let write!: ReturnType<typeof useAttemptedWrite<'cash_register.movement.add'>>;
  const m = await mountComposable(() => {
    write = useAttemptedWrite('cash_register.movement.add', 'cash-movement');
  });
  await settle();
  const tryIt = async (answer: () => Response | Promise<Response>) => {
    m.net.onApi(answer);
    return write.run(CHANGE).catch(() => null);
  };
  const keys = () => m.sent().map((call) => (call.body as { attempt_key: string }).attempt_key);
  return { m, write, tryIt, keys };
}

describe('useAttemptedWrite', () => {
  it('sends what it is given with the key of its attempt', async () => {
    const s = await setup();
    await s.tryIt(() => Response.json({ key: 'm1' }, { status: 201 }));
    expect(s.m.sent().map((call) => call.body)).toEqual([{ ...CHANGE, attempt_key: expect.stringMatching(/^cash-movement-[0-9a-f-]{36}$/) }]);
    expect(s.write.lost.value).toBe(false);
  });

  it('says whether the answer was lost: a refusal in the server’s words is an answer', async () => {
    const s = await setup();
    await s.tryIt(lost);
    expect(s.write.lost.value).toBe(true);
    await s.tryIt(() => refusal(409, 'cash_register.session_not_open', 'That drawer is closed.'));
    expect([s.write.lost.value, s.write.error.value?.message]).toEqual([false, 'That drawer is closed.']);
  });

  it('keeps its attempt until it is recorded, started again or refused as reused', async () => {
    const s = await setup();
    await s.tryIt(lost);
    await s.tryIt(() => Response.json({ key: 'm1' }, { status: 201 }));
    await s.tryIt(lost);
    s.write.start();
    expect([s.write.lost.value, s.write.error.value]).toEqual([false, null]);
    await s.tryIt(() => refusal(409, 'cash_register.attempt_key_reused', 'Already recorded.'));
    await s.tryIt(lost);
    const [first, retry, next, started, afterReused] = s.keys();
    expect(retry).toBe(first);
    expect(new Set([first, next, started, afterReused]).size).toBe(4);
  });
});
