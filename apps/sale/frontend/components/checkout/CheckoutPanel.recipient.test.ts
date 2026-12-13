// The charge sheet's document and who it is for (SALE-F04, F05): receipt or invoice from the till settings,
// the recipient's details and tax ID, and a business that requires a customer on every sale.
import { describe, expect, it } from 'vitest';

import { click, flush, ionValue } from '../../__tests__/mount-sale';
import CheckoutSide from './CheckoutSide.vue';
import { CUSTOMER, SALE, SETTINGS, setup } from './__tests__/checkout-panel';

describe('CheckoutPanel: the recipient’s tax ID (SALE-F04)', () => {
  it('a tax ID the server refuses is said under its box, with the side open', async () => {
    const s = await setup({ props: { customer: { ...CUSTOMER, customer_country: 'FR', customer_tax_id: 'FR00000000000' } } });
    const message = 'That tax ID is not valid.';
    s.replies({ '/api/sale/sales': [Response.json({ error: { code: 'invalid_field', message, fields: { customer_tax_id: message } } }, { status: 422 })] });
    await click(s.find('sale-checkout-doc-invoice').element);
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    expect(s.text('sale-checkout-recipient-tax-id-error')).toBe(message);
    expect(s.wrapper.emitted('charged')).toBeUndefined();
    await ionValue(s.inDoc('sale-checkout-recipient-tax-id'), 'FR40303265045', 'ionInput');
    expect(s.find('sale-checkout-recipient-tax-id-error').exists()).toBe(false);
  });
});

describe('CheckoutPanel: receipt or invoice (SALE-F04)', () => {
  it('starts on the settings’ default document', async () => {
    const s = await setup({ settings: { ...SETTINGS, default_document_type: 'invoice' } });
    expect(s.find('sale-checkout-doc-invoice').attributes('aria-pressed')).toBe('true');
    expect(s.wrapper.findComponent(CheckoutSide).props('open')).toBe(true);
  });

  it('starts on Invoice when the settings say so and the customer has a tax id, prefilled', async () => {
    const s = await setup({ props: { customer: CUSTOMER }, settings: { ...SETTINGS, auto_invoice_with_tax_id: true } });
    expect(s.find('sale-checkout-doc-invoice').attributes('aria-pressed')).toBe('true');
    expect(s.find('sale-checkout-recipient').attributes('data-done')).toBe('true');
    const plainCustomer = await setup({ props: { customer: { ...CUSTOMER, customer_tax_id: '' } }, settings: { ...SETTINGS, auto_invoice_with_tax_id: true } });
    expect(plainCustomer.find('sale-checkout-doc-ticket').attributes('aria-pressed')).toBe('true');
  });

  it('an invoice waits for the three details, then charges with them and the customer', async () => {
    const s = await setup({ props: { customer: { ...CUSTOMER, customer_tax_id: '' } } });
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.find('sale-checkout-doc-invoice').element);
    expect(s.label()).toBe("Enter the customer's details");
    await ionValue(s.inDoc('sale-checkout-recipient-tax-id'), 'B12345674', 'ionInput');
    expect(s.label()).toBe('Charge €42.50 by card');
    await click(s.confirm());
    expect(s.body()).toMatchObject({
      document_type: 'invoice',
      customer_id: 'c1',
      customer_name: 'Bar Pepe SL',
      customer_tax_id: 'B12345674',
      customer_address: 'Calle Mayor 1, 28001 Madrid, España',
      customer_country: '',
      customer_id_type: '',
    });
  });

  it('a customer from abroad: country and kind of document travel', async () => {
    const s = await setup({ props: { customer: { ...CUSTOMER, customer_country: 'PT', customer_tax_id: 'PT123456789' } } });
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.find('sale-checkout-doc-invoice').element);
    await ionValue(s.inDoc('sale-checkout-recipient-id-type'), '04');
    await click(s.confirm());
    expect(s.body()).toMatchObject({ document_type: 'invoice', customer_country: 'PT', customer_id_type: '04' });
  });

  it('a blocked tap on an invoice opens the details', async () => {
    const s = await setup({ settings: { ...SETTINGS, default_document_type: 'invoice' } });
    s.wrapper.findComponent(CheckoutSide).vm.$emit('update:open', false);
    await flush();
    await click(s.confirm());
    expect(s.wrapper.findComponent(CheckoutSide).props('open')).toBe(true);
  });
});

describe('CheckoutPanel: a business that requires a customer (SALE-F05)', () => {
  it('without one, says so and does not charge', async () => {
    const s = await setup({ settings: { ...SETTINGS, require_customer: true } });
    await click(s.find('sale-checkout-method-m-card').element);
    expect(s.label()).toBe('Customer required');
    expect(s.text('sale-checkout-block-reason')).toBe('This business requires a customer on every sale. Choose one to carry on with the charge.');
  });

  it('in cash, that one reason is the only one on the sheet, and the keys still give the change', async () => {
    const s = await setup({ settings: { ...SETTINGS, require_customer: true } });
    expect(s.wrapper.findAll('[data-testid="sale-checkout-block-reason"]').map((reason) => reason.text())).toEqual([
      'This business requires a customer on every sale. Choose one to carry on with the charge.',
    ]);
    await s.type('5', '0');
    expect(s.text('sale-checkout-change')).toBe('Change €7.50');
  });
});
