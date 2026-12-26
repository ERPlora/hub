// Sell by weight (SALE-F10): while a quantity typed on a line is not saved — it reads two ways («1.250»), or the server
// refused it («0,5325», off the step of its unit) — nothing goes on from the check with the weight from before: not
// «Charge», «Send order» (SALE-F20), «Print bill» (SALE-F21) nor parking it (SALE-F17). The figure stays typed with its
// words under it, and a valid one still goes on with a single tap.
import { QuantityStepper } from '@erplora/ui/components';
import { type SessionMe, toastError } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { click, MANAGER, settle } from '../__tests__/mount-sale';
import { posWithCheck } from '../__tests__/pos-with-check';
import { line, memoryStorage, order, refused } from '../components/pos/__tests__/fixtures';
import DirtyCheckDialog from '../components/pos/DirtyCheckDialog.vue';
import ParkSheet from '../components/pos/ParkSheet.vue';
import PosCart from '../components/pos/PosCart.vue';
import PrebillWindow from '../components/pos/PrebillWindow.vue';
import { CURRENT_CHECK_KEY } from '../composables/pos/useCurrentCheck';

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
const SET_LABEL = '/api/sale/orders/set_label';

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
  const opened = (sheet: typeof PrebillWindow | typeof ParkSheet) => m.wrapper.findComponent(sheet).props('open');
  /** A key of the check tapped right after typing, with nothing in between. */
  async function tap(testid: 'pos-charge' | 'pos-kitchen-send' | 'pos-prebill' | 'pos-park') {
    await click(m.find(testid).element);
    await settle();
  }
  return { ...m, field, posted, checkout, opened, type, tap };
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

/** The keys that open a window over the check: «Print bill» opens the bill; the pause key, «Park check». */
const OPENERS = [
  { key: 'Print bill', testid: 'pos-prebill', window: PrebillWindow },
  { key: 'Park this check', testid: 'pos-park', window: ParkSheet },
] as const;

describe('PosPage: «Print bill» and parking with a quantity typed and not saved', () => {
  it.each(OPENERS)('«1.250» and $key: nothing opens, nothing is parked and the two readings stay', async ({ testid, window }) => {
    const s = await sellingCheese();
    s.type('1.250');
    await s.tap(testid);
    expect([s.opened(window), s.posted(SET_LABEL)]).toEqual([false, []]);
    expect([s.field().value, s.find('pos-qty-doubt').exists()]).toEqual(['1.250', true]);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(UNSAVED, { position: 'top' });
  });

  it.each(OPENERS)('«0,5325», off the step, and $key at once: it waits for the answer and nothing opens', async ({ testid, window }) => {
    const s = await sellingCheese(WITH_KITCHEN, offGrid);
    s.type('0,5325');
    await s.tap(testid);
    expect([s.opened(window), s.find('pos-qty-error').text()]).toEqual([false, OFF_GRID]);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(UNSAVED, { position: 'top' });
  });

  it('a valid weight typed and «Print bill» tapped at once: the weight is saved and the bill opens', async () => {
    const s = await sellingCheese();
    s.type('1,25');
    await s.tap('pos-prebill');
    expect(s.posted(UPDATE_LINE)).toEqual([{ order_id: 'o1', line_id: 'l1', quantity: '1.25' }]);
    expect(s.opened(PrebillWindow)).toBe(true);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('«0,5325» refused and «Park this check» from «Open checks»: the sheet does not open', async () => {
    const s = await sellingCheese(MANAGER, offGrid);
    s.type('0,5325');
    await settle();
    s.wrapper.findComponent(PosCart).vm.$emit('park');
    await settle();
    expect(s.opened(ParkSheet)).toBe(false);
    expect(toastError).toHaveBeenCalledExactlyOnceWith(UNSAVED, { position: 'top' });
  });

  it('«1.250», another check resumed and «Park it and open»: nothing is parked, the check stays and says why', async () => {
    const s = await sellingCheese();
    s.type('1.250');
    s.wrapper.findComponent(PosCart).vm.$emit('resume', { id: 'o2', label: 'Table 2' });
    await settle();
    s.wrapper.findComponent(DirtyCheckDialog).vm.$emit('choose', 'park');
    await settle();
    expect(s.posted(SET_LABEL)).toEqual([]);
    expect(s.wrapper.findComponent(DirtyCheckDialog).props()).toMatchObject({ open: true, error: UNSAVED });
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
    expect(s.field().value).toBe('1.250');
  });

  it('«1.250» typed and the check renamed: only parking waits for the figure, the title is saved', async () => {
    const s = await sellingCheese();
    s.type('1.250');
    s.wrapper.findComponent(PosCart).vm.$emit('rename', 'Ana');
    await settle();
    expect(s.posted(SET_LABEL)).toEqual([{ order_id: 'o1', label: 'Ana' }]);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('a valid weight typed and «Park this check» tapped at once: the weight is saved, then the check is parked', async () => {
    const s = await sellingCheese();
    s.type('1,25');
    await s.tap('pos-park');
    expect(s.opened(ParkSheet)).toBe(true);
    s.wrapper.findComponent(ParkSheet).vm.$emit('park', 'Ana');
    await settle();
    expect(s.posted(UPDATE_LINE)).toEqual([{ order_id: 'o1', line_id: 'l1', quantity: '1.25' }]);
    expect(s.posted(SET_LABEL)).toEqual([{ order_id: 'o1', label: 'Ana' }]);
  });
});
