// INVOICE-F12 (apps/invoice/WORKBOOK.md): the series just created shows in the Series list as the window closes,
// without reloading, also when it is the first one of an empty list, at the three sizes. The row has to come over the
// stream the page already had open (its events), not over a new `/api/live`, which brings every result again.
import { expect, type Page, test } from '@playwright/test';

import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanInvoices, openDialog, snapshotSeries } from './invoice-helpers';
import { decodeSubs, isLiveStream, liveStreamsSettled, watchLiveStreams } from './live-streams';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';

const RUN = stamp();

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/invoice/series');
  snapshotSeries();
  await context.close();
});

test.afterAll(() => {
  cleanInvoices();
});

/** The owner on Series at `size` with its stream open and answered, and every `/api/live` the page opens from then on. */
async function openSeries(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await login(page, A, '/invoice/series');
  const streams = await watchLiveStreams(page);
  await page.reload();
  await expect(shown(page).locator('[data-testid=invoice-series-add]')).toBeVisible();
  await liveStreamsSettled(streams);
  return streams;
}

for (const [index, size] of THREE_SIZES.entries()) {
  test(`INVOICE-F12: the first series of an empty list shows at once at ${size.width}x${size.height}`, async ({ page }) => {
    // A search no series matches yet: the list is empty, as a business that has not made its first sale.
    const prefix = `E2EL${index}${RUN}`.slice(0, 16);
    const code = `${prefix}X`;
    const streams = await openSeries(page, size);
    const searched = page.waitForRequest(
      (request) => isLiveStream(request.url()) && JSON.stringify(decodeSubs(request.url())).includes(prefix),
    );
    await shown(page).locator('[data-testid=invoice-series-search] input').fill(prefix);
    await searched;
    await liveStreamsSettled(streams);
    await expect(shown(page).locator('[data-testid=invoice-series-empty]')).toBeVisible();
    const opened = streams.length;

    await shown(page).locator('[data-testid=invoice-series-add]').click();
    const form = openDialog(page, 'invoice-series-form');
    await expect(form).toBeVisible();
    await form.locator('[data-testid=invoice-series-code] input').fill(code);
    await form.locator('[data-testid=invoice-series-name] input').fill(`e2e First ${RUN}`);
    await form.locator('[data-testid=invoice-series-form-submit]').click();
    await expect(form).toBeHidden();

    // Its name, in the row or under it where it does not fit (a phone).
    await expectInOpenedRow(page, shown(page).locator('[data-testid=invoice-series-row]', { hasText: code }), (opened) =>
      expect(opened.getByText(`e2e First ${RUN}`).first()).toBeVisible(ONE_LOOK),
    );
    await expect(shown(page).locator('[data-testid=invoice-series-empty]')).toBeHidden();
    expect(streams.length, 'the row came over the stream already open').toBe(opened);
  });
}
