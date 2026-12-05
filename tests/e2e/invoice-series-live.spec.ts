// INVOICE-F12 (apps/invoice/WORKBOOK.md): a new numbering series shows in the open Series list at once, without
// reloading or searching, whether it was created on this screen or on another device. The row has to come over the
// stream the page already had open (its events), not over a new `/api/live`, which brings every result again.
import { expect, type Page, test } from '@playwright/test';

import { A, api, login, shown } from './helpers';
import { cleanInvoices, openDialog, snapshotSeries } from './invoice-helpers';
import { liveStreamsSettled, watchLiveStreams } from './live-streams';
import { stamp } from './sale-helpers';

const RUN = stamp();
let year: number;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/invoice/series');
  snapshotSeries();
  year = (await api<{ fiscal_year: number }>(context, A, 'GET', '/invoice/numbering/status')).data.fiscal_year;
  await context.close();
});

test.afterAll(() => {
  cleanInvoices();
});

const rowOf = (page: Page, code: string) =>
  shown(page).locator('[data-testid=invoice-series-row]', { hasText: code }).first();

/** The owner on Series with its stream open and answered, and every `/api/live` the page opens from then on. */
async function openSeries(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/series');
  const streams = await watchLiveStreams(page);
  await page.reload();
  await expect(shown(page).locator('[data-testid=invoice-series-add]')).toBeVisible();
  await liveStreamsSettled(streams);
  return streams;
}

test('INVOICE-F12: a series created on this screen shows in the list at once', async ({ page }) => {
  const streams = await openSeries(page);
  const opened = streams.length;
  const code = `E2EL${RUN}`.slice(0, 20);

  await shown(page).locator('[data-testid=invoice-series-add]').click();
  const form = openDialog(page, 'invoice-series-form');
  await expect(form).toBeVisible();
  await form.locator('[data-testid=invoice-series-code] input').fill(code);
  await form.locator('[data-testid=invoice-series-name] input').fill(`e2e Live ${RUN}`);
  await form.locator('[data-testid=invoice-series-form-submit]').click();
  await expect(form).toBeHidden();

  await expect(rowOf(page, code)).toContainText(`e2e Live ${RUN}`, { timeout: 10_000 });
  expect(streams.length, 'the row came over the stream already open').toBe(opened);
});

test('INVOICE-F12: a series created on another device shows in the open list', async ({ page, browser }) => {
  const streams = await openSeries(page);
  const opened = streams.length;
  const code = `E2EM${RUN}`.slice(0, 20);

  const other = await browser.newContext({ baseURL: A });
  await login(await other.newPage(), A, '/invoice/series');
  const created = await api<{ code: string }>(other, A, 'POST', '/invoice/series', {
    code,
    name: `e2e Other ${RUN}`,
    invoice_type: 'F1',
    year,
  });
  expect(created.status).toBe(201);
  await other.close();

  await expect(rowOf(page, code)).toContainText(`e2e Other ${RUN}`, { timeout: 10_000 });
  expect(streams.length, 'the row came over the stream already open').toBe(opened);
});
