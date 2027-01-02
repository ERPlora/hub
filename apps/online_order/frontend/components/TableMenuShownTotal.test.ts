// The table's page when a price changes while the customer is ordering (ONLINE_ORDER-F04): the order goes with the total
// the page showed, and when the server refuses it for that, the page says so in sight, reads the menu again and shows
// the order valued by the server as it is now, so that the customer sends the total they see.
import { ApiError } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it } from 'vitest';

import { addDish, CODE, MENU, type MenuPage, SENT, setup } from '../__tests__/menu-page';
import { click, ionValue, settle } from '../__tests__/mount-online-order';
import { words } from '../__tests__/table-page';
import { QUOTE_DELAY_MS } from '../composables/useOrderQuote';
import type { PublicMenuOut, PublicQuoteOut } from '../../../../frontend/generated/operation-types/online_order';

const CHANGED = 'A price changed while you were ordering: your order shows it now. Check it and send it again.';
const changed = () => new ApiError(409, 'online_order.shown_changed', CHANGED);
/** The menu once the croquettes cost €9.00. */
const DEARER: PublicMenuOut = {
  ...MENU,
  groups: [{ ...MENU.groups[0], items: [{ ...MENU.groups[0].items[0], price: 900 }] }, MENU.groups[1]],
};
const quote = (total: number): PublicQuoteOut => ({ dishes: total, lines: [total], delivery_fee: 0, total });

beforeEach(() => sessionStorage.clear());

async function quoted(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, QUOTE_DELAY_MS + 50));
  await settle();
}

async function sendFromSheet(s: MenuPage): Promise<void> {
  await click(s.inDoc('oo-order-sheet-submit'));
  await settle();
}

const sentTotals = (s: MenuPage) =>
  (s.call.mock.calls as unknown as [string, { shown_total?: number }][])
    .filter(([name]) => name === 'online_order.public.send')
    .map(([, input]) => input.shown_total);

/** Two croquettes in the order, sent while the business made them dearer. */
async function croquettesMadeDearer(): Promise<MenuPage> {
  const s = await setup();
  await addDish(s, 'p1', { more: 1 });
  s.answers['online_order.public.send'] = [changed(), SENT];
  s.answers['online_order.public.menu'] = [DEARER];
  s.answers['online_order.public.quote'] = [quote(1800)];
  await click(s.inDoc('oo-order-view'));
  await sendFromSheet(s);
  return s;
}

describe('TableMenu when a price changes while the customer orders', () => {
  it('sends the total the order showed', async () => {
    const s = await setup();
    await addDish(s, 'p1', { more: 1 });
    await click(s.inDoc('oo-order-view'));
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€15.00');
    await sendFromSheet(s);
    expect(s.call).toHaveBeenCalledWith('online_order.public.send', {
      code: CODE,
      lines: [{ product_id: 'p1', option_ids: [], quantity: 2, notes: '' }],
      shown_total: 1500,
      attempt_key: expect.stringMatching(/^order-/),
    });
  });

  it('says so in sight and keeps the order, which was not sent', async () => {
    const s = await croquettesMadeDearer();
    expect(words(s.inDoc('oo-order-sheet-error')!)).toContain(CHANGED);
    expect(s.inDoc('oo-order-line-1')).not.toBeNull();
    expect(s.inDoc('oo-sent-order-order-1')).toBeNull();
    await quoted();
  });

  it('reads the menu again and shows the order at what the server values it now', async () => {
    const s = await croquettesMadeDearer();
    await quoted();
    expect(words(s.inDoc('oo-menu-dish-p1')!)).toContain('€9.00');
    expect(s.call).toHaveBeenCalledWith('online_order.public.quote', {
      code: CODE,
      lines: [{ product_id: 'p1', option_ids: [], quantity: 2, notes: '' }],
    });
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€18.00');
    expect(words(s.inDoc('oo-order-line-1')!)).toContain('€18.00');
  });

  it('sends again the total it shows now, and the order goes', async () => {
    const s = await croquettesMadeDearer();
    await quoted();
    await sendFromSheet(s);
    expect(sentTotals(s)).toEqual([1500, 1800]);
    expect(s.inDoc('oo-sent-order-order-1')).not.toBeNull();
  });

  it('keeps asking the server after the order changes, and sends nothing while it works it out', async () => {
    const s = await croquettesMadeDearer();
    await quoted();
    s.answers['online_order.public.quote'] = [quote(2700)];
    await click(s.inDoc('oo-order-qty-1-plus'));
    expect(s.inDoc('oo-order-total-pending')).not.toBeNull();
    expect((s.inDoc('oo-order-sheet-submit') as HTMLButtonElement).disabled).toBe(true);
    await quoted();
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€27.00');
  });

  it('does the same for a set menu whose supplement changed', async () => {
    const s = await setup();
    await click(s.inDoc('oo-menu-combo-m1'));
    await ionValue(s.inDoc('oo-pick-check-c1'), true);
    await click(s.inDoc('oo-menu-sheet-submit'));
    s.answers['online_order.public.send'] = [changed(), SENT];
    s.answers['online_order.public.quote'] = [quote(1570)];
    await click(s.inDoc('oo-order-view'));
    await sendFromSheet(s);
    await quoted();
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€15.70');
    await sendFromSheet(s);
    expect(sentTotals(s)).toEqual([1550, 1570]);
  });

  it('values the order again while the prices do not carry the VAT, and sends the total it shows now', async () => {
    const s = await setup({ ...MENU, quoted_total: true });
    await addDish(s, 'p1', { more: 1 });
    s.answers['online_order.public.quote'] = [quote(1650)];
    await quoted();
    await click(s.inDoc('oo-order-view'));
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€16.50');
    s.answers['online_order.public.send'] = [changed(), SENT];
    s.answers['online_order.public.quote'] = [quote(1980)];
    await sendFromSheet(s);
    await quoted();
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€19.80');
    await sendFromSheet(s);
    expect(sentTotals(s)).toEqual([1650, 1980]);
    expect(s.inDoc('oo-sent-order-order-1')).not.toBeNull();
  });

  it('values the order again at each price that changes, also the second one', async () => {
    const s = await croquettesMadeDearer();
    await quoted();
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€18.00');
    s.answers['online_order.public.send'] = [changed(), SENT];
    s.answers['online_order.public.quote'] = [quote(2000)];
    await sendFromSheet(s);
    await quoted();
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€20.00');
    await sendFromSheet(s);
    expect(sentTotals(s)).toEqual([1500, 1800, 2000]);
  });
});
