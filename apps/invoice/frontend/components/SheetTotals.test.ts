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

  it('after the total, what is withheld and what is paid, when the invoice withholds', async () => {
    const m = await mountInvoice(SheetTotals, {
      props: {
        totals: { base: 10000, tax: 2100, total: 12100, rates: [{ rate: '21', base: 10000, tax: 2100 }] },
        money: { currency: 'EUR', decimals: 2 },
        withheld: { label: 'IRPF withholding 15%', amount: -1500, payable: 10600 },
      },
    });
    expect(plain(m.find('sheet-totals-withholding').text())).toMatch(/^IRPF withholding 15%\s*-€15\.00$/);
    expect(plain(m.find('sheet-totals-payable').text())).toMatch(/^Amount due\s*€106\.00$/);
  });

  it('says nothing withheld when the invoice withholds nothing', async () => {
    const m = await mountInvoice(SheetTotals, { props: { totals: { base: 0, tax: 0, total: 0, rates: [] }, withheld: null } });
    expect(m.find('sheet-totals-withholding').exists()).toBe(false);
    expect(m.find('sheet-totals-payable').exists()).toBe(false);
  });
});
