// The customer of the check changes on another device while «Charge» is open (SALE-F01): nothing is charged to the one
// before, the sheet says the check changed, shows the new customer's details and charges her on the next press, with
// the payments already taken still there.
import { describe, expect, it } from 'vitest';

import type { CustomerSnapshot } from '../../../../customer/frontend/components/CustomerSearch.vue';
import { click } from '../../__tests__/mount-sale';
import { CUSTOMER, preview, PREVIEW_OP, SALE, setup } from './__tests__/checkout-panel';
import RecipientForm from './RecipientForm.vue';

const MATEO: CustomerSnapshot = {
  customer_id: 'c2',
  customer_name: 'Mateo Gil',
  customer_tax_id: '12345678Z',
  customer_address: 'Calle Luna 3, 28004 Madrid, España',
  customer_country: 'ES',
};
const MESSAGE = 'The check changed while it was being charged. Nothing was charged.';
const changed = () => Response.json({ error: { code: 'sale.order_changed', message: MESSAGE } }, { status: 409 });

type Panel = Awaited<ReturnType<typeof setup>>;

const recipientShown = (s: Panel) => s.wrapper.findComponent(RecipientForm).props('modelValue');
const pressCharge = (s: Panel) => click(s.confirm());

/** The till: it shows the check's customer once asked (`readCustomer`), and the change moved the check's version. */
async function customerChangesTo(s: Panel, customer: CustomerSnapshot | null): Promise<void> {
  await s.wrapper.setProps({
    readCustomer: async () => {
      await s.wrapper.setProps({ customer });
      return true;
    },
  });
  await s.push(PREVIEW_OP, preview({ order_version: 4 }));
}

async function invoiceFor(customer: CustomerSnapshot): Promise<Panel> {
  const s = await setup({ props: { customer } });
  await click(s.find('sale-checkout-doc-invoice').element);
  await click(s.find('sale-checkout-method-m-card').element);
  return s;
}

describe('CheckoutPanel: another device changes the customer of the check', () => {
  it('is refused once, shows the new customer’s details and charges the invoice to her', async () => {
    const s = await invoiceFor(CUSTOMER);
    s.replies({ '/api/sale/sales': [changed(), Response.json(SALE)] });
    await customerChangesTo(s, MATEO);
    await pressCharge(s);
    expect(s.body()).toMatchObject({ order_version: 3, customer_id: 'c1', customer_tax_id: 'B12345674' });
    expect(s.text('sale-checkout-error')).toBe(MESSAGE);
    expect(s.wrapper.emitted('charged')).toBeUndefined();
    expect(recipientShown(s)).toMatchObject({ name: 'Mateo Gil', taxId: '12345678Z', address: MATEO.customer_address });
    await pressCharge(s);
    expect(s.body()).toMatchObject({
      order_version: 4,
      customer_id: 'c2',
      customer_name: 'Mateo Gil',
      customer_tax_id: '12345678Z',
      customer_address: MATEO.customer_address,
      document_type: 'invoice',
    });
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, []]]);
  });

  it('while the new customer cannot be read, no press charges the one before', async () => {
    const s = await invoiceFor(CUSTOMER);
    s.replies({ '/api/sale/sales': [changed(), changed()] });
    await s.wrapper.setProps({ readCustomer: async () => false });
    await s.push(PREVIEW_OP, preview({ order_version: 4 }));
    await pressCharge(s);
    await pressCharge(s);
    expect(s.body().order_version).toBe(3);
    expect(s.wrapper.emitted('charged')).toBeUndefined();
  });

  it('the customer taken off leaves the details blank and charges nobody', async () => {
    const s = await setup({ props: { customer: CUSTOMER } });
    await click(s.find('sale-checkout-doc-ticket').element);
    await click(s.find('sale-checkout-method-m-card').element);
    s.replies({ '/api/sale/sales': [changed(), Response.json(SALE)] });
    await customerChangesTo(s, null);
    await pressCharge(s);
    await pressCharge(s);
    expect(s.body()).toMatchObject({ order_version: 4, customer_name: '', customer_tax_id: '' });
    expect(s.body()).not.toHaveProperty('customer_id');
  });

  it('keeps the payments of a split already taken', async () => {
    const s = await setup({ props: { customer: CUSTOMER } });
    await click(s.find('sale-checkout-doc-ticket').element);
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.find('sale-checkout-split').element);
    await s.type('1', '0');
    await click(s.find('sale-checkout-add-leg').element);
    const before = s.text('sale-checkout-remaining');
    await click(s.find('sale-checkout-add-leg').element);
    s.replies({ '/api/sale/sales': [changed(), Response.json(SALE)] });
    await customerChangesTo(s, MATEO);
    await pressCharge(s);
    const refused = s.body().payments;
    expect(before).toContain('32.50');
    expect(refused).toHaveLength(2);
    await pressCharge(s);
    expect(s.body()).toMatchObject({ customer_id: 'c2', payments: refused });
  });

  it('what was typed for the invoice stays when the check changed in anything but its customer', async () => {
    const s = await setup();
    await click(s.find('sale-checkout-doc-invoice').element);
    const typed = { name: 'Ana', taxId: '12345678Z', address: 'Calle Sol 1', country: 'ES', idType: '' };
    s.wrapper.findComponent(RecipientForm).vm.$emit('update:modelValue', typed);
    await click(s.find('sale-checkout-method-m-card').element);
    s.replies({ '/api/sale/sales': [changed(), Response.json(SALE)] });
    await s.push(PREVIEW_OP, preview({ order_version: 4 }));
    await pressCharge(s);
    await pressCharge(s);
    expect(s.body()).toMatchObject({ order_version: 4, customer_name: 'Ana', customer_tax_id: '12345678Z' });
  });
});
