// flow: FLOW-F11 FLOW-F13
// «¿Qué dato?» gave the internal id of the last product as the example of «Producto», and «Probar» said it as the value a
// step would send. The row of a record's reference keeps only its name, the other data keep their example, and nothing
// on either screen is an internal code (`expectInWords`). At the three sizes; everything is named «E2E Referencia …».
import { expect, test } from '@playwright/test';

import { deleteFlowsNamed, expectInWords, openedWithItsEvent, triedStep, withAppsOn } from './flow-helpers';
import { api } from './hub-api';
import { cleanInventory, createProduct } from './inventory-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const TAG = 'E2E Referencia';
const LOOK_UP = 'inventory.product.get';
const STEPS = [
  { id: 's1', kind: 'query', operation: LOOK_UP, params: { id: 'input.product_id' }, result: 'first' },
  { id: 's2', kind: 'command', operation: 'task.task.create', params: { title: 'Pedir más' } },
];

test.afterEach(() => {
  deleteFlowsNamed(TAG);
  cleanInventory();
});

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`the reference of a record is not shown as its internal id, at ${at}`, async ({ browser }) => {
    test.setTimeout(180_000);
    await withAppsOn({ browser, viewport: size, apps: ['flow', 'inventory', 'task'], spanish: true }, async (page, context) => {
      const product = await createProduct(context, { name: `${TAG} ${at}`, sku: `E2E-REF-${Date.now().toString(36)}`, unit: 'kg', initial_stock: '9.75' });
      expect(psql(`select payload->>'product_id' from live_outboxevent where name = 'inventory.stock.changed' order by created_at desc, id desc limit 1`)).toBe(product.id);
      const made = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name: `${TAG} ${at}`, trigger: { kind: 'event', event: 'inventory.stock.changed' }, steps: STEPS });
      expect(made.status, JSON.stringify(made.data)).toBe(201);
      const granted = await api(context, A, 'POST', '/flow/flows/grant', { id: made.data.id, operations: [LOOK_UP, 'task.task.create'] });
      expect(granted.status, JSON.stringify(granted.data)).toBe(200);

      const row = page.locator('[data-testid="flow-picker-input.product_id"]');
      await openedWithItsEvent(page, made.data.id);
      await shown(page).locator('[data-testid=flow-step-open-s2]').click();
      await shown(page).locator('[data-testid=flow-step-param-s2-title-insert]').click();
      await expect(row).toHaveText('Producto');
      await expect(row.locator('ion-note')).toHaveCount(0);
      await expect(page.locator('[data-testid="flow-picker-input.stock_after"]')).toContainText('p. ej. 9,75');
      await expectInWords(page, context);
      await capturedFitting(page, `FLOW-F11-record-reference-picker-${at}`, at);
      await page.locator('[data-testid=flow-picker-close]').click();
      await expect(row).toBeHidden();

      const lookUp = await triedStep(page, 's1');
      await expect(lookUp).toHaveAttribute('data-outcome', 'would_run');
      await expect(lookUp).not.toContainText(product.id);
      await expect(shown(page).locator('[data-testid=flow-test-step-s2]')).toContainText('Pedir más');
      await expectInWords(page, context);
      await capturedFitting(page, `FLOW-F13-record-reference-try-it-${at}`, at);
      await saveSessionForTheSweep(context);
    });
  });
}
