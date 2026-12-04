// The invoice app's `routes.ts`: its four sections, the sheet of a new manual invoice, the detail of an invoice, the
// sheet of a quote (a new one and a saved one) and the sheet of the invoice of an accepted quote → their pages, behind a session, and nothing else (main.ts reads the
// default export; menu, permissions and active apps come from the server).
import { describe, expect, it, vi } from 'vitest';

import { menuPaths, routeChecks } from '../../../base/frontend/__tests__/app-routes';
import routes from './routes';

// The pages, stubbed: `routeChecks` checks which one each route loads (app-routes.ts says why).
vi.mock('./pages/InvoicesPage.vue', () => ({ default: { name: 'InvoicesPage' } }));
vi.mock('./pages/InvoiceSheetPage.vue', () => ({ default: { name: 'InvoiceSheetPage' } }));
vi.mock('./pages/InvoiceDocumentPage.vue', () => ({ default: { name: 'InvoiceDocumentPage' } }));
vi.mock('./pages/QuotesPage.vue', () => ({ default: { name: 'QuotesPage' } }));
vi.mock('./pages/QuoteSheetPage.vue', () => ({ default: { name: 'QuoteSheetPage' } }));
vi.mock('./pages/SeriesPage.vue', () => ({ default: { name: 'SeriesPage' } }));
vi.mock('./pages/IssuerPage.vue', () => ({ default: { name: 'IssuerPage' } }));
vi.mock('./pages/RevenueReportPage.vue', () => ({ default: { name: 'RevenueReportPage' } }));
vi.mock('./pages/PublicInvoicePage.vue', () => ({ default: { name: 'PublicInvoicePage' } }));

describe('invoice routes.ts', () => {
  it('maps the invoice pages and the public ticket page without a session or shell chrome', () => {
    expect(routes.map((r) => [r.path, r.meta?.auth, r.meta?.chrome ?? true, r.props ?? false])).toEqual([
      ['/invoice/invoices', true, true, false],
      ['/invoice/invoices/new', true, true, false],
      ['/invoice/invoices/:id', true, true, true],
      ['/invoice/quotes', true, true, false],
      ['/invoice/quotes/new', true, true, false],
      ['/invoice/quotes/:id', true, true, true],
      ['/invoice/quotes/:id/invoice', true, true, expect.any(Function)],
      ['/invoice/series', true, true, false],
      ['/invoice/issuer', true, true, false],
      ['/invoice/revenue', true, true, false],
      ['/p/:slug/invoice/:code', false, false, false],
    ]);
  });

  routeChecks(import.meta.url, routes, ['InvoicesPage', 'InvoiceSheetPage', 'InvoiceDocumentPage', 'QuotesPage', 'QuoteSheetPage', 'QuoteSheetPage', 'InvoiceSheetPage', 'SeriesPage', 'IssuerPage', 'RevenueReportPage', 'PublicInvoicePage']);

  it('the sheet of a quote’s invoice gets the quote from its path', () => {
    const route = routes.find((r) => r.path === '/invoice/quotes/:id/invoice');
    const props = route?.props as (to: { params: Record<string, string> }) => unknown;
    expect(props({ params: { id: 'q1' } })).toEqual({ quoteId: 'q1' });
  });

  it('has a page for every entry of the navigation of apps.py', () => {
    const paths = menuPaths('invoice');
    expect(paths).toEqual(['/invoice/invoices', '/invoice/quotes', '/invoice/series', '/invoice/issuer', '/invoice/revenue']);
    for (const path of paths) expect(routes.some((r) => r.path === path), path).toBe(true);
  });
});
