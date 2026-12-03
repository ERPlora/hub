import { describe, expect, it } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import SheetTotals from './SheetTotals.vue';

describe('SheetTotals', () => {
  it('says the base, each rate’s tax on its base, and the total, as the paper prints them', async () => {
    const m = await mountInvoice(SheetTotals, {
      props: {
        totals: { base: 117000, tax: 24570, total: 141570, rates: [{ rate: '21', base: 117000, tax: 24570 }] },
        money: { currency: 'EUR', decimals: 2 },
        tax: 'vat',
      },
    });
    const text = (testid: string) => m.find(testid).findAll('td').map((cell) => plain(cell.text()).replace(/\s+/g, ' ')).join(' | ');
    expect(text('sheet-totals-base')).toBe('Tax base | €1,170.00');
    expect(text('sheet-totals-rate')).toBe('VAT 21% (€1,170.00) | €245.70');
    expect(text('sheet-totals-total')).toBe('Total | €1,415.70');
  });
});
