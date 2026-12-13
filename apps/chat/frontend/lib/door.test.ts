// The chat page's way to base's public door: its own operations, posted under the business's slug. How the door sends
// an input and reads a refusal is base's (`base/frontend/lib/public-door.test.ts`).
import { describe, expect, it } from 'vitest';

import { DOOR_CONFIG as CONFIG, doorDeps as deps, jsonAnswer as json } from '../../../../base/frontend/__tests__/public-door-deps';
import { openDoor, PUBLIC_OPERATIONS } from './door';

describe('the public door of the chat page', () => {
  it('posts every public operation of the page to its address under the business’s slug', async () => {
    const d = deps(json(200, {}));
    const { api } = openDoor(CONFIG, 'salon-aurora', d);
    for (const op of PUBLIC_OPERATIONS) await api.call(op, {} as never);
    expect(d.fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      '/p/salon-aurora/api/chat.public.page',
      '/p/salon-aurora/api/chat.public.conversations',
      '/p/salon-aurora/api/chat.public.messages',
      '/p/salon-aurora/api/chat.public.send',
      '/p/salon-aurora/api/chat.public.open',
      '/p/salon-aurora/api/chat.public.attachment',
      '/p/salon-aurora/api/chat.public.read',
    ]);
  });

  it('sends an email link’s key in the JSON body, never in the address', async () => {
    const d = deps(json(200, { conversation_id: 'c1' }));
    await openDoor(CONFIG, 'salon-aurora', d).api.call('chat.public.open', { key: 'k'.repeat(43) });
    const [url, init] = d.fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/p/salon-aurora/api/chat.public.open');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ key: 'k'.repeat(43) });
  });
});
