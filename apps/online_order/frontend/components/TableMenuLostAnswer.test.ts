// The order whose answer is lost on its way (ONLINE_ORDER-F04, F09, F14), on a phone whose coverage comes and goes: the
// page says it could not confirm it, and «Send order» again is the same attempt, with the same key, which the server
// answers with the order the first one saved. The next order is another attempt.
import { ApiError } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it } from 'vitest';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { addDish, type Answer, MENU, type MenuPage, SENT, setup, setupPickup } from '../__tests__/menu-page';
import { click, ionValue, settle } from '../__tests__/mount-online-order';
import { words } from '../__tests__/table-page';

const UNCONFIRMED = 'We couldn’t confirm whether your order was sent. Sending it again won’t send it twice.';
const REUSED = 'Your order was already sent, as it was before your latest changes. Sending it again sends another order.';

beforeEach(() => sessionStorage.clear());

const keys = (s: MenuPage) =>
  (s.call.mock.calls as unknown as [string, { attempt_key?: string }][])
    .filter(([name]) => name === 'online_order.public.send')
    .map(([, input]) => input.attempt_key);

async function send(s: MenuPage): Promise<void> {
  await click(s.inDoc('oo-order-view'));
  await click(s.inDoc('oo-order-sheet-submit'));
  await settle();
}

/** A bread in the order, sent with the server answering `answers` in turn. */
async function breadSent(...answers: Answer[]): Promise<MenuPage> {
  const s = await setup();
  s.answers['online_order.public.send'] = answers;
  await addDish(s, 'p2');
  await send(s);
  return s;
}

describe('TableMenu when the order’s answer is lost', () => {
  it.each([
    ['no connection', new TypeError('Failed to fetch')],
    ['a cut answer', new ApiError(0, 'network_error', 'offline')],
    ['a gateway’s error', new ApiError(502, 'server_error', 'Bad gateway')],
  ])('says it could not confirm the order after %s, and keeps it to send again', async (_, lost) => {
    const s = await breadSent(lost, SENT);
    expect(words(s.inDoc('oo-order-sheet')!)).toContain(UNCONFIRMED);
    expect(s.inDoc('oo-sent-orders')).toBeNull();
  });

  it('sends it again as the same attempt, and shows the order the server answers', async () => {
    const s = await breadSent(new TypeError('Failed to fetch'), SENT);
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    const [first, again] = keys(s);
    expect(first).toMatch(/^order-[0-9a-f-]{36}$/);
    expect(again).toBe(first);
    expect(s.inDoc('oo-sent-order-order-1')).not.toBeNull();
  });

  it('sends the next order as another attempt', async () => {
    const s = await breadSent(SENT, { ...SENT, id: 'order-2' });
    await addDish(s, 'p2');
    await send(s);
    const [first, next] = keys(s);
    expect(next).toMatch(/^order-/);
    expect(next).not.toBe(first);
  });

  it('says the order was already sent when it changed since, and sends another attempt after', async () => {
    const reused = new ApiError(409, 'online_order.attempt_key_reused', REUSED);
    const s = await breadSent(new TypeError('Failed to fetch'), reused, SENT);
    await click(s.inDoc('oo-order-qty-1-plus'));
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    expect(words(s.inDoc('oo-order-sheet')!)).toContain(REUSED);
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    const [first, changed, another] = keys(s);
    expect(changed).toBe(first);
    expect(another).not.toBe(first);
  });

  it('sends an order ahead for pickup with its attempt’s key too', async () => {
    const s = await setupPickup({ ...MENU, table_number: null, zone_name: null });
    s.answers['online_order.public.send'] = [new TypeError('Failed to fetch'), SENT];
    await addDish(s, 'p2');
    await click(s.inDoc('oo-order-view'));
    await ionValue(s.inDoc('oo-pickup-name'), 'Ana García', 'ionInput');
    await ionValue(s.inDoc('oo-pickup-phone'), '600 111 222', 'ionInput');
    await pick(s.inDoc('oo-pickup-time')!, '13:30');
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    expect(words(s.inDoc('oo-order-sheet')!)).toContain(UNCONFIRMED);
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    const [first, again] = keys(s);
    expect([first, again]).toEqual([expect.stringMatching(/^order-/), first]);
  });
});
