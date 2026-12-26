// Sell by weight (SALE-F10) and the round to the kitchen (SALE-F20): while a quantity typed on a line is not saved —
// it reads two ways («1.250»), or the server refused it («0,5325», off the step of its unit) — neither «Charge» nor
// «Send order» goes on, or they would go on with the weight from before. The figure stays typed with its words under
// it, and a valid one still goes on with a single tap.
import { QuantityStepper } from '@erplora/ui/components';
import { type SessionMe, toastError } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { click, MANAGER, settle } from '../__tests__/mount-sale';
import { posWithCheck } from '../__tests__/pos-with-check';
import { line, memoryStorage, order, refused } from '../components/pos/__tests__/fixtures';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));

const WITH_KITCHEN: SessionMe = {
  ...MANAGER,
  permissions: [...MANAGER.permissions, 'kitchen.add_ticket'],
  apps: [{ label: 'kitchen', state: 'on' as const }],
};
const CHEESE = line({ id: 'l1', unit: 'kg', quantity: '1.000', pricing_unit: 'kg', unit_price: 1800, line_total: 1800 });
const CHECK = order({ id: 'o1', version: 1, lines: [CHEESE] });
const OFF_GRID = 'La cantidad no encaja con el escalón del producto (0,001 kg).';
const UNSAVED = 'Una cantidad de la cuenta no se ha guardado. Corrígela para seguir.';
const UPDATE_LINE = '/api/sale/orders/update_line';
const KITCHEN_SEND = '/api/kitchen/tickets/send';

/** The till with a check of a kilo of cheese; `quantity` answers the line's write, a check of `kept` kilos or a refusal. */
async function sellingCheese(session: SessionMe = WITH_KITCHEN, quantity: (body: { quantity: string }) => Response = savedAs) {
  const m = await posWithCheck(CHECK, { session, locale: 'es' });
  m.net.onApi((call) => {
    const path = new URL(call.url, 'http://a.localhost').pathname;
    if (path === UPDATE_LINE) return quantity(JSON.parse(String(call.init.body)) as { quantity: string });
    if (path === KITCHEN_SEND) return Response.json({ id: 't1', round_no: 1 });
    return Response.json(CHECK);
  });
  const field = () => m.wrapper.findComponent(QuantityStepper).find('input').element as HTMLInputElement;
  const posted = (path: string) => m.sent().filter((call) => call.path === path).map((call) => call.body);
  const checkout = () => m.wrapper.findComponent({ name: 'CheckoutSheet' }).props('open');
  /** Types `value` and leaves the field the way a tap elsewhere does: `change`, before that tap's own click. */
  function type(value: string) {
    field().value = value;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    field().dispatchEvent(new Event('change', { bubbles: true }));
  }
  /** «Charge» or «Send order» tapped right after typing, with nothing in between. */
  async function tap(testid: 'pos-charge' | 'pos-kitchen-send') {
    await click(m.find(testid).element);
    await settle();
  }
  return { ...m, field, posted, checkout, type, tap };
}

function savedAs(body: { quantity: string }): Response {
  return Response.json(order({ id: 'o1', version: 2, lines: [{ ...CHEESE, quantity: body.quantity }] }));
}

const offGrid = () => refused('sale.quantity_off_grid', OFF_GRID);

describe('PosPage: «Charge» and «Send order» with a quantity typed and not saved', () => {
  it('«1.250» and «Charge»: nothing goes to the kitchen, the charge does not open and the two readings stay', async () => {
    const s = await sellingCheese();
    s.type('1.250');
    await s.tap('pos-charge');
    expect(s.posted(KITCHEN_SEND)).toEqual([]);
    expect(s.posted(UPDATE_LINE)).toEqual([]);
    expect(s.checkout()).toBe(false);
    expect(s.field().value).toBe('1.250');
    expect(s.find('pos-qty-doubt').exists()).toBe(true);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(UNSAVED, { position: 'top' });
  });

  it('«1.250» and «Send order»: nothing goes to the kitchen', async () => {
    const s = await sellingCheese();
    s.type('1.250');
    await s.tap('pos-kitchen-send');
    expect(s.posted(KITCHEN_SEND)).toEqual([]);
    expect(s.field().value).toBe('1.250');
    expect(toastError).toHaveBeenCalledExactlyOnceWith(UNSAVED, { position: 'top' });
  });

  it('«1.250» seen under the field first, then «Charge»: still nothing goes on', async () => {
    const s = await sellingCheese();
    s.type('1.250');
    await settle();
    await s.tap('pos-charge');
    expect([s.posted(KITCHEN_SEND), s.checkout()]).toEqual([[], false]);
  });

  it('without Kitchen, «1.250» and «Charge»: the charge does not open', async () => {
    const s = await sellingCheese(MANAGER);
    s.type('1.250');
    await s.tap('pos-charge');
    expect(s.checkout()).toBe(false);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(UNSAVED, { position: 'top' });
  });

  it('«0,5325», off the step, and «Charge»: refused with the server’s words under the field, nothing sent or charged', async () => {
    const s = await sellingCheese(WITH_KITCHEN, offGrid);
    s.type('0,5325');
    await s.tap('pos-charge');
    expect(s.posted(UPDATE_LINE)).toEqual([{ order_id: 'o1', line_id: 'l1', quantity: '0.5325' }]);
    expect(s.posted(KITCHEN_SEND)).toEqual([]);
    expect(s.checkout()).toBe(false);
    expect(s.field().value).toBe('0,5325');
    expect(s.find('pos-qty-error').text()).toBe(OFF_GRID);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(UNSAVED, { position: 'top' });
  });

  it('«0,5325» and «Send order»: nothing goes to the kitchen', async () => {
    const s = await sellingCheese(WITH_KITCHEN, offGrid);
    s.type('0,5325');
    await s.tap('pos-kitchen-send');
    expect(s.posted(KITCHEN_SEND)).toEqual([]);
    expect(s.find('pos-qty-error').text()).toBe(OFF_GRID);
  });

  it('without Kitchen, «0,5325» and «Charge» at once: the charge waits for the answer and does not open', async () => {
    const s = await sellingCheese(MANAGER, offGrid);
    s.type('0,5325');
    await s.tap('pos-charge');
    expect(s.checkout()).toBe(false);
    expect(s.find('pos-qty-error').text()).toBe(OFF_GRID);
  });

  // The refusal may come back before the tap's own click: what stops the tap is what the field still holds.
  it('«0,5325» refused before «Charge» is tapped: the charge still waits for the quantity', async () => {
    const s = await sellingCheese(MANAGER, offGrid);
    s.type('0,5325');
    await settle();
    expect(toastError).not.toHaveBeenCalled();
    await s.tap('pos-charge');
    expect(s.checkout()).toBe(false);
  });

  it('a valid weight typed and «Charge» tapped at once: the weight is saved, sent and then charged', async () => {
    const s = await sellingCheese();
    s.type('1,25');
    await s.tap('pos-charge');
    expect(s.posted(UPDATE_LINE)).toEqual([{ order_id: 'o1', line_id: 'l1', quantity: '1.25' }]);
    expect(s.posted(KITCHEN_SEND)).toEqual([{ order_id: 'o1', priority: 'normal' }]);
    expect(s.checkout()).toBe(true);
    expect(toastError).not.toHaveBeenCalledWith(UNSAVED, expect.anything());
  });

  it('once the figure is settled, one tap goes on again', async () => {
    const s = await sellingCheese(WITH_KITCHEN, (body) => (body.quantity === '0.5325' ? offGrid() : savedAs(body)));
    s.type('1.250');
    await s.tap('pos-kitchen-send');
    s.type('0,5325');
    await s.tap('pos-kitchen-send');
    expect(s.posted(KITCHEN_SEND)).toEqual([]);
    s.type('1,25');
    await s.tap('pos-kitchen-send');
    expect(s.posted(KITCHEN_SEND)).toEqual([{ order_id: 'o1', priority: 'normal' }]);
    expect(s.find('pos-qty-error').exists()).toBe(false);
  });
});
