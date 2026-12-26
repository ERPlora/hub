// flow: FLOW-F11 SALE-F30
// hub#4815: «Which data?» showed who voided the last sale as the code of their erplora.com account («Voided by
// e.g. saas:01a2b152-…») and the working day of the last charge as it is kept («e.g. 2026-12-26»). Who voided it is
// said by their name and the day as the question says it, in Spanish and in English and at the three sizes; nothing
// on the list is an internal code. Nothing is saved.
import { expect, type Page, test } from '@playwright/test';

import { VIEWPORTS } from './assistant-card-helpers';
import { capture } from './captures';
import { expectInWords, newAutomationIn, whichDataOfATaskWhen } from './flow-helpers';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { hostPage } from './login';
import { horizontalOverflow } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

const RUN = Date.now();
const LANGUAGES = [
  { code: 'es', happens: 'Pasa algo', example: 'p. ej.' },
  { code: 'en', happens: 'Something happens', example: 'e.g.' },
];

/** The example beside `datum` in the open «Which data?». */
const exampleOf = (page: Page, datum: string) => page.locator(`[data-testid="flow-picker-input.${datum}"] ion-note`);

test('FLOW-F11: who voided the last sale is said by their name and its working day as the question says it', async ({ browser }) => {
  const { context, page } = await hostPage(browser, A, { next: '/', viewport: VIEWPORTS[2] });
  try {
    await createProduct(context, { name: `E2E Tea ${RUN}`, sku: `E2E-4815-${RUN}`, price: 250 });
    const sold = await api<{ id: string }>(context, A, 'POST', '/sale/sales', {
      idempotency_key: `e2e-4815-${RUN}`,
      lines: [{ product: `E2E-4815-${RUN}`, quantity: '1' }],
      payments: [{ method: 'card' }],
    });
    expect(sold.status, JSON.stringify(sold.data)).toBe(201);
    const voided = await api(context, A, 'POST', '/sale/sales/void', { sale_id: sold.data.id, reason: 'Wrong ticket' });
    expect(voided.status, JSON.stringify(voided.data)).toBe(200);
    const by = psql(`select payload->>'voided_by' from live_outboxevent where name = 'sale.sale.voided' and payload->>'sale_id' = '${sold.data.id}'`);
    const day = psql(`select payload->>'business_day' from live_outboxevent where name = 'sale.sale.completed' and payload->>'sale_id' = '${sold.data.id}'`);
    expect(by).not.toMatch(/^saas:/);
    expect(by).not.toBe('');

    for (const language of LANGUAGES) {
      const written = new Intl.DateTimeFormat(language.code, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(day));
      await page.setViewportSize(VIEWPORTS[2]);
      await newAutomationIn(page, language.code);
      await whichDataOfATaskWhen(page, language.happens, 'sale.sale.voided');
      await expect(exampleOf(page, 'voided_by')).toHaveText(`${language.example} ${by}`);
      await expectInWords(page, context);
      for (const size of VIEWPORTS) {
        await page.setViewportSize(size);
        await exampleOf(page, 'voided_by').scrollIntoViewIfNeeded();
        await expect(exampleOf(page, 'voided_by')).toBeInViewport({ ratio: 1 });
        expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-F11-picker-voided-by-${language.code}-${size.label}`);
      }
      await page.locator('[data-testid=flow-picker-close]').click();

      await page.setViewportSize(VIEWPORTS[2]);
      await newAutomationIn(page, language.code);
      await whichDataOfATaskWhen(page, language.happens, 'sale.sale.completed');
      await expect(exampleOf(page, 'business_day')).toHaveText(`${language.example} ${written}`);
      await expectInWords(page, context);
      for (const size of VIEWPORTS) {
        await page.setViewportSize(size);
        await exampleOf(page, 'business_day').scrollIntoViewIfNeeded();
        await expect(exampleOf(page, 'business_day')).toBeInViewport({ ratio: 1 });
        expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-F11-picker-working-day-${language.code}-${size.label}`);
      }
      await page.locator('[data-testid=flow-picker-close]').click();
    }
  } finally {
    await context.close();
  }
});
