// What the quote screens say about a quote (INVOICE-F28 to F31): the status a person reads, its colour, the statuses the
// list filters by, and a quote's lines as the form types them again to change it.
import { describe, expect, it } from 'vitest';

import { linesReady, linePayload } from '../components/lines';
import type { QuoteLineOut } from '../../../../frontend/generated/operation-types/invoice';
import { draftLinesOf, QUOTE_STATUS_FILTERS, quoteFilterQuery, quoteStatus, quoteTone } from './quote';

const EUR = { currency: 'EUR', decimals: 2 };
const YEN = { currency: 'JPY', decimals: 0 };

const line = (over: Partial<QuoteLineOut> = {}): QuoteLineOut => ({
  position: 1,
  kind: 'item',
  description: 'Hours of work',
  quantity: '20.000',
  unit_price: '4000.00',
  tax_rate: '21.00',
  base_amount: 80000,
  tax_amount: 16800,
  total_amount: 96800,
  subtotal: null,
  invoiced_quantity: '0.000',
  invoice_tax_rate: null,
  tax_category_key: '',
  product_id: null,
  service_id: null,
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
  it('paints a draft unsent, pending and partly invoiced in progress, expired to look at, accepted and invoiced done and rejected blocked', () => {
    expect(['draft', 'pending', 'expired', 'accepted', 'rejected', 'partially_invoiced', 'invoiced'].map((s) => quoteTone(s as never))).toEqual([
      'neutral',
      'info',
      'warning',
      'success',
      'danger',
      'info',
      'neutral',
    ]);
  });
});

describe('QUOTE_STATUS_FILTERS', () => {
  it('are the statuses the server filters by, the expired ones among them', () => {
    expect(QUOTE_STATUS_FILTERS).toEqual(['draft', 'pending', 'expired', 'accepted', 'rejected', 'partially_invoiced', 'invoiced']);
  });
});

describe('draftLinesOf', () => {
  it('types each line again as a person would, in the page’s language', () => {
    const lines = draftLinesOf([line(), line({ position: 2, description: 'Paint', quantity: '1.500', unit_price: '1250.00', tax_rate: '10.00' })], 'es', EUR);
    expect(lines).toEqual([
      { uid: 1, kind: 'item', description: 'Hours of work', quantity: '20', price: '40,00', taxRate: '21' },
      { uid: 2, kind: 'item', description: 'Paint', quantity: '1,5', price: '12,50', taxRate: '10' },
    ]);
  });

  it('keeps a section and a note where they are, with their description and no figures, and sends them back so', () => {
    const empty = { quantity: '0', unit_price: '0', tax_rate: '0', base_amount: 0, tax_amount: 0, total_amount: 0 };
    const lines = draftLinesOf(
      [line({ kind: 'section', description: 'Kitchen', subtotal: 80000, ...empty }), line({ position: 2 }), line({ position: 3, kind: 'note', description: 'Tiles apart', ...empty })],
      'en',
      EUR,
    );
    expect(lines.map(({ uid, kind, description, quantity, price, taxRate }) => [uid, kind, description, quantity, price, taxRate])).toEqual([
      [1, 'section', 'Kitchen', '', '', ''],
      [2, 'item', 'Hours of work', '20', '40.00', '21'],
      [3, 'note', 'Tiles apart', '', '', ''],
    ]);
    expect(linesReady(lines, 'en')).toBe(true);
    expect(lines.map((typed) => linePayload(typed, 'en', EUR))).toEqual([
      { kind: 'section', description: 'Kitchen' },
      { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' },
      { kind: 'note', description: 'Tiles apart' },
    ]);
  });

  it('never groups thousands, so the form reads back the same amount and quantity', () => {
    const [typed] = draftLinesOf([line({ quantity: '1500.000', unit_price: '123456.00' })], 'es', EUR);
    expect([typed.quantity, typed.price]).toEqual(['1500', '1234,56']);
    expect(linesReady([typed], 'es')).toBe(true);
    expect(linePayload(typed, 'es', EUR)).toEqual({ description: 'Hours of work', quantity: '1500', unit_price: 123456, tax_rate: '21' });
  });

  it('reads back a stored quantity of three decimals in the page’s language, whichever its decimal mark', () => {
    for (const locale of ['es', 'en']) {
      const [typed] = draftLinesOf([line({ quantity: '1.125' })], locale, EUR);
      expect(linePayload(typed, locale, EUR)).toMatchObject({ quantity: '1.125' });
      expect(linesReady([typed], locale)).toBe(true);
    }
  });

  it('writes a price in the decimals of the business’s money', () => {
    const [typed] = draftLinesOf([line({ unit_price: '1200.00' })], 'en', YEN);
    expect(typed.price).toBe('1200');
  });

  it('writes a saved price with every decimal of the business’s money, its trailing zeros too', () => {
    const prices = ['220.00', '4000.00', '200.00', '318.00', '826.45', '826.50'].map((unitPrice) => draftLinesOf([line({ unit_price: unitPrice })], 'es', EUR)[0].price);
    expect(prices).toEqual(['2,20', '40,00', '2,00', '3,18', '8,26', '8,27']);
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
