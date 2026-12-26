import { describe, expect, it } from 'vitest';

import { OPERATION_ROUTES } from '../../../../frontend/generated/operation-routes';
import { INVOICE_SHEET, QUOTE_SHEET } from './sheetReads';

const reads = (sheet: typeof QUOTE_SHEET) => [sheet.lineDefaults, sheet.categoryRates, sheet.catalog, sheet.issuer];

describe('sheetReads', () => {
  it('a quote’s sheet reads its lines, its catalog and its issuer with the quotes’ own reads', () => {
    expect(QUOTE_SHEET).toEqual({
      lineDefaults: 'invoice.quote.line_defaults',
      categoryRates: 'invoice.quote.category_rates',
      catalog: 'invoice.quote.catalog',
      issuer: 'invoice.quote.issuer',
      sees: 'invoice.view_quote',
    });
  });

  it('a manual invoice’s sheet reads them with the invoices’ ones', () => {
    expect(INVOICE_SHEET).toEqual({
      lineDefaults: 'invoice.invoice.line_defaults',
      categoryRates: 'invoice.invoice.category_rates',
      catalog: 'invoice.catalog_item.search',
      issuer: 'invoice.issuer.get',
      sees: 'invoice.view_invoice',
    });
  });

  it('every read of either sheet has its route', () => {
    for (const name of [...reads(QUOTE_SHEET), ...reads(INVOICE_SHEET)]) expect(OPERATION_ROUTES).toHaveProperty([name]);
  });
});
