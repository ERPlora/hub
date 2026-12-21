// flow: FLOW-F11
// hub#2749: «Which data?» showed beside the total of the last sale charged its figure in cents («Total p. ej. 150» for a
// sale of 1,50 €). The example of an amount the event brought is said in its currency, as a question or a WhatsApp to
// a customer says it, in Spanish and in English and at the three sizes. The kind of document and the payment method go
// by the words of Sales' screens (hub#3340), never «ticket» nor, in Spanish, «Card»; and no example on the list is an
// internal code. Nothing is saved.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { horizontalOverflow } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { expectInWords, newAutomationIn, whichDataOfATaskWhen } from './flow-helpers';
import { createProduct } from './inventory-helpers';
import { capturedFitting, WINDOW_SIZES } from './screen';

const RUN = Date.now();
const LANGUAGES = [
  { code: 'es', happens: 'Pasa algo', example: /^p\. ej\. 1,50\s€$/, document: 'p. ej. Tique', method: 'p. ej. Tarjeta' },
  { code: 'en', happens: 'Something happens', example: /^e\.g\. €1\.50$/, document: 'e.g. Receipt', method: 'e.g. Card' },
];

test('FLOW-F11: the example of an amount the last charge brought is said in its currency, never in cents', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, viewport: WINDOW_SIZES[2] });
  const page = await context.newPage();
  try {
    await login(page, A, '/');
    await saveSessionForTheSweep(context);
    await createProduct(context, { name: `E2E Coffee ${RUN}`, sku: `E2E-2749-${RUN}`, price: 150 });
    const sold = await api<{ id: string }>(context, A, 'POST', '/sale/sales', {
      idempotency_key: `e2e-2749-${RUN}`,
      lines: [{ product: `E2E-2749-${RUN}`, quantity: '1' }],
      payments: [{ method: 'card' }],
    });
    expect(sold.status, JSON.stringify(sold.data)).toBe(201);
    expect(psql(`select payload->>'total' from live_outboxevent where name = 'sale.sale.completed' and payload->>'sale_id' = '${sold.data.id}'`)).toBe('150');

    for (const language of LANGUAGES) {
      await page.setViewportSize(WINDOW_SIZES[2]);
      await newAutomationIn(page, language.code);
      await whichDataOfATaskWhen(page, language.happens, 'sale.sale.completed');

      const total = page.locator('[data-testid="flow-picker-input.total"] ion-note');
      await expect(total).toHaveText(language.example);
      const method = page.locator('[data-testid="flow-picker-input.payment_method_name"] ion-note');
      await expect(method).toHaveText(language.method);
      await expect(page.locator('[data-testid="flow-picker-input.document_type"] ion-note')).toHaveText(language.document);
      await expectInWords(page, context);
      for (const size of WINDOW_SIZES) {
        await page.setViewportSize(size);
        await total.scrollIntoViewIfNeeded();
        await expect(total).toBeInViewport({ ratio: 1 });
        expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-F11-picker-amount-${language.code}-${size.label}`);
        await method.scrollIntoViewIfNeeded();
        await capturedFitting(page, `FLOW-F11-picker-in-words-${language.code}-${size.label}`, size.label);
      }
      await page.locator('[data-testid=flow-picker-close]').click();
    }
  } finally {
    await context.close();
  }
});
