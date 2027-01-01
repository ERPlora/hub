import { QuantityStepper } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { useOrderDraft } from '../composables/useOrderDraft';
import { flush, LOIN, mountSalesOrder, productRow, unpricedRow } from '../__tests__/mount-sales-order';
import type { ProductRow } from '../../../../frontend/generated/operation-types/sales_order';
import ProductRows from './ProductRows.vue';

const BEER = productRow({ last_boxes: 10 });
const TONIC = productRow({ product_id: 'p8', name: 'Tónica caja 24 × 20 cl', low_stock: true, stock: '4.000', price: 1482 });
const SQUID = productRow({ product_id: 'p12', name: 'Calamares caja 6 × 1 kg', out_of_stock: true, stock: '0.000' });

async function setup(rows: ProductRow[] = [BEER, TONIC, SQUID, LOIN], locale: 'en' | 'es' = 'es') {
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
      { product_id: 'p1', boxes: 10, discount: null },
      { product_id: 'p17', boxes: 2, discount: null },
    ]);
    expect(s.said('sales-order-product-p1-amount')).toBe('159,60 €');
    expect(s.said('sales-order-product-p17-amount')).toBe('≈ 81,00 €');
    s.stepper(0).vm.$emit('change', '0');
    await flush();
    expect(s.draft.linesIn().map((line) => line.product_id)).toEqual(['p17']);
    expect(s.find('sales-order-product-p1-amount').exists()).toBe(false);
  });

  // A count of boxes has no decimals: «1.000» typed in Spanish is a thousand boxes, never one nor the boxes there were.
  it('takes the boxes typed with the thousands of the page’s language', async () => {
    const s = await setup();
    const field = s.find('sales-order-product-p1-quantity-field').element as HTMLInputElement;
    field.value = '1.000';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(s.draft.linesIn()).toEqual([{ product_id: 'p1', boxes: 1000, discount: null }]);
    expect(s.said('sales-order-product-p1-amount')).toBe('15.960,00 €');
  });

  it('says the price of a box for the boxes put down, once they reach a volume price', async () => {
    const s = await setup();
    s.stepper(0).vm.$emit('change', '12');
    s.draft.reprice([productRow({ price: 1490 })]);
    await flush();
    expect(s.row('p1').text()).toContain('14,90 €');
    expect(s.row('p1').text()).not.toContain('15,96 €');
    expect(s.said('sales-order-product-p1-amount')).toBe('178,80 €');
  });

  it('says the discount of its line next to its price, with the Price lists rule it comes from', async () => {
    const s = await setup();
    s.stepper(1).vm.$emit('change', '6');
    s.draft.reprice([{ ...TONIC, discount: '33.33', rule: 'Compra 2, llévate 1' }]);
    await flush();
    expect(s.row('p8').text()).toContain('14,82 € · −33,33 % · Compra 2, llévate 1');
    expect(s.row('p8').text()).toContain('59,28 €');
    expect(s.row('p1').text()).not.toContain('%');
  });

  it('says what a price for a hundred units is for, also once in the order, and the amount of the share ordered', async () => {
    const screws = productRow({ product_id: 'p9', name: 'Tornillo', price: 350, price_quantity: '100.000' });
    const s = await setup([BEER, screws]);
    expect(s.row('p9').text()).toContain('3,50 € / 100 ud');
    expect(s.row('p1').text()).toContain('15,96 €');
    expect(s.row('p1').text()).not.toContain('/');
    s.stepper(1).vm.$emit('change', '250');
    await flush();
    expect(s.row('p9').text()).toContain('3,50 € / 100 ud');
    expect(s.said('sales-order-product-p9-amount')).toBe('8,75 €');
  });

  it('lists a product without its tax rule without price nor boxes, saying which rule it misses', async () => {
    const reason = '«Rosas» no se puede pedir todavía: ninguna regla fiscal se aplica aquí a su categoría fiscal «Flores». Crea su regla en Impuestos › Reglas.';
    const roses = unpricedRow({ product_id: 'p30', name: 'Rosas', no_tax_rule: reason });
    const s = await setup([BEER, roses]);
    expect(s.said('sales-order-product-p30-no-rule')).toBe(reason);
    expect(s.row('p30').text()).not.toContain('€');
    expect(s.wrapper.findAllComponents(QuantityStepper)).toHaveLength(1);
    expect([s.find('sales-order-product-p1-quantity-field').exists(), s.find('sales-order-product-p30-quantity-field').exists()]).toEqual([true, false]);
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
