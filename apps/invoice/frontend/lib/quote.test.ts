// What the quote screens say about a quote (INVOICE-F28 to F31): the status a person reads, its colour, the statuses the
// list filters by, and a quote's lines as the form types them again to change it.
import { describe, expect, it } from 'vitest';

import { linesReady, linePayload } from '../components/lines';
import type { QuoteLineOut } from '../operations/quotes';
import { draftLinesOf, QUOTE_STATUS_FILTERS, quoteFilterQuery, quoteStatus, quoteTone } from './quote';

const EUR = { currency: 'EUR', decimals: 2 };
const YEN = { currency: 'JPY', decimals: 0 };

const line = (over: Partial<QuoteLineOut> = {}): QuoteLineOut => ({
  position: 1,
  description: 'Hours of work',
  quantity: '20.000',
  unit_price: '4000.00',
  tax_rate: '21.00',
  base_amount: 80000,
  tax_amount: 16800,
  total_amount: 96800,
  ...over,
});

describe('quoteStatus', () => {
  it('says expired for a pending quote past its validity, and its own status otherwise', () => {
    expect(quoteStatus({ status: 'pending', expired: true })).toBe('expired');
    expect(quoteStatus({ status: 'pending', expired: false })).toBe('pending');
    expect(quoteStatus({ status: 'accepted', expired: false })).toBe('accepted');
    expect(quoteStatus({ status: 'invoiced', expired: false })).toBe('invoiced');
  });
});

describe('quoteTone', () => {
  it('paints pending in progress, expired to look at, accepted and invoiced done and rejected blocked', () => {
    expect(['pending', 'expired', 'accepted', 'rejected', 'invoiced'].map((s) => quoteTone(s as never))).toEqual([
      'info',
      'warning',
      'success',
      'danger',
      'neutral',
    ]);
  });
});

describe('QUOTE_STATUS_FILTERS', () => {
  it('are the statuses the server filters by, the expired ones among them', () => {
    expect(QUOTE_STATUS_FILTERS).toEqual(['pending', 'expired', 'accepted', 'rejected', 'invoiced']);
  });
});

describe('draftLinesOf', () => {
  it('types each line again as a person would, in the page’s language', () => {
    const lines = draftLinesOf([line(), line({ position: 2, description: 'Paint', quantity: '1.500', unit_price: '1250.00', tax_rate: '10.00' })], 'es', EUR);
    expect(lines).toEqual([
      { uid: 1, description: 'Hours of work', quantity: '20', price: '40', taxRate: '21' },
      { uid: 2, description: 'Paint', quantity: '1,5', price: '12,5', taxRate: '10' },
    ]);
  });

  it('never groups thousands, so the form reads back the same amount and quantity', () => {
    const [typed] = draftLinesOf([line({ quantity: '1500.000', unit_price: '123456.00' })], 'es', EUR);
    expect([typed.quantity, typed.price]).toEqual(['1500', '1234,56']);
    expect(linesReady([typed])).toBe(true);
    expect(linePayload(typed, EUR)).toEqual({ description: 'Hours of work', quantity: '1500', unit_price: 123456, tax_rate: '21' });
  });

  it('writes a price in the decimals of the business’s money', () => {
    const [typed] = draftLinesOf([line({ unit_price: '1200.00' })], 'en', YEN);
    expect(typed.price).toBe('1200');
  });
});

describe('quoteFilterQuery', () => {
  it('takes the status and the days the table’s funnel holds', () => {
    expect(quoteFilterQuery({ status: 'expired', date_from: '2026-11-01', date_to: '2026-11-30' })).toEqual({
      status: 'expired',
      date_from: '2026-11-01',
      date_to: '2026-11-30',
    });
  });

  it('sends no status the server does not know, and no days when «to» is before «from»', () => {
    expect(quoteFilterQuery({ status: 'paid', date_from: '2026-11-30', date_to: '2026-11-01' })).toEqual({});
    expect(quoteFilterQuery({ date_to: ' 2026-11-30 ' })).toEqual({ date_to: '2026-11-30' });
  });
});
