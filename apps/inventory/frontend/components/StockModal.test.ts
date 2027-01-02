// The stock dialogs of a product (WORKBOOK «Recepción», «Recuento», INVENTORY-F13/F14/F15):
//   - «Goods receipt — <product>»: «Current stock», «Quantity received», «Unit cost (EUR)» and
//     «Record receipt» (off without a quantity);
//   - «Stock count — <product>»: «Current stock», «Difference» once there is a figure, «Counted stock»
//     (the total, not the difference), «Reason (required)» and «Apply count», with the note of what
//     is missing;
//   - «Write-off — <product>»: the quantity and its reason (waste, breakage, own consumption).
// Quantities in the product's unit and its step; a refusal stays in the dialog under its field.
import type { OperationFormModel } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { formsOfTheScreens } from '../../../../frontend/__tests__/operation-forms';
import {
  expectAmountLeftWaitsForMoney,
  expectSaveWaitsForMoney,
  expectWindowSaysMoneyUnreadable,
} from '../../../../base/frontend/__tests__/save-waits-for-money';
import { itTellsTheCorrectedFieldApart, refusingWindow } from '../../../../base/frontend/__tests__/same-words-refusal';
import type { Business } from '../../../../base/frontend/operations/business';
import { business, errorFrame, flush, mountInventory, ok, POLISH, product, refusal, subId, UNITS } from '../__tests__/mount-inventory';
import StockModal from './StockModal.vue';
import { typeText } from '../__tests__/ionic-controls';

afterEach(() => {
  formsOfTheScreens();
  document.body.innerHTML = '';
});

const RECEPTION = expect.stringMatching(/^stock-reception-[0-9a-f-]{36}$/);
type Control = HTMLElement & { value?: unknown; errorText?: string; disabled?: boolean; label?: string; helperText?: string; maxlength?: number };

async function setup(
  kind: 'receive' | 'count' | 'write_off',
  props: Record<string, unknown> = {},
  locale: 'en' | 'es' = 'en',
  answer?: Business | null,
) {
  const m = await mountInventory(StockModal, {
    props: { open: true, kind, product: product({ stock: '5.000' }), units: UNITS.rows, ...props },
    locale,
    attach: true,
    business: answer,
  });
  const call = await m.live();
  await flush();
  const el = (id: string) => document.querySelector<Control>(`[data-testid="${id}"]`);
  const type = (id: string, value: string) => typeText(el, id, value);
  async function submit() {
    el('inventory-stock-form-submit')!.click();
    await flush();
  }
  async function leave(id: string) {
    el(id)!.dispatchEvent(new CustomEvent('ionBlur'));
    await flush();
  }
  const sent = (path: string) => m.body(m.calls(path).at(-1)!);
  return { ...m, call, el, type, leave, submit, sent };
}

describe('StockModal: goods receipt', () => {
  it('«Goods receipt — Coffee» with the current stock; «Record receipt» marks a missing quantity', async () => {
    const s = await setup('receive');
    expect(s.el('inventory-stock-form')?.getAttribute('aria-label')).toBe('Goods receipt — Coffee');
    expect(s.el('inventory-stock-current')?.textContent).toMatch(/Current stock\s*5/);
    expect([s.el('inventory-stock-qty')?.label, s.el('inventory-stock-cost')?.label]).toEqual(['Quantity received', 'Unit cost (EUR)']);
    expect(s.el('inventory-stock-qty')?.helperText).toBe('In ud, in steps of 1');
    expect(s.el('inventory-stock-form-submit')?.textContent?.trim()).toBe('Record receipt');
    expect(await markedOnPress(s.el('inventory-stock-form-submit'))).toEqual(['items.0.qty']);
    expect(s.el('inventory-stock-qty')?.errorText).toBe('Fill in this field.');
    expect(s.calls('/api/inventory/stock/receive')).toEqual([]);
  });

  it('records it: the quantity exact, the cost in cents (none when empty), and closes', async () => {
    const s = await setup('receive');
    s.net.onApi(() => ok({ rows: [product({ stock: '8.000' })] }));
    await s.type('inventory-stock-qty', '3');
    await s.type('inventory-stock-cost', '0,75');
    await s.submit();
    expect(s.sent('/api/inventory/stock/receive')).toEqual({ items: [{ product_id: 'p1', qty: '3', unit_cost: 75 }], attempt_key: RECEPTION });
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
    const t = await setup('receive');
    t.net.onApi(() => ok({ rows: [product()] }));
    await t.type('inventory-stock-qty', '2,5');
    await t.submit();
    expect(t.sent('/api/inventory/stock/receive')).toEqual({ items: [{ product_id: 'p1', qty: '2.5', unit_cost: null }], attempt_key: RECEPTION });
  });

  it('a unit cost typed and left before the business answers is read in its currency: «150» in yen is 150', async () => {
    const s = await setup('receive', {}, 'en', null);
    await s.type('inventory-stock-qty', '3');
    await s.type('inventory-stock-cost', '150');
    await s.leave('inventory-stock-cost');
    await s.result(s.call, 'base.business.get', business({ currency: 'JPY', currency_decimals: 0 }));
    expect(s.el('inventory-stock-cost')?.value).toBe('150');
    s.net.onApi(() => ok({ rows: [product({ stock: '8.000' })] }));
    await s.submit();
    expect(s.sent('/api/inventory/stock/receive')).toEqual({ items: [{ product_id: 'p1', qty: '3', unit_cost: 150 }], attempt_key: RECEPTION });
  });

  // hub#946 (INVENTORY-F13): the unit cost is read in the business's money, never before it answers: «1500» would be
  // read with two decimals and recorded as 150000 yen. «Record receipt» waits in grey (a submit past it too, and the
  // cost field says nothing meanwhile, also with the yen's symbol), then the cost is 1500 yen.
  it.each(['1500', '¥1500'])('a unit cost «%s» typed before the business answers: «Record receipt» waits in grey, then 1500 yen (hub#946)', async (typed) => {
    const s = await setup('receive', {}, 'en', null);
    s.net.onApi(() => ok({ rows: [product({ stock: '8.000' })] }));
    await s.type('inventory-stock-qty', '3');
    await s.type('inventory-stock-cost', typed);
    const window = {
      wrapper: s.wrapper,
      save: () => s.el('inventory-stock-form-submit'),
      amount: () => s.el('inventory-stock-cost'),
      sent: () => s.calls('/api/inventory/stock/receive'),
      settle: flush,
    };
    await expectSaveWaitsForMoney(window, () => s.result(s.call, 'base.business.get', business({ currency: 'JPY', currency_decimals: 0 })));
    await s.submit();
    expect(s.sent('/api/inventory/stock/receive')).toEqual({ items: [{ product_id: 'p1', qty: '3', unit_cost: 1500 }], attempt_key: RECEPTION });
  });

  // hub#945 (INVENTORY-F13): a unit cost typed with its currency's sign and left before the business answers is neither
  // rewritten nor called «not an amount»; once it answers, it is read in its money.
  it.each([
    ['¥1500', { currency: 'JPY', currency_decimals: 0 }, 1500],
    ['12,50 zł', { currency: 'PLN', currency_decimals: 2 }, 1250],
  ] as const)('a unit cost «%s» left before the business says its currency stays as typed and unmarked, then is read in it (hub#945)', async (typed, money, cents) => {
    const s = await setup('receive', {}, 'en', null);
    await s.type('inventory-stock-qty', '3');
    await expectAmountLeftWaitsForMoney({ amount: () => s.el('inventory-stock-cost'), settle: flush }, typed, () =>
      s.result(s.call, 'base.business.get', business(money)),
    );
    s.net.onApi(() => ok({ rows: [product({ stock: '8.000' })] }));
    await s.submit();
    expect(s.sent('/api/inventory/stock/receive')).toEqual({ items: [{ product_id: 'p1', qty: '3', unit_cost: cents }], attempt_key: RECEPTION });
  });

  // INVENTORY-F13, hub#924: the unit cost is judged in the business's money: a euro one is no złoty amount in Poland.
  it('in Poland a unit cost «13,50 €» says it is not an amount once left, and nothing is recorded', async () => {
    const s = await setup('receive', {}, 'en', business(POLISH));
    await s.type('inventory-stock-qty', '3');
    await s.type('inventory-stock-cost', '13,50 €');
    await s.leave('inventory-stock-cost');
    await s.submit();
    expect([s.el('inventory-stock-cost')?.errorText, s.calls('/api/inventory/stock/receive')]).toEqual(['This is not an amount. Type a figure, for example 12.50.', []]);
  });

  it("a quantity off the unit's step says so under the quantity and stays", async () => {
    const s = await setup('receive', { product: product({ unit: 'kg' }) });
    const message = 'The quantity does not respect the step allowed for this unit: use multiples of 0,001 kg.';
    s.net.onApi(() => refusal(409, 'inventory.off_grid_quantity', message, { 'items.0.qty': message }));
    await s.type('inventory-stock-qty', '0,0005');
    await s.submit();
    expect(s.calls('/api/inventory/stock/receive')).toHaveLength(0);
    expect(s.el('inventory-stock-qty')?.errorText).toBe('This is not a quantity. Type a figure with up to three decimals, for example 2.5.');
    await s.type('inventory-stock-qty', '1,0005');
    await s.type('inventory-stock-qty', '1.250');
    await s.submit();
    expect(s.el('inventory-stock-qty')?.errorText).toBe(message);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });
});

// hub#946 (INVENTORY-F13): if the business's money cannot be read, a receipt says so with «Retry» instead of waiting in
// grey without a word, also when it opens after the read had failed (the page read the money on loading).
describe('StockModal: a business whose money cannot be read (hub#946)', () => {
  it.each([false, true])('a receipt says so with «Retry»; once the yen arrives «Record receipt» lights up (opened after the failure: %s)', async (late) => {
    const props = { open: !late, kind: 'receive', product: product({ stock: '5.000' }), units: UNITS.rows };
    const m = await mountInventory(StockModal, { props, attach: true, business: null });
    await m.live();
    const inDoc = (testid: string) => document.querySelector<HTMLElement & { value?: unknown }>(`[data-testid="${testid}"]`);
    /** «Record receipt» waits for a quantity too: one is typed, so only the money keeps it grey. */
    const typeQuantity = async () => {
      const field = inDoc('inventory-stock-qty')!;
      field.value = '3';
      field.dispatchEvent(new CustomEvent('ionInput', { detail: { value: '3' } }));
      await flush();
    };
    if (!late) await typeQuantity();
    const opens = late
      ? async () => {
          await m.wrapper.setProps({ open: true });
          await flush();
          await typeQuantity();
        }
      : undefined;
    await expectWindowSaysMoneyUnreadable({ ...m, inDoc }, 'inventory-stock-form-submit', () => m.calls('/api/inventory/stock/receive'), opens);
  });

  it.each(['count', 'write_off'] as const)('a %s reads no amount: it neither waits for the money nor says it', async (kind) => {
    const s = await setup(kind, {}, 'en', null);
    await s.type('inventory-stock-qty', '4');
    await s.type('inventory-stock-reason', 'Broken bottle');
    s.net.lastStream().push(errorFrame(subId(s.client, 'base.business.get'), 'base.hub_busy'));
    await flush();
    expect([s.el('inventory-stock-form-submit')?.disabled, s.el('base-money-error')]).toEqual([false, null]);
    s.net.onApi(() => ok(product({ stock: '4.000' })));
    await s.submit();
    expect(s.calls(`/api/inventory/stock/${kind}`)).toHaveLength(1);
  });
});

describe('StockModal: stock count', () => {
  it('marks what is missing, and says the difference against the current stock', async () => {
    const s = await setup('count');
    expect(s.el('inventory-stock-form')?.getAttribute('aria-label')).toBe('Stock count — Coffee');
    expect(await markedOnPress(s.el('inventory-stock-form-submit'))).toEqual(['stock', 'reason']);
    expect(s.el('inventory-stock-diff')).toBeNull();
    await s.type('inventory-stock-qty', '7');
    expect(s.el('inventory-stock-diff')?.textContent).toMatch(/Difference\s*\+2/);
    expect(await markedOnPress(s.el('inventory-stock-form-submit'))).toEqual(['reason']);
    await s.type('inventory-stock-qty', '4,5');
    expect(s.el('inventory-stock-diff')?.textContent).toMatch(/Difference\s*-0\.5/);
  });

  it('applies it with the total counted and the reason', async () => {
    const s = await setup('count');
    s.net.onApi(() => ok(product({ stock: '7.000' })));
    await s.type('inventory-stock-qty', '7');
    await s.type('inventory-stock-reason', ' Monthly count ');
    await s.submit();
    expect(s.sent('/api/inventory/stock/count')).toEqual({ product_id: 'p1', stock: '7', reason: 'Monthly count' });
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('in Spanish a count that reads two ways («1.250») is not applied until it is clear', async () => {
    const s = await setup('count', {}, 'es');
    s.net.onApi(() => ok(product({ stock: '1250.500' })));
    await s.type('inventory-stock-qty', '1.250');
    await s.type('inventory-stock-reason', 'Recuento mensual');
    await s.submit();
    expect(s.calls('/api/inventory/stock/count')).toHaveLength(0);
    expect(s.el('inventory-stock-diff')).toBeNull();
    await s.type('inventory-stock-qty', '1.250,5');
    await s.submit();
    expect(s.sent('/api/inventory/stock/count')).toEqual({ product_id: 'p1', stock: '1250.5', reason: 'Recuento mensual' });
  });

  it('a short reason is refused under the reason', async () => {
    const s = await setup('count');
    s.net.onApi(() => refusal(422, 'invalid_payload', 'Invalid payload', { reason: 'String should have at least 3 characters' }));
    await s.type('inventory-stock-qty', '7');
    await s.type('inventory-stock-reason', 'ab');
    await s.submit();
    expect(s.el('inventory-stock-reason')?.errorText).toBe('String should have at least 3 characters');
  });
});

describe('StockModal: write-off', () => {
  it('writes off the quantity with its reason; not enough stock is said under the quantity', async () => {
    const s = await setup('write_off');
    expect(s.el('inventory-stock-form')?.getAttribute('aria-label')).toBe('Write-off — Coffee');
    const reason = s.el('inventory-stock-reason') as (HTMLElement & { label?: string; helperText?: string }) | null;
    expect([reason?.label, reason?.helperText]).toEqual(['Reason (required)', 'Waste, breakage, own consumption…']);
    expect(s.el('inventory-stock-form-submit')?.textContent?.trim()).toBe('Write off');
    const message = 'There is not enough stock to complete the operation.';
    s.net.onApi(() => refusal(409, 'inventory.insufficient_stock', message, { qty: message }));
    expect(await markedOnPress(s.el('inventory-stock-form-submit'))).toEqual(['qty', 'reason']);
    await s.type('inventory-stock-qty', '9');
    expect(await markedOnPress(s.el('inventory-stock-form-submit'))).toEqual(['reason']);
    await s.type('inventory-stock-reason', 'Broken bottle');
    await s.submit();
    expect(s.sent('/api/inventory/stock/write_off')).toEqual({ product_id: 'p1', qty: '9', reason: 'Broken bottle', attempt_key: expect.stringMatching(/^stock-write-off-[0-9a-f-]{36}$/) });
    expect(s.el('inventory-stock-qty')?.errorText).toBe(message);
  });
});

describe('StockModal: a write-off the server refuses', () => {
  it('an article without stock control: the reason once, under the quantity, the dialog open', async () => {
    const s = await setup('write_off');
    const message = 'This article does not track its stock: there is nothing to write off.';
    s.net.onApi(() => refusal(409, 'inventory.stock_not_tracked', message, { qty: message }));
    await s.type('inventory-stock-qty', '1');
    await s.type('inventory-stock-reason', 'Broken bottle');
    await s.submit();
    expect(s.el('inventory-stock-qty')?.errorText).toBe(message);
    expect(s.el('inventory-stock-form-error')).toBeNull();
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });
});

// INVENTORY-F13/F14/F15, hub#3322: the reason of a refused field goes as soon as that field is corrected, as in every
// other window, and comes back if the next try is refused too.
describe('StockModal: a corrected field loses its refusal (hub#3322)', () => {
  /** A person types in the field: the native `input` bubbles out of it, then Ionic's `ionInput`. */
  async function retype(s: Awaited<ReturnType<typeof setup>>, id: string, value: string) {
    s.el(id)!.dispatchEvent(new Event('input', { bubbles: true }));
    await s.type(id, value);
  }

  it('a quantity off the step: typing a whole one takes its reason and mark away, and a new refusal brings them back', async () => {
    const s = await setup('receive');
    const message = 'The quantity does not respect the step allowed for this unit: use multiples of 1 ud.';
    s.net.onApi(() => refusal(409, 'inventory.off_grid_quantity', message, { 'items.0.qty': message }));
    await s.type('inventory-stock-qty', '1.5');
    await s.submit();
    expect(s.el('inventory-stock-qty')?.errorText).toBe(message);
    await retype(s, 'inventory-stock-qty', '48');
    expect(s.el('inventory-stock-qty')?.errorText ?? '').toBe('');
    expect(s.el('inventory-stock-qty')?.classList.contains('ion-invalid')).toBe(false);
    await s.submit();
    expect(s.el('inventory-stock-qty')?.errorText).toBe(message);
  });

  it('a count’s short reason: writing a longer one takes it away', async () => {
    const s = await setup('count');
    const message = 'Ensure this value has at least 3 characters.';
    s.net.onApi(() => refusal(422, 'invalid_payload', 'Invalid payload', { reason: message }));
    await s.type('inventory-stock-qty', '22');
    await s.type('inventory-stock-reason', 'ok');
    await s.submit();
    expect(s.el('inventory-stock-reason')?.errorText).toBe(message);
    await retype(s, 'inventory-stock-reason', 'Weekly count');
    expect(s.el('inventory-stock-reason')?.errorText ?? '').toBe('');
    expect(s.el('inventory-stock-reason')?.classList.contains('ion-invalid')).toBe(false);
  });

  it('a write-off over the stock: typing a smaller quantity takes «not enough stock» away', async () => {
    const s = await setup('write_off');
    const message = 'There is not enough stock to complete the operation.';
    s.net.onApi(() => refusal(409, 'inventory.insufficient_stock', message, { qty: message }));
    await s.type('inventory-stock-qty', '200');
    await s.type('inventory-stock-reason', 'Breakage');
    await s.submit();
    expect(s.el('inventory-stock-qty')?.errorText).toBe(message);
    await retype(s, 'inventory-stock-qty', '2');
    expect(s.el('inventory-stock-qty')?.errorText ?? '').toBe('');
    expect(s.el('inventory-stock-form-error')).toBeNull();
  });

  // Each field is told apart by its name, the refusal's key, even when the server refuses them with the same words.
  const CASES = {
    receive: { keys: ['items.0.qty', 'items.0.unit_cost'], typed: { 'inventory-stock-qty': '3', 'inventory-stock-cost': '7' } },
    count: { keys: ['stock', 'reason'], typed: { 'inventory-stock-qty': '7', 'inventory-stock-reason': 'Monthly count' } },
    write_off: { keys: ['qty', 'reason'], typed: { 'inventory-stock-qty': '2', 'inventory-stock-reason': 'Breakage' } },
  } as const;
  const FIELD_OF: Record<string, string> = {
    'items.0.qty': 'inventory-stock-qty',
    'items.0.unit_cost': 'inventory-stock-cost',
    stock: 'inventory-stock-qty',
    qty: 'inventory-stock-qty',
    reason: 'inventory-stock-reason',
  };
  describe.each(Object.keys(CASES) as (keyof typeof CASES)[])('%s: fields refused with the same words', (kind) => {
    itTellsTheCorrectedFieldApart(CASES[kind].keys, async (locale, answer) => {
      const s = await setup(kind, {}, locale);
      for (const [id, value] of Object.entries(CASES[kind].typed)) await s.type(id, value);
      return refusingWindow(s, answer, { fieldOf: FIELD_OF, send: s.submit });
    });
  });
});

describe('StockModal', () => {
  it('speaks Spanish', async () => {
    const s = await setup('count', {}, 'es');
    expect(s.el('inventory-stock-form')?.getAttribute('aria-label')).toBe('Recuento — Coffee');
    expect(s.el('inventory-stock-reason')?.label).toBe('Motivo (obligatorio)');
    expect(s.el('inventory-stock-form-submit')?.textContent?.trim()).toBe('Aplicar recuento');
  });
});

describe('StockModal: Android Back with unsaved changes (hub#1031, BASE-F05)', () => {
  it.each(['receive', 'count', 'write_off'] as const)('%s: as opened closes; a change asks; restored as opened closes again', async (kind) => {
    const s = await setup(kind);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.el('inventory-stock-form'),
      change: () => s.type('inventory-stock-qty', '3'),
      restore: () => s.type('inventory-stock-qty', ''),
    });
  });
});

// A count and a write-off read what they require and how long their reason may be from the model of their operation.
describe('StockModal: the rules of a count and of a write-off are their models\'', () => {
  const reason = (said: Record<string, unknown>) => (form: OperationFormModel) => ({
    ...form,
    fields: form.fields.map((field) => (field.name === 'reason' ? { ...field, ...said } : field)),
  });

  it('a count limits its reason and marks what its model requires', async () => {
    formsOfTheScreens({ 'inventory.stock.count': reason({ max_length: 300, required: false, min_length: null }) });
    const s = await setup('count');
    expect(s.el('inventory-stock-reason')?.maxlength).toBe(300);
    expect(await markedOnPress(s.el('inventory-stock-form-submit'))).toEqual(['stock']);
  });

  it('a write-off limits its reason as its own model says', async () => {
    formsOfTheScreens({ 'inventory.stock.write_off': reason({ max_length: 400 }) });
    const s = await setup('write_off');
    expect(s.el('inventory-stock-reason')?.maxlength).toBe(400);
    expect(await markedOnPress(s.el('inventory-stock-form-submit'))).toEqual(['qty', 'reason']);
  });
});
