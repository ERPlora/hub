// INVOICE-F12 (apps/invoice/WORKBOOK.md): a new numbering series shows in the open Series list at once, without
// reloading, whether it was created on this screen or on another device, also when the list was empty. The row has to
// come over the stream the page already had open (its events), not over a new `/api/live`, which brings every result
// again.
import { expect, type Page, test } from '@playwright/test';

import { A, api, login, shown } from './helpers';
import { cleanInvoices, openDialog, snapshotSeries } from './invoice-helpers';
import { liveStreamsSettled, watchLiveStreams } from './live-streams';
import { stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';

const RUN = stamp();
let year: number;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/invoice/series');
  snapshotSeries();
  year = (await api<{ fiscal_year: number }>(context, A, 'GET', '/invoice/numbering/status')).data.fiscal_year;
  const before = await api<{ total: number }>(context, A, 'GET', '/invoice/series?limit=1');
  console.log(`series before the spec: ${before.data.total}`);
  await context.close();
});

test.afterAll(() => {
  cleanInvoices();
});

const rowOf = (page: Page, code: string) =>
  shown(page).locator('[data-testid=invoice-series-row]', { hasText: code }).first();

/** The owner on Series at `size` with its stream open and answered, and every `/api/live` the page opens from then on. */
async function openSeries(page: Page, size = { width: 1440, height: 900 }) {
  await page.setViewportSize(size);
  await login(page, A, '/invoice/series');
  const streams = await watchLiveStreams(page);
  await page.reload();
  await expect(shown(page).locator('[data-testid=invoice-series-add]')).toBeVisible();
  await liveStreamsSettled(streams);
  return streams;
}

async function createOnScreen(page: Page, code: string, name: string): Promise<void> {
  await shown(page).locator('[data-testid=invoice-series-add]').click();
  const form = openDialog(page, 'invoice-series-form');
  await expect(form).toBeVisible();
  await form.locator('[data-testid=invoice-series-code] input').fill(code);
  await form.locator('[data-testid=invoice-series-name] input').fill(name);
  await form.locator('[data-testid=invoice-series-form-submit]').click();
  await expect(form).toBeHidden();
}

test('INVOICE-F12: a series created on this screen shows in the list at once', async ({ page }) => {
  const streams = await openSeries(page);
  const opened = streams.length;
  const code = `E2EL${RUN}`.slice(0, 20);

  await createOnScreen(page, code, `e2e Live ${RUN}`);

  await expect(rowOf(page, code)).toContainText(`e2e Live ${RUN}`, { timeout: 10_000 });
  expect(streams.length, 'the row came over the stream already open').toBe(opened);
});

for (const [index, size] of THREE_SIZES.entries()) {
  test(`INVOICE-F12: the first series of an empty list shows at once at ${size.width}x${size.height}`, async ({ page }) => {
    const prefix = `E2EE${index}${RUN}`.slice(0, 16);
    const streams = await openSeries(page, size);
    await shown(page).locator('[data-testid=invoice-series-search] input').fill(prefix);
    await expect(shown(page).locator('[data-testid=invoice-series-empty]')).toBeVisible();
    await liveStreamsSettled(streams);
    const opened = streams.length;

    await createOnScreen(page, `${prefix}X`, `e2e First ${RUN}`);

    await expect(rowOf(page, `${prefix}X`)).toBeVisible({ timeout: 10_000 });
    await expect(shown(page).locator('[data-testid=invoice-series-empty]')).toBeHidden();
    expect(streams.length, 'the row came over the stream already open').toBe(opened);
  });
}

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
