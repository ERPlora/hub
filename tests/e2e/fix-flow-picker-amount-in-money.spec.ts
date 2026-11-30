// flow: FLOW-F11
// hub#2749: «Which data?» showed beside the total of the last sale charged its figure in cents («Total p. ej. 150» for a
// sale of 1,50 €). The example of an amount the event brought is said in its currency, as a question or a WhatsApp to
// a customer says it, in Spanish and in English and at the three sizes. Nothing is saved.
import { expect, test } from '@playwright/test';

import { choose } from './flow-helpers';
import { A, api, capture, horizontalOverflow, login, psql, shown } from './helpers';
import { createProduct } from './inventory-helpers';

const RUN = Date.now();
const SIZES = [
  { label: '375x667', width: 375, height: 667 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '1440x900', width: 1440, height: 900 },
];
const LANGUAGES = [
  { code: 'es', happens: 'Pasa algo', example: /^p\. ej\. 1,50\s€$/ },
  { code: 'en', happens: 'Something happens', example: /^e\.g\. €1\.50$/ },
];

test('FLOW-F11: the example of an amount the last charge brought is said in its currency, never in cents', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, viewport: SIZES[2] });
  const page = await context.newPage();
  try {
    await login(page, A, '/');
    await createProduct(context, { name: `E2E Coffee ${RUN}`, sku: `E2E-2749-${RUN}`, price: 150 });
    const sold = await api<{ id: string }>(context, A, 'POST', '/sale/sales', {
      idempotency_key: `e2e-2749-${RUN}`,
      lines: [{ product: `E2E-2749-${RUN}`, quantity: '1' }],
      payments: [{ method: 'card' }],
    });
    expect(sold.status, JSON.stringify(sold.data)).toBe(201);
    expect(psql(`select payload->>'total' from live_outboxevent where name = 'sale.sale.completed' and payload->>'sale_id' = '${sold.data.id}'`)).toBe('150');

    for (const language of LANGUAGES) {
      await context.addCookies([{ name: 'django_language', value: language.code, domain: new URL(A).hostname, path: '/' }]);
      await page.setViewportSize(SIZES[2]);
      await page.goto(`${A}/flow/automations/new`);
      await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${language.code}`));
      const editor = shown(page);
      await editor.locator('[data-testid=flow-trigger-open]').click();
      await choose(page, 'flow-trigger-kind', language.happens);
      await editor.locator('[data-testid=flow-trigger-event] input').click();
      await page.locator('[data-testid="flow-trigger-event-option-sale.sale.completed"]').click();
      await editor.locator('[data-testid=flow-editor-add-command]').click();
      await editor.locator('[data-testid=flow-step-action-s1] input').click();
      await page.locator('[data-testid="flow-step-action-s1-option-task.task.create"]').click();
      await editor.locator('[data-testid=flow-step-param-s1-title-insert]').click();

      const total = page.locator('[data-testid="flow-picker-input.total"] ion-note');
      await expect(total).toHaveText(language.example);
      for (const size of SIZES) {
        await page.setViewportSize(size);
        await total.scrollIntoViewIfNeeded();
        await expect(total).toBeInViewport({ ratio: 1 });
        expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-F11-picker-amount-${language.code}-${size.label}`);
      }
      await page.locator('[data-testid=flow-picker-close]').click();
    }
  } finally {
    await context.close();
  }
});
