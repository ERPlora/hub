// Every moment on the business's clock, on a device on another one (hub#4296): an owner whose tablet is set to a zone
// thirteen hours away from the business's opens a paid invoice, VeriFactu's events and the Home. «Paid on», «When» and
// «Today» say the business's day and hour, never the device's, on a phone, a tablet and a desktop. What each screen
// should say is written by the page's own Intl with the business's zone, so the browser's spaces and words are the ones
// compared.
// flow: INVOICE-F19 VERIFACTU-F17 BASE-F02
import { type Browser, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { cleanInvoices, issueManualInvoice, openInvoice, readyToInvoice } from './invoice-helpers';
import { login, saveSessionForTheSweep } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { keepVerifactu, pushPhoto, putVerifactuBack } from './verifactu-helpers';

/** Thirteen hours ahead of Madrid: every hour, and most days, differ from the business's. */
const DEVICE = 'Pacific/Kiritimati';

type Written = Intl.DateTimeFormatOptions;
const MOMENT: Written = { dateStyle: 'medium', timeStyle: 'short' };
const TODAY: Written = { weekday: 'long', day: 'numeric', month: 'long' };

let invoice: { id: string; number: string };
let paidAt = '';
let zone = '';

test.beforeAll(async ({ browser }) => {
  keepVerifactu('e2e_zone_moments');
  await pushPhoto('none');
  const context = await readyToInvoice(browser);
  invoice = await issueManualInvoice(context, 'e2e Hora del negocio');
  const paid = await api(context, A, 'POST', '/invoice/invoices/mark_paid', { invoice_id: invoice.id });
  expect(paid.status, JSON.stringify(paid.data)).toBe(200);
  paidAt = (await api<{ paid_at: string | null }>(context, A, 'GET', `/invoice/invoices/detail?invoice_id=${invoice.id}`)).data.paid_at ?? '';
  zone = (await api<{ timezone: string }>(context, A, 'GET', '/business')).data.timezone;
  expect(paidAt).not.toBe('');
  expect(zone).not.toBe('');
  await context.close();
});

test.afterAll(() => {
  cleanInvoices();
  putVerifactuBack();
});

async function onADeviceElsewhere(browser: Browser, next: string, size: { width: number; height: number }) {
  const context = await browser.newContext({ baseURL: A, viewport: size, timezoneId: DEVICE });
  const page = await context.newPage();
  await login(page, A, next);
  await saveSessionForTheSweep(context);
  return { context, page };
}

/** `at` as the page writes it in its own language, on the business's clock and on the device's. */
async function bothClocks(page: Page, at: Date | string, options: Written): Promise<{ business: string; device: string }> {
  return page.evaluate(
    ([iso, timeZone, written]) => {
      const lang = document.documentElement.lang || 'en';
      return {
        business: new Intl.DateTimeFormat(lang, { ...written, timeZone }).format(new Date(iso)),
        device: new Intl.DateTimeFormat(lang, written).format(new Date(iso)),
      };
    },
    [typeof at === 'string' ? at : at.toISOString(), zone, options] as const,
  );
}

for (const size of THREE_SIZES) {
  test(`at ${size.label}: «Paid on», VeriFactu's «When» and «Today» on the business's clock, not the device's`, async ({ browser }) => {
    const { context, page } = await onADeviceElsewhere(browser, '/invoice/invoices', size);
    try {
      await openInvoice(page, invoice);
      const paid = await bothClocks(page, paidAt, MOMENT);
      expect(paid.business).not.toBe(paid.device);
      await expect(shown(page).locator('[data-testid="invoice-document-paid-at"]')).toHaveText(paid.business);

      const events = await api<{ rows: { created_at: string }[] }>(context, A, 'GET', '/verifactu/events?sort=created_at&dir=desc&limit=1');
      expect(events.data.rows.length).toBeGreaterThan(0);
      const when = await bothClocks(page, events.data.rows[0].created_at, MOMENT);
      await page.goto(`${A}/verifactu/events`);
      const rows = shown(page).locator('[data-testid=verifactu-events-row]');
      await expect(rows.filter({ hasText: when.business }).first()).toBeVisible();
      await expect(rows.filter({ hasText: when.device })).toHaveCount(0);

      await page.goto(`${A}/`);
      const today = await bothClocks(page, new Date(), TODAY);
      await expect(shown(page).locator('[data-testid="home-date"]')).toContainText(today.business);
      if (today.business !== today.device) await expect(shown(page).locator('[data-testid="home-date"]')).not.toContainText(today.device);
    } finally {
      await context.close();
    }
  });
}
