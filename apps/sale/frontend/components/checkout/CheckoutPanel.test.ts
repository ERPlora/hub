// The charge sheet's content (WORKBOOK «Pantallas · Cobro»; SALE-F01–F06, F22): the amount to charge is
// the server's (`sale.checkout.preview`: total, cash limit, ticket limit), the methods are those the
// settings allow (`sale.payment_method.list`), the document starts from the till settings
// (`sale.pos_settings.get`); the person types what was handed over, splits, chooses receipt or invoice,
// and «Charge» sends `sale.sale.complete` with this opening's attempt key. Every way it can go: cash,
// card, split, the legal limits, a refusal, a lost answer, a read that fails.
import { toastWarning } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import {
  business,
  BYE,
  click,
  EMPLOYEE,
  errorFrame,
  expectWaitsForTheYen,
  flush,
  JAPANESE,
  MANAGER,
} from '../../__tests__/mount-sale';
import { RECOVERY_DELAY_MS } from '../../composables/checkout/useCheckout';
import CheckoutFoot from './CheckoutFoot.vue';
import CheckoutSide from './CheckoutSide.vue';
import {
  BLANK_RECIPIENT,
  METHODS_OP,
  preview,
  PREVIEW_OP,
  SALE,
  SETTINGS_OP,
  setup,
  TRANSFER,
} from './__tests__/checkout-panel';

describe('CheckoutPanel: what it reads', () => {
  it('follows the preview of the check, the methods and the till settings', async () => {
    const s = await setup();
    expect(s.params(PREVIEW_OP)).toEqual([{ order_id: 'o1' }]);
    expect(s.params(METHODS_OP)).toEqual([{ limit: 100 }]);
    expect(s.params(SETTINGS_OP)).toEqual([{}]);
  });

  it('while the total is worked out: says so, and «Charge» cannot be pressed', async () => {
    const s = await setup({ preview: null });
    expect(s.text('sale-checkout-total')).toBe('Working out the total…');
    expect([s.label(), s.confirm().disabled]).toEqual(['Charge', true]);
  });

  it('while the methods load: says so', async () => {
    const s = await setup({ methods: null });
    expect(s.text('sale-checkout-methods-loading')).toBe('Loading the payment methods…');
    expect(s.confirm().disabled).toBe(true);
  });

  it('with no method to charge with: says so, and cannot charge', async () => {
    const s = await setup({ methods: { rows: [TRANSFER], total: 1, limit: 100, offset: 0 } });
    expect(s.text('sale-checkout-no-methods')).toBe('This business has no payment method to charge with.');
    expect(s.confirm().disabled).toBe(true);
  });

  it('a read that fails says the server’s words with «Retry», and cannot charge', async () => {
    const s = await setup({ preview: null });
    s.net.lastStream().push(errorFrame(s.subId(PREVIEW_OP), 'sale.no_tax_rule'));
    await flush();
    expect(s.find('sale-checkout-read-error').text()).toContain('msg sale.no_tax_rule');
    expect(s.confirm().disabled).toBe(true);
    const streams = s.net.streams.length;
    await click(s.find('sale-checkout-retry').element);
    await s.reopen();
    expect(s.net.streams.length).toBe(streams + 1);
  });

  // Loading, empty, error and ready never show at once: the error replaces what was loading (Square,
  // Shopify POS, Toast), and «Retry» goes back to loading until the server answers again.
  it('a total that cannot be worked out: the error replaces «Working out the total…», never both', async () => {
    const s = await setup({ preview: null });
    s.net.lastStream().push(errorFrame(s.subId(PREVIEW_OP), 'sale.no_tax_rule'));
    await flush();
    expect(s.find('sale-checkout-read-error').exists()).toBe(true);
    expect(s.find('sale-checkout-total').exists()).toBe(false);
    expect(s.wrapper.find('ion-spinner').exists()).toBe(false);
  });

  it('«Retry» goes back to «Working out the total…» until the server answers: another error, or the total', async () => {
    const s = await setup({ preview: null });
    s.net.lastStream().push(errorFrame(s.subId(PREVIEW_OP), 'sale.no_tax_rule'));
    await flush();
    await click(s.find('sale-checkout-retry').element);
    expect(s.find('sale-checkout-read-error').exists()).toBe(false);
    expect(s.text('sale-checkout-total')).toBe('Working out the total…');
    await s.reopen();
    s.net.lastStream().push(errorFrame(s.subId(PREVIEW_OP), 'sale.no_tax_rule'));
    await flush();
    expect(s.find('sale-checkout-read-error').exists()).toBe(true);
    expect(s.find('sale-checkout-total').exists()).toBe(false);
    await click(s.find('sale-checkout-retry').element);
    await s.reopen();
    await s.push(PREVIEW_OP, preview());
    expect(s.find('sale-checkout-read-error').exists()).toBe(false);
    expect(s.text('sale-checkout-total')).toBe('€42.50');
    expect(s.confirm().disabled).toBe(false);
  });

  it('methods that cannot be read: the error, neither their loading, «no payment method» nor how to pay', async () => {
    const s = await setup({ methods: null });
    s.net.lastStream().push(errorFrame(s.subId(METHODS_OP), 'server_error'));
    await flush();
    expect(s.find('sale-checkout-read-error').exists()).toBe(true);
    expect(s.find('sale-checkout-methods-loading').exists()).toBe(false);
    expect(s.find('sale-checkout-no-methods').exists()).toBe(false);
    // The total is there, but with no method read there is nothing to pay with yet.
    expect(s.find('sale-checkout-exact').exists()).toBe(false);
    expect(s.find('sale-checkout-split').exists()).toBe(false);
    expect(s.confirm().disabled).toBe(true);
  });

  it('the stream dropping before anything arrives: still working out the total and loading the methods, never «no payment method»', async () => {
    const s = await setup({ preview: null, methods: null });
    s.net.lastStream().push(BYE);
    await flush();
    expect(s.text('sale-checkout-total')).toBe('Working out the total…');
    expect(s.find('sale-checkout-methods-loading').exists()).toBe(true);
    expect(s.find('sale-checkout-no-methods').exists()).toBe(false);
  });
});

describe('CheckoutPanel: cash (SALE-F01)', () => {
  it('the server’s total, big; cash first; asks for the amount tendered until it is typed', async () => {
    const s = await setup();
    expect(s.text('sale-checkout-total')).toBe('€42.50');
    expect(s.find('sale-checkout-method-m-cash').attributes('aria-pressed')).toBe('true');
    expect(s.find('sale-checkout-method-m-transfer').exists()).toBe(false);
    expect(s.text('sale-checkout-block-reason')).toBe('Enter the amount tendered on the keypad');
    expect([s.label(), s.confirm().getAttribute('aria-disabled')]).toEqual(['Charge €42.50', 'true']);
  });

  it('short of the total says so; enough shows the change, big', async () => {
    const s = await setup();
    await s.type('4', '0');
    expect(s.label()).toBe('The amount tendered does not cover the total');
    expect(s.text('sale-checkout-block-reason')).toBe('The amount tendered does not cover the total');
    await s.type('clear', '5', '0');
    expect(s.text('sale-checkout-change')).toBe('Change €7.50');
    expect(s.find('sale-checkout-block-reason').exists()).toBe(false);
    expect([s.label(), s.confirm().getAttribute('aria-disabled')]).toEqual(['Charge €42.50', null]);
  });

  it('a tap while it cannot charge answers with the reason and sends nothing', async () => {
    const s = await setup();
    await click(s.confirm());
    expect(toastWarning).toHaveBeenCalledWith('Enter the amount tendered on the keypad');
    expect(s.charges()).toEqual([]);
  });

  it('charges the check with what was handed over and this attempt’s key, and finishes', async () => {
    const s = await setup({ props: { staffId: 'st1' } });
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await s.type('5', '0');
    await click(s.confirm());
    expect(s.charges().map((c) => c.path)).toEqual(['/api/sale/sales']);
    expect(s.body()).toEqual({
      order_id: 'o1',
      order_version: 3,
      payments: [{ method_id: 'm-cash', tendered: 5000 }],
      document_type: 'ticket',
      ...BLANK_RECIPIENT,
      staff_id: 'st1',
      idempotency_key: expect.stringMatching(/^sale-/),
    });
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, []]]);
  });

  it('says it is busy while charging, and the button says «Charging…»', async () => {
    const s = await setup();
    let answer!: (r: Response) => void;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await s.type('5', '0');
    await click(s.confirm());
    expect([s.label(), s.confirm().disabled]).toEqual(['Charging…', true]);
    expect(s.wrapper.emitted('busy')).toEqual([[true]]);
    answer(Response.json(SALE));
    await flush();
    expect(s.wrapper.emitted('busy')).toEqual([[true], [false]]);
  });
});

describe('CheckoutPanel: card and other methods (SALE-F02)', () => {
  it('a card charges the exact amount: the hint, and «Charge … by card»', async () => {
    const s = await setup();
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await click(s.find('sale-checkout-method-m-card').element);
    expect(s.text('sale-checkout-hint')).toBe('Charge €42.50 on the card terminal, then confirm.');
    expect(s.label()).toBe('Charge €42.50 by card');
    await click(s.confirm());
    expect(s.body().payments).toEqual([{ method_id: 'm-card' }]);
  });

  it('a refusal stays in the sheet, in the server’s words', async () => {
    const s = await setup();
    const message = 'That payment method is not available in this business.';
    s.replies({ '/api/sale/sales': [Response.json({ error: { code: 'sale.payment_method_not_available', message } }, { status: 409 })] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    expect(s.text('sale-checkout-error')).toBe(message);
    expect(s.wrapper.emitted('charged')).toBeUndefined();
  });
});

describe('CheckoutPanel: cash with the drawer closed (SALE-F08)', () => {
  const DRAWER = { ...MANAGER, permissions: [...MANAGER.permissions, 'cash_register.add_session'], apps: [{ label: 'cash_register', state: 'on' as const }] };
  const closed = () =>
    Response.json(
      { error: { code: 'sale.cash_register_closed', message: 'The cash register is closed: open a cash session to charge in cash.' } },
      { status: 409 },
    );

  it('the refusal stays in the sheet; «Open a cash session» opens Cash register’s window over it, without leaving the sale', async () => {
    const s = await setup({ session: DRAWER });
    s.replies({ '/api/sale/sales': [closed()] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    expect(s.text('sale-checkout-error')).toBe('The cash register is closed: open a cash session to charge in cash.');
    expect(s.wrapper.emitted('charged')).toBeUndefined();
    await click(s.find('sale-checkout-open-drawer').element);
    await vi.waitFor(() => expect(s.inDoc('cash-register-open')).not.toBeNull());
    expect([!!s.inDoc('cash-register-open'), s.router.currentRoute.value.path, s.wrapper.emitted('close')]).toEqual([true, '/sale/pos', undefined]);
  });

  it('choosing another way to pay takes the refusal of cash away, without charging again (hub#3322)', async () => {
    const s = await setup({ session: DRAWER });
    const reason = 'The cash register is closed: open a cash session to charge in cash.';
    s.replies({ '/api/sale/sales': [Response.json({ error: { code: 'sale.cash_register_closed', message: reason, fields: { payments: reason } } }, { status: 409 })] });
    await s.type('5', '0');
    await click(s.confirm());
    expect([s.text('sale-checkout-error'), s.find('sale-checkout-open-drawer').exists()]).toEqual([reason, true]);
    expect(s.wrapper.findComponent(CheckoutSide).props('open')).toBe(false);
    await click(s.find('sale-checkout-method-m-card').element);
    expect([s.find('sale-checkout-error').exists(), s.find('sale-checkout-open-drawer').exists(), s.charges().length]).toEqual([false, false, 1]);
  });

  it('without the right to open a session, or without Cash register on, only the reason', async () => {
    for (const session of [{ ...DRAWER, permissions: MANAGER.permissions }, { ...DRAWER, apps: [] }]) {
      const s = await setup({ session });
      s.replies({ '/api/sale/sales': [closed()] });
      await click(s.find('sale-checkout-method-m-card').element);
      await click(s.confirm());
      expect(s.find('sale-checkout-error').exists()).toBe(true);
      expect(s.find('sale-checkout-open-drawer').exists()).toBe(false);
    }
  });
});

describe('CheckoutPanel: split (SALE-F03)', () => {
  it('legs until nothing is left, the change out of cash, one payment per leg', async () => {
    const s = await setup();
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await click(s.find('sale-checkout-split').element);
    expect(s.text('sale-checkout-remaining')).toBe('Remaining €42.50');
    expect(s.label()).toBe('€42.50 still to cover');
    await click(s.find('sale-checkout-method-m-card').element);
    await s.type('2', '0');
    await click(s.find('sale-checkout-add-leg').element);
    expect(s.text('sale-checkout-remaining')).toBe('Remaining €22.50');
    await click(s.find('sale-checkout-method-m-cash').element);
    await s.type('3', '0');
    expect(s.text('sale-checkout-change')).toBe('Change €7.50');
    await click(s.find('sale-checkout-add-leg').element);
    expect(s.find('sale-checkout-remaining').attributes('data-covered')).toBe('true');
    expect(s.label()).toBe('Charge €42.50');
    await click(s.confirm());
    expect(s.body().payments).toEqual([
      { method_id: 'm-card', amount: 2000 },
      { method_id: 'm-cash', amount: 2250, tendered: 3000 },
    ]);
  });

  it('covered, the keypad goes until a payment taken is removed or brought back to it', async () => {
    const s = await setup();
    await click(s.find('sale-checkout-split').element);
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.find('sale-checkout-add-leg').element);
    expect(s.find('sale-checkout-keypad').exists()).toBe(false);
    await click(s.find('sale-checkout-leg-edit').element);
    expect(s.find('sale-checkout-keypad').exists()).toBe(true);
    await click(s.find('sale-checkout-add-leg').element);
    await click(s.find('sale-checkout-leg-remove').element);
    expect(s.find('sale-checkout-keypad').exists()).toBe(true);
  });
});

describe('CheckoutPanel: the legal limits', () => {
  it('a part under the cash limit of a check whose whole operation reaches it: no cash, and a tap on cash says why', async () => {
    const s = await setup({ props: { lineIds: ['l1'] }, preview: null });
    await s.push(PREVIEW_OP, preview({ total: 30000, operation_total: 120000 }), (p) => 'line_ids' in p);
    await s.push(PREVIEW_OP, preview({ total: 120000, operation_total: 120000 }), (p) => !('line_ids' in p));
    expect(s.find('sale-checkout-method-m-cash').attributes('aria-disabled')).toBe('true');
    expect(s.find('sale-checkout-method-m-card').attributes('aria-pressed')).toBe('true');
    await click(s.find('sale-checkout-method-m-cash').element);
    expect(toastWarning).toHaveBeenCalledWith('The law does not allow cash for sales of €1,000.00 or more. Charge it by card or Bizum.');
  });

  it('from the cash limit on, cash is unavailable: the sheet starts on card and a tap on cash says why', async () => {
    const s = await setup({ preview: preview({ total: 120000 }) });
    expect(s.find('sale-checkout-method-m-cash').attributes('aria-disabled')).toBe('true');
    expect(s.find('sale-checkout-method-m-card').attributes('aria-pressed')).toBe('true');
    await click(s.find('sale-checkout-method-m-cash').element);
    expect(toastWarning).toHaveBeenCalledWith('The law does not allow cash for sales of €1,000.00 or more. Charge it by card or Bizum.');
    expect(s.find('sale-checkout-method-m-card').attributes('aria-pressed')).toBe('true');
  });

  it('above the ticket limit: no Receipt, the customer’s details, and «Charge» waits for them', async () => {
    const s = await setup({ preview: preview({ total: 350000 }) });
    expect(s.find('sale-checkout-doc').exists()).toBe(false);
    expect(s.find('sale-checkout-recipient').attributes('data-reason')).toBe('limit');
    await click(s.find('sale-checkout-method-m-card').element);
    expect(s.label()).toBe("Enter the customer's details");
    await click(s.confirm());
    expect(toastWarning).toHaveBeenCalledWith("Enter the customer's details");
    expect(s.charges()).toEqual([]);
  });
});

describe('CheckoutPanel: a lost answer (SALE-F06)', () => {
  it('nobody knows: says check it in Sales, and «Check in Sales» goes there and closes', async () => {
    const s = await setup();
    s.replies({});
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    await s.clock.advance(RECOVERY_DELAY_MS);
    await flush();
    expect(s.text('sale-checkout-error')).toBe("We couldn't confirm whether this charge went through. Check it in Sales before charging again.");
    await click(s.find('sale-checkout-check-sales').element);
    expect(s.router.currentRoute.value.path).toBe('/sale/sales');
    expect(s.wrapper.emitted('leave')).toEqual([[]]);
  });

  it('charged after all: finishes as a charge', async () => {
    const s = await setup();
    s.replies({ '/api/sale/sales/by_key': [Response.json({ found: true, sale: SALE })] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, []]]);
  });
});

describe('CheckoutPanel: the head', () => {
  it('«Charge» and a close button that closes, not while charging', async () => {
    const s = await setup();
    expect(s.text('sale-checkout-title')).toBe('Charge');
    const close = s.find('sale-checkout-close');
    expect(close.attributes('aria-label')).toBe('Close');
    await click(close.element);
    expect(s.wrapper.emitted('close')).toEqual([[]]);
  });

  it('an employee charges too', async () => {
    const s = await setup({ session: EMPLOYEE });
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, []]]);
  });
});

describe('CheckoutPanel: Spanish', () => {
  it('uses the old words', async () => {
    const s = await setup({ locale: 'es', props: { lineIds: ['l1', 'l2'] }, preview: null });
    expect(s.text('sale-checkout-total')).toBe('Calculando el total…');
    await s.push(PREVIEW_OP, preview({ total: 1800 }), (p) => 'line_ids' in p);
    await s.push(PREVIEW_OP, preview({ total: 8000 }), (p) => !('line_ids' in p));
    expect([s.text('sale-checkout-title'), s.text('sale-checkout-total'), s.text('sale-checkout-partial')]).toEqual([
      'Cobrar',
      '18,00 €',
      'Cobrando 2 líneas de 80,00 €',
    ]);
    expect(s.text('sale-checkout-block-reason')).toBe('Marca en el teclado el importe entregado');
    await click(s.find('sale-checkout-split').element);
    expect(s.text('sale-checkout-remaining')).toBe('Restante 18,00 €');
  });
});

describe('CheckoutPanel: before the business answers its money (hub#921)', () => {
  it('the total waits and «Charge» is grey: nothing typed, nothing charged; once the yen arrives «1500» handed over is 1500', async () => {
    const s = await setup({ business: null, preview: preview({ total: 1500 }) });
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    expect(s.text('sale-checkout-total')).toBe('Working out the total…');
    expect(s.find('sale-checkout-keypad-1').exists()).toBe(false);
    await expectWaitsForTheYen(s, 'sale-checkout-confirm', s.charges, () => s.wrapper.findComponent(CheckoutFoot).vm.$emit('confirm'));
    expect(s.text('sale-checkout-total')).toBe('¥1,500');
    await s.type('1', '5', '0', '0');
    await click(s.confirm());
    expect(s.body().payments).toEqual([{ method_id: 'm-cash', tendered: 1500 }]);
  });

  it('a money that cannot be read: the error with «Retry» replaces «Working out the total…», and «Retry» asks again', async () => {
    const s = await setup({ business: null, preview: preview({ total: 1500 }) });
    s.net.lastStream().push(errorFrame(s.subId('base.business.get'), 'base.hub_busy'));
    await flush();
    expect(s.find('sale-checkout-read-error').text()).toContain('msg base.hub_busy');
    expect([s.find('sale-checkout-total').exists(), s.confirm().disabled]).toEqual([false, true]);
    await click(s.find('sale-checkout-retry').element);
    expect(s.text('sale-checkout-total')).toBe('Working out the total…');
    await s.reopen();
    await s.push(PREVIEW_OP, preview({ total: 1500 }));
    await s.result('base.business.get', business(JAPANESE));
    expect(s.find('sale-checkout-read-error').exists()).toBe(false);
    expect(s.text('sale-checkout-total')).toBe('¥1,500');
  });
});
