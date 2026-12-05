// Routes → pages of the invoice app, and nothing else: menu, permissions and active apps come from the
// server (`base.session.me`). Invoices, Quotes, Series, the Issuer and the revenue report, on the paths of the menu in apps.py, the sheet of
// a new manual invoice, the A4 of an issued invoice, the sheet of a quote, new or saved, and the sheet of the invoice of
// an accepted quote, as their own pages (Back returns to where they were opened from).
// Types only: `main.ts` globs this file eagerly and Vite hoists that glob above the shell's boot hooks.
// Each page is its own chunk (`import()`).
import type { RouteRecordRaw } from 'vue-router';

/** A new quote and a saved one share their sheet. */
const quoteSheet = () => import('./pages/QuoteSheetPage.vue');
/** A new manual invoice and the invoice of an accepted quote share theirs. */
const invoiceSheet = () => import('./pages/InvoiceSheetPage.vue');

const routes: RouteRecordRaw[] = [
  {
    path: '/invoice/invoices',
    component: () => import('./pages/InvoicesPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/invoice/invoices/new',
    component: invoiceSheet,
    meta: { auth: true },
  },
  {
    path: '/invoice/invoices/:id',
    component: () => import('./pages/InvoiceDocumentPage.vue'),
    // Ionic keeps one view per URL and hands it its params once: no reactive route to go stale.
    props: true,
    meta: { auth: true },
  },
  {
    path: '/invoice/quotes',
    component: () => import('./pages/QuotesPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/invoice/quotes/new',
    component: quoteSheet,
    meta: { auth: true },
  },
  {
    path: '/invoice/quotes/:id',
    component: quoteSheet,
    props: true,
    meta: { auth: true },
  },
  {
    path: '/invoice/quotes/:id/invoice',
    component: invoiceSheet,
    props: (route) => ({ quoteId: route.params.id }),
    meta: { auth: true },
  },
  {
    path: '/invoice/series',
    component: () => import('./pages/SeriesPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/invoice/issuer',
    component: () => import('./pages/IssuerPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/invoice/revenue',
    component: () => import('./pages/RevenueReportPage.vue'),
    meta: { auth: true },
  },
  // The page a customer opens with the code on her ticket, without a session; base's public door serves its HTML.
  {
    path: '/p/:slug/invoice/:code',
    component: () => import('./pages/PublicInvoicePage.vue'),
    meta: { auth: false, chrome: false },
  },
];

export default routes;
