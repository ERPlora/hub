// flow: FLOW-F10 FLOW-F11 FLOW-F14
// hub#4828: an automation moved from «a sale is charged» to «a customer card is created» kept its «Only when… Payment
// method name equal to Card» and a task titled with the sale's total, and nothing said so. Now the condition and the
// datum are marked where they are, the editor says so above once it is on, and «Save» still saves (an example does not
// say all a notice may bring). In Spanish, seen at the three sizes; everything is named «E2E Aviso nuevo» or «e2e.» and
// removed.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { VIEWPORTS } from './assistant-card-helpers';
import { capture } from './captures';
import { cleanUp as cleanCustomers, createCard, PREFIX } from './customer-helpers';
import { deleteFlowsNamed, openedWithItsEvent } from './flow-helpers';
import { api } from './hub-api';
import { cleanInventory, createProduct } from './inventory-helpers';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';

const TAG = 'E2E Aviso nuevo';
const RUN = Date.now();
const SKU = `E2E-4828-${RUN}`;
const CHARGED = 'sale.sale.completed';
const CREATED = 'customer.customer.created';
const LAST = 'La última vez que pasó «se crea una ficha de cliente» no trajo';
const ON_CONDITION = `${LAST} «Nombre de la forma de pago». Si no lo trae nunca, elige otro dato o quítalo.`;
const ON_TITLE = `${LAST} «Total». Si no lo trae nunca, elige otro dato o quítalo.`;
const ABOVE = `${LAST} datos que lee esta automatización: revisa los marcados.`;
const TASK = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Revisar el cobro de {{input.total}}' } };

function cleanUp(): void {
  deleteFlowsNamed(TAG);
  cleanInventory();
  cleanCustomers();
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

test('FLOW-F10: moved to another notice, what it does not bring is marked where it is read, and it saves', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, VIEWPORTS[2], '/');
  const turnedOn: string[] = [];
  try {
    await turnOnMissing(context, A, ['flow', 'task'], turnedOn);
    // The last charge by card and the last customer card say what each notice brings.
    await createProduct(context, { name: `${TAG} Té`, sku: SKU, price: 250 });
    const sold = await api(context, A, 'POST', '/sale/sales', { idempotency_key: `e2e-4828-${RUN}`, lines: [{ product: SKU, quantity: '1' }], payments: [{ method: 'card' }] });
    expect(sold.status, JSON.stringify(sold.data)).toBe(201);
    await createCard(context, { name: `${PREFIX}${TAG} Ana` });
    const trigger = { kind: 'event', event: CHARGED, filter: { 'input.payment_method_name': { eq: 'Card' } } };
    const made = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name: `${TAG} ${RUN}`, trigger, steps: [TASK] });
    expect(made.status, JSON.stringify(made.data)).toBe(201);

    await openedWithItsEvent(page, made.data.id);
    const editor = shown(page);
    await editor.locator('[data-testid=flow-trigger-open]').click();
    const onCondition = editor.locator('[data-testid=flow-trigger-filter-unbrought-0]');
    await expect(editor.locator('[data-testid=flow-trigger-filter-row-0]')).toBeVisible();
    await expect(onCondition).toHaveCount(0);

    await editor.locator('[data-testid=flow-trigger-event] input').click();
    await page.locator(`[data-testid="flow-trigger-event-option-${CREATED}"]`).click();
    // The card it was changed in stays open, with the condition marked; turned on, the editor says so above.
    await expect(onCondition).toHaveText(ON_CONDITION);
    await editor.locator('[data-testid=flow-editor-enabled]').click();
    await expect(editor.locator('[data-testid=flow-editor-warning]')).toContainText(ABOVE);
    for (const size of VIEWPORTS) {
      await page.setViewportSize(size);
      await onCondition.scrollIntoViewIfNeeded();
      await expect(onCondition).toBeInViewport({ ratio: 1 });
      expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
      await capture(page, `FLOW-F10-not-brought-condition-es-${size.label}`);
    }

    await editor.locator('[data-testid=flow-step-open-s1]').click();
    const onTitle = editor.locator('[data-testid=flow-step-param-s1-title-unbrought]');
    await expect(onTitle).toHaveText(ON_TITLE);
    await expect(editor.locator('[data-testid=flow-step-param-s1-title] .flow-value__pill--unbrought')).toHaveText('Total');
    for (const size of VIEWPORTS) {
      await page.setViewportSize(size);
      await onTitle.scrollIntoViewIfNeeded();
      await expect(onTitle).toBeInViewport({ ratio: 1 });
      expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
      await capture(page, `FLOW-F11-not-brought-datum-es-${size.label}`);
    }

    await editor.locator('[data-testid=flow-editor-save]').click();
    await expect(editor.locator('[data-testid=flow-editor-notice]')).toHaveText('Guardada.');
    await expect(editor.locator('[data-testid=flow-editor-error]')).toHaveCount(0);
    const kept = await api<{ trigger: unknown }>(context, A, 'GET', `/flow/flows/detail?id=${made.data.id}`);
    expect(kept.data.trigger).toEqual({ kind: 'event', event: CREATED, filter: { 'input.payment_method_name': { eq: 'Card' } } });
  } finally {
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  }
});
