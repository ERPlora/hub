// The chat page's way to base's public door: its own operations, posted under the slug of the business the page's HTML
// names (its address, `/chat`, names none), and the look of the business's published website the HTML carries. How the
// door sends an input and reads a refusal is base's (`base/frontend/lib/public-door.test.ts`).
import { describe, expect, it } from 'vitest';

import {
  DOOR_CONFIG as CONFIG,
  doorDeps as deps,
  doorDocument,
  jsonAnswer as json,
} from '../../../../base/frontend/__tests__/public-door-deps';
import { LOOK } from '../../../../base/frontend/__tests__/public-look';
import { openDoor, PUBLIC_OPERATIONS } from './door';

const PAGE = doorDocument(JSON.stringify({ slug: 'salon-aurora', currency: 'EUR', currency_decimals: 2 }));

describe('the public door of the chat page', () => {
  it('posts every public operation of the page to its address under the slug the page’s HTML names', async () => {
    const d = deps(json(200, {}), PAGE);
    const door = openDoor(CONFIG, d);
    expect(door.slug).toBe('salon-aurora');
    for (const op of PUBLIC_OPERATIONS) await door.api.call(op, {} as never);
    expect(d.fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      '/p/salon-aurora/api/chat.public.page',
      '/p/salon-aurora/api/chat.public.messages',
      '/p/salon-aurora/api/chat.public.send',
      '/p/salon-aurora/api/chat.public.attachment',
      '/p/salon-aurora/api/chat.public.confirm',
      '/p/salon-aurora/api/chat.public.set_emails',
    ]);
  });

  it('sends the conversation’s key in the JSON body, never in the address', async () => {
    const d = deps(json(200, { messages: [], has_more: false }), PAGE);
    await openDoor(CONFIG, d).api.call('chat.public.messages', { key: 'k'.repeat(43) });
    const [url, init] = d.fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/p/salon-aurora/api/chat.public.messages');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ key: 'k'.repeat(43) });
  });

  it('hands the page the look of the business’s published website, none without one', () => {
    const published = doorDocument(JSON.stringify({ slug: 'salon-aurora', currency: 'EUR', currency_decimals: 2, look: LOOK }));
    expect(openDoor(CONFIG, deps(json(200, {}), published)).look).toEqual(LOOK);
    expect(openDoor(CONFIG, deps(json(200, {}), PAGE)).look).toBeNull();
  });
});
