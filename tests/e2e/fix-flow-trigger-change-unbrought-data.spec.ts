// flow: FLOW-F10 FLOW-F11
// hub#4828: an automation moved from «a sale is charged» to «a customer card is created» kept its «Only when… Payment
// method name equal to Card», and saving said «Saved.»: it never started. Saving is refused, the closed card of what
// starts it opens and the condition says which datum the new notice does not bring; back on the sale, it saves. In
// Spanish, seen at the three sizes; everything is named «E2E Aviso nuevo» or «e2e.» and removed.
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
const REASON = '«Nombre de la forma de pago» no llega con «se crea una ficha de cliente»: elige otro dato o quítalo.';
const TASK = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Revisar el cobro' } };

function cleanUp(): void {
  deleteFlowsNamed(TAG);
  cleanInventory();
  cleanCustomers();
}

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

test('FLOW-F10: moved to another notice, a condition on a datum it does not bring is refused beside it', async ({ browser }) => {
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
    const card = shown(page).locator('[data-testid=flow-trigger-open]');
    const events = shown(page).locator('[data-testid=flow-trigger-event] input');
    const choose = async (event: string): Promise<void> => {
      if (!(await events.isVisible())) await card.click();
      await events.click();
      await page.locator(`[data-testid="flow-trigger-event-option-${event}"]`).click();
      await card.click();
      await expect(events).toBeHidden();
    };
    await choose(CREATED);
    await shown(page).locator('[data-testid=flow-editor-save]').click();
    // The refusal opens the card again, with the reason under its conditions.
    await expect(events).toBeVisible();
    const reason = shown(page).locator('[data-testid=flow-trigger-filter-reason]');
    await expect(reason).toHaveText(REASON);
    await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveCount(0);
    for (const size of VIEWPORTS) {
      await page.setViewportSize(size);
      await reason.scrollIntoViewIfNeeded();
      await expect(reason).toBeInViewport({ ratio: 1 });
      expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
      await capture(page, `FLOW-F10-not-brought-es-${size.label}`);
    }

    await choose(CHARGED);
    await shown(page).locator('[data-testid=flow-editor-save]').click();
    await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Guardada.');
  } finally {
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  }
});
