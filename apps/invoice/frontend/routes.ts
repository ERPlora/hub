// Routes → pages of the invoice app, and nothing else: menu, permissions and active apps come from the
// server (`base.session.me`). Invoices, Quotes, Series and the Issuer, on the paths of the menu in apps.py, the sheet of
// a new manual invoice, the A4 of an issued invoice and the sheet of a quote, new or saved, as their own pages (Back
// returns to the list).
// Types only: `main.ts` globs this file eagerly and Vite hoists that glob above the shell's boot hooks.
// Each page is its own chunk (`import()`).
import type { RouteRecordRaw } from 'vue-router';

/** A new quote and a saved one share their sheet. */
const quoteSheet = () => import('./pages/QuoteSheetPage.vue');

const routes: RouteRecordRaw[] = [
  {
    path: '/invoice/invoices',
    component: () => import('./pages/InvoicesPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/invoice/invoices/new',
    component: () => import('./pages/InvoiceSheetPage.vue'),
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
    path: '/invoice/series',
    component: () => import('./pages/SeriesPage.vue'),
    meta: { auth: true },
  },
  {
    path: '/invoice/issuer',
    component: () => import('./pages/IssuerPage.vue'),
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
