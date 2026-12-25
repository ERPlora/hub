// What a sheet reads to be written, by the document it writes: a quote's with the permissions of quotes, a manual
// invoice's with those of invoices, so a role that makes quotes and issues no invoices still gets the rate of a typed
// line, the catalog and the issuer on its quotes (INVOICE-F36, INVOICE-F47).
export interface SheetReads {
  lineDefaults: 'invoice.quote.line_defaults' | 'invoice.invoice.line_defaults';
  catalog: 'invoice.quote.catalog' | 'invoice.catalog_item.search';
  issuer: 'invoice.quote.issuer' | 'invoice.issuer.get';
  /** Who sees the document, and so its issuer. */
  sees: 'invoice.view_quote' | 'invoice.view_invoice';
}

export const QUOTE_SHEET: SheetReads = {
  lineDefaults: 'invoice.quote.line_defaults',
  catalog: 'invoice.quote.catalog',
  issuer: 'invoice.quote.issuer',
  sees: 'invoice.view_quote',
};

export const INVOICE_SHEET: SheetReads = {
  lineDefaults: 'invoice.invoice.line_defaults',
  catalog: 'invoice.catalog_item.search',
  issuer: 'invoice.issuer.get',
  sees: 'invoice.view_invoice',
};
