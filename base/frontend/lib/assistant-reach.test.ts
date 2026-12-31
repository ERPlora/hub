// What the role of the person reaches, as the assistant of the browser hears it: whom it serves and the writes their role
// does not let them run, read each turn; the page shows no card for one of those.
import type { LiveClient } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { roleReach } from './assistant-reach';

const call = vi.fn();
const client = { api: { call } } as unknown as LiveClient;
const TOLD = 'You talk to the «Camarero» of this business.';

beforeEach(() => {
  call.mockReset();
  call.mockResolvedValue({ told: TOLD, denied: ['sale.sale.void'] });
});

describe('what the role reaches', () => {
  it('is read from the server each turn, and says whom the assistant serves', async () => {
    const reach = roleReach();
    expect(await reach.told(client)).toBe(TOLD);
    await reach.told(client);
    expect(call).toHaveBeenCalledTimes(2);
    expect(call).toHaveBeenCalledWith('base.operation.reach', {});
  });

  it('denies the writes the last read named, and no other', async () => {
    const reach = roleReach();
    expect(reach.denies('sale.sale.void')).toBe(false);
    await reach.told(client);
    expect([reach.denies('sale.sale.void'), reach.denies('sale.sale.refund')]).toEqual([true, false]);

    call.mockResolvedValue({ told: TOLD, denied: [] });
    await reach.told(client);
    expect(reach.denies('sale.sale.void')).toBe(false);
  });

  it('says nothing and denies nothing when it cannot be read: the API still refuses what their role does not let them', async () => {
    const reach = roleReach();
    await reach.told(client);
    call.mockRejectedValue(new Error('offline'));
    expect(await reach.told(client)).toBe('');
    expect(reach.denies('sale.sale.void')).toBe(false);
  });
});
