import { QuantityStepper } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { useOrderDraft } from '../composables/useOrderDraft';
import { CANDLE, flush, LOIN, mountSalesOrder, NO_RULE, productRow } from '../__tests__/mount-sales-order';
import ProductRows from './ProductRows.vue';

const BEER = productRow({ last_boxes: 10 });
const TONIC = productRow({ product_id: 'p8', name: 'Tónica caja 24 × 20 cl', low_stock: true, stock: '4.000', price: 1482 });
const SQUID = productRow({ product_id: 'p12', name: 'Calamares caja 6 × 1 kg', out_of_stock: true, stock: '0.000' });

async function setup(rows = [BEER, TONIC, SQUID, LOIN], locale: 'en' | 'es' = 'es') {
  const draft = useOrderDraft('2026-12-10');
  const m = await mountSalesOrder(ProductRows, { props: { rows, draft }, locale });
  await m.live();
  await flush();
  const row = (id: string) => ({ text: () => m.find(`sales-order-product-${id}`).text().replace(/\s+/g, ' ') });
  const said = (testid: string) => m.find(testid).text().replace(/\s+/g, ' ');
  const stepper = (i: number) => m.wrapper.findAllComponents(QuantityStepper)[i];
  return { ...m, draft, row, said, stepper };
}

describe('ProductRows (SALES_ORDER-F02)', () => {
  it('says each product’s price for the customer, the boxes of last time and its stock', async () => {
    const s = await setup();
    expect(s.row('p1').text()).toContain('15,96 €');
    expect(s.row('p1').text()).toContain('Última vez: 10');
    expect(s.row('p8').text()).toContain('Quedan 4');
    expect(s.row('p12').text()).toContain('Sin stock');
    expect(s.row('p17').text()).toContain('≈ 5 kg/caja · 8,10 €/kg');
  });

  it('puts boxes in the order with − and +, or typed, and paints the line’s amount', async () => {
    const s = await setup();
    s.stepper(0).vm.$emit('change', '10');
    s.stepper(3).vm.$emit('change', '2');
    await flush();
    expect(s.draft.linesIn()).toEqual([
      { product_id: 'p1', boxes: 10, discount: '0' },
      { product_id: 'p17', boxes: 2, discount: '0' },
    ]);
    expect(s.said('sales-order-product-p1-amount')).toBe('159,60 €');
    expect(s.said('sales-order-product-p17-amount')).toBe('≈ 81,00 €');
    s.stepper(0).vm.$emit('change', '0');
    await flush();
    expect(s.draft.linesIn().map((line) => line.product_id)).toEqual(['p17']);
    expect(s.find('sales-order-product-p1-amount').exists()).toBe(false);
  });

  it('says in the place of its price that a product is missing its tax rule', async () => {
    const s = await setup([CANDLE, BEER]);
    expect(s.said('sales-order-product-p20-no-tax-rule')).toBe('Falta su regla de impuestos');
    expect(s.row('p20').text()).not.toContain('€');
    expect(s.find('sales-order-product-p1-no-tax-rule').exists()).toBe(false);
    const english = await setup([CANDLE], 'en');
    expect(english.said('sales-order-product-p20-no-tax-rule')).toBe('Tax rule missing');
  });

  it('does not order a product without its tax rule: it says what is missing until another one is ordered', async () => {
    const s = await setup([CANDLE, BEER]);
    expect(s.find('sales-order-product-p20-refused').exists()).toBe(false);
    s.stepper(0).vm.$emit('change', '1');
    await flush();
    expect(s.draft.linesIn()).toEqual([]);
    expect(s.said('sales-order-product-p20-refused')).toBe(NO_RULE);
    s.stepper(1).vm.$emit('change', '2');
    await flush();
    expect(s.find('sales-order-product-p20-refused').exists()).toBe(false);
    expect(s.draft.linesIn().map((line) => line.product_id)).toEqual(['p1']);
  });

  it('puts back what was typed for a product without its tax rule', async () => {
    const s = await setup([CANDLE]);
    const field = s.find('sales-order-product-p20-quantity-field').element as HTMLInputElement;
    field.value = '12';
    field.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(field.value).toBe('0');
    expect(s.find('sales-order-product-p20-refused').exists()).toBe(true);
  });

  it('takes out the boxes of a product that lost its tax rule once it was in the order', async () => {
    const s = await setup([CANDLE]);
    s.draft.setBoxes({ ...CANDLE, price: 500, tax_rate: '21.00', no_tax_rule: '' }, 2);
    await flush();
    s.stepper(0).vm.$emit('change', '1');
    await flush();
    expect(s.draft.boxesOf('p20')).toBe(1);
    s.stepper(0).vm.$emit('change', '0');
    await flush();
    expect(s.draft.linesIn()).toEqual([]);
    expect(s.find('sales-order-product-p20-refused').exists()).toBe(false);
  });

  it('names its buttons for whoever does not see them', async () => {
    const s = await setup([BEER], 'en');
    expect([s.stepper(0).props('label'), s.stepper(0).props('decreaseLabel'), s.stepper(0).props('increaseLabel')]).toEqual([
      'Quantity of Cerveza rubia caja 24 × 33 cl',
      'One box less: Cerveza rubia caja 24 × 33 cl',
      'One box more: Cerveza rubia caja 24 × 33 cl',
    ]);
  });
});
