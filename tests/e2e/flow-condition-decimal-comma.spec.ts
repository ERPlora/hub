// flow: FLOW-F11 FLOW-F13
// With the Hub in Spanish, «Solo sigue si… Stock después menor que 2,5» typed with a comma is two and a half: with a
// stock of 1 «Probar» says the task would be created, and with 9,75 that it would stop there. Saved and opened again it
// reads «2,5», in its field and in the line of the step, as the example of «¿Qué dato?» does («9,75»). A condition saved
// before with the text «2,5» holds the same. At the three sizes; everything is named «E2E Coma …» and removed.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { choose, deleteFlowsNamed, idFromUrl } from './flow-helpers';
import { api } from './hub-api';
import { cleanInventory, createProduct } from './inventory-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const KEY = 'FLOW-F11-decimal-comma';
const TAG = 'E2E Coma';
const STOCK = 'input.stock_after';
const TASK = { id: 's2', kind: 'command', operation: 'task.task.create', params: { title: 'Pedir más' } };

/** The last stock that changed in the business is `stock`. */
async function stockIs(context: BrowserContext, stock: string): Promise<void> {
  const sku = `E2E-INV-COMA-${Date.now().toString(36)}`;
  await createProduct(context, { name: `E2E Coma ${sku}`, sku, unit: 'kg', initial_stock: stock });
}

/** An automation on a change of stock that creates a task while the stock is under `limit`; its id. */
async function automation(context: BrowserContext, name: string, limit: unknown): Promise<string> {
  const steps = [{ id: 's1', kind: 'condition', when: { [STOCK]: { lt: limit } } }, TASK];
  const made = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name, trigger: { kind: 'event', event: 'inventory.stock.changed' }, steps });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  return made.data.id;
}

/** The automation `id` open with the last stock that changed read: a business that is busy refuses that read, and the
 *  editor then offers no data of the event. */
async function openedWithItsEvent(page: Page, id: string): Promise<void> {
  await expect(async () => {
    const sample = page.waitForResponse((answer) => answer.url().includes('/api/flow/events/sample'), { timeout: 20_000 });
    await openWhenFree(page, `${A}/flow/automations/${id}`);
    expect((await sample).status()).toBe(200);
  }).toPass({ timeout: 60_000 });
}

/** What «Probar» says of the condition of the automation on view, tried again while the business is busy. */
async function tried(page: Page) {
  await shown(page).locator('[data-testid=flow-editor-test]').click();
  const condition = shown(page).locator('[data-testid=flow-test-step-s1]');
  const refused = shown(page).locator('[data-testid=flow-test-error]');
  await expect(async () => {
    await expect(condition.or(refused)).toBeVisible();
    if (await refused.isVisible()) await shown(page).locator('[data-testid=flow-test-again]').click();
    await expect(condition).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  return condition;
}

function cleanUp(): void {
  deleteFlowsNamed(TAG);
  cleanInventory();
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`a condition typed with a decimal comma holds and is read with it, at ${at}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/');
    const turnedOn: string[] = [];
    try {
      await turnOnMissing(context, A, ['flow', 'inventory', 'task'], turnedOn);
      await stockIs(context, '9.75');
      const id = await automation(context, `${TAG} ${at}`, 100);
      await openedWithItsEvent(page, id);
      await shown(page).locator('[data-testid=flow-step-open-s1]').click();
      const field = shown(page).locator('[data-testid="flow-step-cond-s1-value-0"] input');
      await field.fill('');
      await field.pressSequentially('2,5');
      await expect(field).toHaveValue('2,5');

      await shown(page).locator('[data-testid="flow-step-cond-s1-insert-0"]').click();
      const example = page.locator(`[data-testid="flow-picker-${STOCK}"]`);
      await expect(example).toContainText('9,75');
      await capturedFitting(page, `${KEY}-picker-${at}`, at);
      await page.keyboard.press('Escape');
      await expect(example).toBeHidden();

      await shown(page).locator('[data-testid=flow-editor-save]').click();
      await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Guardada.');
      await openWhenFree(page, `${A}/flow/automations/${id}`);
      const line = shown(page).locator('[data-testid=flow-step-open-s1]');
      await expect(line).toContainText('menor que 2,5');
      await line.click();
      await expect(field).toHaveValue('2,5');
      await field.scrollIntoViewIfNeeded();
      await capturedFitting(page, `${KEY}-condition-${at}`, at);
      await choose(page, 'flow-step-cond-s1-op-0', 'uno de');
      await expect(shown(page).locator('[data-testid="flow-step-cond-s1-hint-0"]')).toContainText('con punto y coma (2,5; 3)');
      await field.fill('2,5; 3');
      await field.scrollIntoViewIfNeeded();
      await capturedFitting(page, `${KEY}-one-of-${at}`, at);
      await expect(line).toContainText('uno de 2,5; 3');
      await choose(page, 'flow-step-cond-s1-op-0', 'menor que');

      await expect(await tried(page)).toContainText('Se pararía aquí');
      await capturedFitting(page, `${KEY}-stops-${at}`, at);
      await saveSessionForTheSweep(context);
      await stockIs(context, '1');
      for (const saved of [id, await automation(context, `${TAG} texto ${at}`, '2,5')]) {
        await openWhenFree(page, `${A}/flow/automations/${saved}`);
        expect(idFromUrl(page)).toBe(saved);
        await expect(shown(page).locator('[data-testid=flow-step-open-s1]')).toContainText('menor que 2,5');
        await expect(await tried(page)).not.toContainText('Se pararía aquí');
      }
    } finally {
      await turnOffTurnedOn(context, A, turnedOn);
      await context.close();
    }
  });
}
