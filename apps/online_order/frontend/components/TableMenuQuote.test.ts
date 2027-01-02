// The page of a business whose prices do not carry the VAT (ONLINE_ORDER-F04, F09): the menu's prices come with it
// from the server, and the order's total is the server's, as the till charges it, asked a moment after the order
// changes. While the prices carry the VAT nothing is asked: the order adds up what the menu shows.
import { beforeEach, describe, expect, it } from 'vitest';

import { addDish, MENU, QUOTE, setupPickup } from '../__tests__/menu-page';
import { click, settle } from '../__tests__/mount-online-order';
import { words } from '../__tests__/table-page';
import { QUOTE_DELAY_MS } from '../composables/useOrderQuote';
import type { PublicMenuOut } from '../../../../frontend/generated/operation-types/online_order';

const PICKUP_MENU: PublicMenuOut = { ...MENU, table_number: null, zone_name: null };

async function quoted(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, QUOTE_DELAY_MS + 50));
  await settle();
}

beforeEach(() => sessionStorage.clear());

describe('TableMenu while the prices do not carry the VAT', () => {
  it('asks the server what the order comes to and shows its total on the button and in the order', async () => {
    const s = await setupPickup({ ...PICKUP_MENU, quoted_total: true });
    await addDish(s, 'p1', { more: 1 });
    await quoted();
    expect(s.call).toHaveBeenCalledWith('online_order.public.quote', {
      lines: [{ product_id: 'p1', option_ids: [], quantity: 2, notes: '' }],
    });
    expect(words(s.inDoc('oo-order-view')!)).toContain('€16.50');
    await click(s.inDoc('oo-order-view'));
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€16.50');
    expect(QUOTE.total).toBe(1650);
  });

  it('asks nothing while the prices carry the VAT: the order adds up what the menu shows', async () => {
    const s = await setupPickup(PICKUP_MENU);
    await addDish(s, 'p1', { more: 1 });
    await quoted();
    expect(s.call.mock.calls.map(([name]) => name)).not.toContain('online_order.public.quote');
    expect(words(s.inDoc('oo-order-view')!)).toContain('€15.00');
  });
});
