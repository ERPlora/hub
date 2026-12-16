// The table's page cancelling an order (ONLINE_ORDER-F19): a pending order in «Your orders» can be cancelled from its
// row. Confirmed, it is cancelled and what it had goes back to the order, open to change it and send it again; a
// refusal is said under the orders. The page to order ahead offers no cancelling.
import { ApiError } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it } from 'vitest';

import { addDish, CODE, MENU, setup, setupPickup } from '../__tests__/menu-page';
import { click, settle } from '../__tests__/mount-online-order';
import { CROQUETTES_SENT, words } from '../__tests__/table-page';

beforeEach(() => sessionStorage.clear());

/** «Cancel this order?» on screen, answered with «Cancel order». */
async function confirmCancelling(): Promise<void> {
  const asked = [...document.querySelectorAll<HTMLElement>('[data-stub="ion-modal"]')].filter(
    (modal) => modal.getAttribute('aria-label') === 'Cancel this order?' && modal.querySelector(':scope > .ion-delegate-host'),
  );
  expect(asked, '«Cancel this order?» is on screen').toHaveLength(1);
  asked[0]!.querySelector<HTMLElement>('.ep-form-modal__submit')!.click();
  await settle();
}

async function sentBread() {
  const s = await setup();
  await addDish(s, 'p2', { more: 1, note: 'Toasted' });
  await click(s.inDoc('oo-order-view'));
  await click(s.inDoc('oo-order-sheet-submit'));
  await settle();
  return s;
}

describe('TableMenu, cancelling an order', () => {
  it('puts what a cancelled order had back in the order, open to change it and send it again', async () => {
    const s = await sentBread();
    expect(s.inDoc('oo-order-view')).toBeNull();
    s.answers['online_order.public.cancel'] = [{ id: 'order-1', status: 'cancelled' }];
    s.answers['online_order.public.orders'] = [{ orders: [{ ...CROQUETTES_SENT, status: 'cancelled' }] }];
    await click(s.inDoc('oo-sent-cancel-order-1'));
    await settle();
    await confirmCancelling();
    expect(s.call).toHaveBeenCalledWith('online_order.public.cancel', { code: CODE, id: 'order-1' });
    expect(s.inDoc('oo-sent-order-order-1')!.getAttribute('data-status')).toBe('cancelled');
    expect(words(s.inDoc('oo-order-view')!)).toBe('View order (2) · €2.40');
    const sheet = words(s.inDoc('oo-order-sheet')!);
    expect(sheet).toContain('Bread');
    expect(sheet).toContain('Toasted');
  });

  it('says under the orders why it could not cancel one, and leaves the order as it was', async () => {
    const s = await sentBread();
    const decided = 'This order has already been decided.';
    s.answers['online_order.public.cancel'] = [new ApiError(409, 'online_order.order_decided', decided)];
    await click(s.inDoc('oo-sent-cancel-order-1'));
    await settle();
    await confirmCancelling();
    expect(words(s.inDoc('oo-sent-cancel-error')!)).toBe(decided);
    expect(s.inDoc('oo-order-view')).toBeNull();
  });

  it('offers no cancelling on the page to order ahead', async () => {
    sessionStorage.setItem('online_order.sent.pickup', JSON.stringify(['order-1']));
    const s = await setupPickup({ ...MENU, table_number: null, zone_name: null });
    await settle();
    expect(s.inDoc('oo-sent-order-order-1')).not.toBeNull();
    expect(s.inDoc('oo-sent-cancel-order-1')).toBeNull();
  });
});
