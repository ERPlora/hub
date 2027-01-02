// The breakdown and the totals of an open invoice (INVOICE-F17): one row per tax of the breakdown with its
// base and its amount («VAT 21%», «Equivalence surcharge 5.2%», «Exempt (E1)»…), then «Base», «Taxes» and
// «Total», the server's figures in the page's language.
import { describe, expect, it } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import type { BreakdownOut } from '../../../../frontend/generated/operation-types/invoice';
import InvoiceTotals from './InvoiceTotals.vue';

const entry = (over: Partial<BreakdownOut> = {}): BreakdownOut => ({
  tax: 'vat',
  regime: '01',
  qualification: 'subject',
  exempt_reason: '',
  rate: '21.00',
  surcharge_rate: '0.00',
  base: 2000,
  quota: 420,
  surcharge_quota: 0,
  ...over,
});

const INVOICE = {
  tax_breakdown: [entry({ surcharge_rate: '5.20', surcharge_quota: 104 }), entry({ qualification: 'exempt', exempt_reason: 'E1', rate: '0.00', base: 4000, quota: 0 })],
  base_amount: 6000,
  tax_amount: 524,
  total_amount: 6524,
  withholding_rate: null as string | null,
  withholding_amount: 0,
  payable_amount: 6524,
  currency: 'EUR',
  currency_decimals: 2,
};

async function setup(locale: 'en' | 'es' = 'en', invoice = INVOICE) {
  const m = await mountInvoice(InvoiceTotals, { props: { invoice }, locale });
  const taxes = () =>
    m.wrapper
      .findAll('[data-testid="invoice-detail-tax"]')
      .map((row) => `${plain(row.find('[data-testid="invoice-detail-tax-label"]').text())} = ${plain(row.find('[data-testid="invoice-detail-tax-amount"]').text())}`);
  return { ...m, taxes };
}

describe('InvoiceTotals', () => {
  it('paints each tax of the breakdown with its base, then the totals', async () => {
    const s = await setup();
    expect(s.taxes()).toEqual(['VAT 21% (€20.00) = €4.20', 'Equivalence surcharge 5.2% (€20.00) = €1.04', 'Exempt (E1) (€40.00) = €0.00']);
    expect(plain(s.find('invoice-detail-base').text())).toBe('Base: €60.00');
    expect(plain(s.find('invoice-detail-taxes').text())).toBe('Taxes: €5.24');
    expect(plain(s.find('invoice-detail-total').text())).toBe('Total: €65.24');
  });

  it('says what is withheld and what is left to collect after the total, only if something is', async () => {
    const withheld = { ...INVOICE, withholding_rate: '15.00', withholding_amount: 900, payable_amount: 5624 };
    const s = await setup('en', withheld);
    expect(plain(s.find('invoice-detail-total').text())).toBe('Total: €65.24');
    expect(plain(s.find('invoice-detail-withholding').text())).toBe('IRPF withholding 15%: -€9.00');
    expect(plain(s.find('invoice-detail-payable').text())).toBe('Amount due: €56.24');
    const es = await setup('es', withheld);
    expect(plain(es.find('invoice-detail-withholding').text())).toBe('Retención IRPF 15 %: -9,00 €');
    expect(plain(es.find('invoice-detail-payable').text())).toBe('Total a pagar: 56,24 €');
    const none = await setup();
    expect([none.find('invoice-detail-withholding').exists(), none.find('invoice-detail-payable').exists()]).toEqual([false, false]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect(s.taxes()[0]).toBe('IVA 21 % (20,00 €) = 4,20 €');
    expect(plain(s.find('invoice-detail-taxes').text())).toBe('Impuestos: 5,24 €');
  });

  it('an invoice of a business in Poland is in zlotys (flow business-currency)', async () => {
    const s = await setup('en', { ...INVOICE, currency: 'PLN', currency_decimals: 2 });
    expect(s.taxes()[0]).toMatch(/\(zł [\d.,]+\) = zł [\d.,]+$/);
    expect(plain(s.find('invoice-detail-total').text())).toMatch(/zł 65\.24$/);
  });

  it('adds up a quote, which has no breakdown and withholds nothing', async () => {
    const m = await mountInvoice(InvoiceTotals, { props: { invoice: { base_amount: 80000, tax_amount: 16800, total_amount: 96800, currency: 'EUR', currency_decimals: 2 } } });
    expect(m.wrapper.findAll('[data-testid="invoice-detail-tax"]')).toHaveLength(0);
    expect(plain(m.find('invoice-detail-total').text())).toBe('Total: €968.00');
    expect(m.find('invoice-detail-withholding').exists()).toBe(false);
  });
});
