// flow: FLOW-F10 FLOW-F11
// Whoever sets up an automation before the business has charged a sale chose «se cobra una venta» and found «Dato» empty
// without a word, while «¿Qué dato?» asked to choose what happens, which was already chosen. Both say that it has not
// happened yet; a last event that could not be read says so, with «Reintentar». The answer of the last event is the
// server's own for an event this business never had, given for the sale. Nothing is saved. At the three sizes.
import { expect, type Page, test } from '@playwright/test';

import { choose, eventsOpenIn, withAppsOn } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const CHARGED = 'sale.sale.completed';
const NOT_YET = 'Lo que arranca esta automatización aún no ha pasado en tu negocio. Cuando pase, podrás elegir aquí sus datos.';

/** A new automation that starts when a sale is charged, with a condition added to «Solo cuando…». */
async function conditionOnASale(page: Page): Promise<void> {
  const editor = await eventsOpenIn(page, 'es', 'Pasa algo');
  await page.locator(`[data-testid="flow-trigger-event-option-${CHARGED}"]`).click();
  await editor.locator('[data-testid=flow-trigger-filter-add]').click();
}

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`an event that has not happened here says so where its data would be, at ${at}`, async ({ browser }) => {
    test.setTimeout(180_000);
    await withAppsOn({ browser, viewport: size, apps: ['flow', 'sale', 'task'], spanish: true }, async (page, context) => {
      const never = await api<{ found: boolean }>(context, A, 'GET', '/flow/events/sample?event=flow.never.happened');
      expect(never.data.found, JSON.stringify(never.data)).toBe(false);
      await page.route('**/api/flow/events/sample?*', (route) => route.fulfill({ json: { ...never.data, event: CHARGED } }));

      await conditionOnASale(page);
      const editor = shown(page);
      await expect(editor.locator('[data-testid=flow-trigger-filter-not-yet]')).toHaveText(NOT_YET);
      await expect(editor.locator('[data-testid=flow-trigger-filter-path-0]')).toHaveClass(/select-disabled/);
      await editor.locator('[data-testid=flow-trigger-filter-not-yet]').scrollIntoViewIfNeeded();
      await capturedFitting(page, `FLOW-F10-not-happened-condition-${at}`, at);

      await editor.locator('[data-testid=flow-trigger-filter-insert-0]').click();
      await expect(page.locator('[data-testid=flow-picker-not-yet]')).toHaveText(NOT_YET);
      await expect(page.locator('[data-testid=flow-picker-none]')).toHaveCount(0);
      await capturedFitting(page, `FLOW-F11-not-happened-picker-${at}`, at);
      await page.locator('[data-testid=flow-picker-close]').click();
      await expect(page.locator('[data-testid=flow-picker-not-yet]')).toBeHidden();

      await choose(page, 'flow-trigger-kind', 'Solo a mano');
      await expect(editor.locator('[data-testid=flow-trigger-filter-not-yet]')).toHaveCount(0);
      await saveSessionForTheSweep(context);
    });
  });
}

test('the last event that could not be read says so, and «Reintentar» reads it again', async ({ browser }) => {
  test.setTimeout(180_000);
  await withAppsOn({ browser, viewport: THREE_SIZES[0], apps: ['flow', 'sale'], spanish: true }, async (page) => {
    let busy = true;
    await page.route('**/api/flow/events/sample?*', (route) =>
      busy
        ? route.fulfill({ status: 503, json: { error: { code: 'base.hub_busy', message: 'El negocio está ocupado.' } } })
        : route.fulfill({ json: { found: true, event: CHARGED, at: null, payload: { total: 150 }, amounts: { 'input.total': '1,50 €' } } }),
    );
    await conditionOnASale(page);
    const editor = shown(page);
    await expect(editor.locator('[data-testid=flow-trigger-filter-error]')).toBeVisible();
    await capturedFitting(page, 'FLOW-F10-last-event-not-read-375x667', '375x667');
    busy = false;
    await editor.locator('[data-testid=flow-trigger-filter-retry]').click();
    await expect(editor.locator('[data-testid=flow-trigger-filter-error]')).toHaveCount(0);
    await choose(page, 'flow-trigger-filter-path-0', 'Total');
    await expect(editor.locator('[data-testid=flow-trigger-filter-path-0]')).toContainText('Total');
  });
});
