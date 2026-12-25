// A card whose answer was lost: said as unknown, and tried again as the same attempt (CUSTOMER-F01, F18).
import { describe, expect, it } from 'vitest';
import { defineComponent } from 'vue';

import { json, mountCustomer, refusal, sent } from '../__tests__/mount-customer';
import { useCustomerCreate } from './useCustomerCreate';

async function setup() {
  let made!: ReturnType<typeof useCustomerCreate>;
  const m = await mountCustomer(
    defineComponent({
      setup() {
        made = useCustomerCreate();
        return () => null;
      },
    }),
  );
  const tryIt = async (answer: () => Response | Promise<Response>) => {
    m.net.onApi(answer);
    return made.create({ name: 'Ana' }).catch(() => null);
  };
  return { made, tryIt, keys: () => m.net.api.map((call) => (sent(call).body as { attempt_key: string }).attempt_key) };
}

const lost = () => Promise.reject(new TypeError('Failed to fetch'));

describe('useCustomerCreate', () => {
  it('says that a lost answer leaves the card unknown, and a refusal in the server’s words', async () => {
    const s = await setup();
    await s.tryIt(lost);
    expect(s.made.error.value?.message).toBe('We couldn’t confirm whether the customer was created. Saving again won’t create them twice.');
    await s.tryIt(() => refusal(403, 'permission_denied', 'Not allowed.'));
    expect(s.made.error.value?.message).toBe('Not allowed.');
  });

  it('keeps its attempt until the card is made, another one starts or the server says it was used', async () => {
    const s = await setup();
    await s.tryIt(lost);
    await s.tryIt(() => json({ id: 'c9', name: 'Ana' }, 201));
    await s.tryIt(lost);
    s.made.start();
    expect(s.made.error.value).toBeNull();
    await s.tryIt(() => refusal(409, 'customer.attempt_key_reused', 'Already created.'));
    await s.tryIt(lost);
    const [first, retry, next, started, afterUsed] = s.keys();
    expect(retry).toBe(first);
    expect(new Set([first, next, started, afterUsed]).size).toBe(4);
  });
});
