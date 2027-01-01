import { describe, expect, it } from 'vitest';

import { type DraftLine, totals } from '../lib/totals';
import { flush, mountSalesOrder } from '../__tests__/mount-sales-order';
import OrderBreakdown from './OrderBreakdown.vue';

const beer: DraftLine = { boxes: 10, price: 1596, priceQuantity: '1.000', taxRate: '21.00', discount: '0', weighed: false, boxWeight: null, kilos: null };
const loin: DraftLine = { boxes: 2, price: 810, priceQuantity: '1.000', taxRate: '10.00', discount: '0', weighed: true, boxWeight: '5.000', kilos: null };

async function setup(lines = [beer], locale: 'en' | 'es' = 'es') {
  const m = await mountSalesOrder(OrderBreakdown, { props: { figures: totals(lines) }, locale });
  await m.live();
  await flush();
  const rows = () =>
    m.wrapper.findAll('[data-testid="sales-order-breakdown-row"]').map((row) => `${row.find('dt').text()} ${row.find('dd').text()}`.replace(/\s+/g, ' '));
  return { ...m, rows };
}

describe('OrderBreakdown (SALES_ORDER-F04)', () => {
  it('says the base of each rate, the total without VAT, the VAT of each rate and the total', async () => {
    const s = await setup();
    expect(s.rows()).toEqual(['Base imponible 21 % 159,60 €', 'Total sin IVA 159,60 €', 'IVA 21 % 33,52 €', 'Total 193,12 €']);
    expect(s.find('sales-order-breakdown-estimate').exists()).toBe(false);
  });

  it('marks with «≈» what depends on a line still to weigh, and says how many there are', async () => {
    const s = await setup([beer, loin]);
    expect(s.rows()).toEqual([
      'Base imponible 21 % 159,60 €',
      'Base imponible 10 % ≈ 81,00 €',
      'Total sin IVA ≈ 240,60 €',
      'IVA 21 % 33,52 €',
      'IVA 10 % ≈ 8,10 €',
      'Total ≈ 282,22 €',
    ]);
    expect(s.find('sales-order-breakdown-estimate').text()).toBe('Estimado: 1 línea sin pesar');
  });

  it('says the equivalence surcharge of a rate in a row of its own after its VAT, each to the cent', async () => {
    const hinge: DraftLine = { ...beer, boxes: 20, price: 237, surchargeRate: '5.20' };
    const s = await setup([hinge]);
    expect(s.rows()).toEqual([
      'Base imponible 21 % + 5,2 % 47,40 €',
      'Total sin IVA 47,40 €',
      'IVA 21 % 9,95 €',
      'Recargo de equivalencia 5,2 % 2,46 €',
      'Total 59,81 €',
    ]);
  });

  it('reads in English', async () => {
    const s = await setup([beer], 'en');
    expect(s.rows()[0]).toBe('Taxable base 21% €159.60');
    const hinge = await setup([{ ...beer, boxes: 20, price: 237, surchargeRate: '5.20' }], 'en');
    expect(hinge.rows()[3]).toBe('Equivalence surcharge 5.2% €2.46');
    expect(hinge.rows()[0]).toBe('Taxable base 21% + 5.2% €47.40');
  });
});
