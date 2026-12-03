// flow: FLOW-F10 FLOW-F11 ONLINE_ORDER-F17
// Automations calls the online orders what they are, whether a table sends them or somebody orders ahead for pickup or
// delivery: what starts it («an online order arrives», «the delivery addresses of a customer's online orders are
// erased»), what a step looks up, and the data it leaves (where a delivery goes, a time that is of a pickup or of a
// delivery, the order-ahead address), in English and in Spanish, at the three sizes. Nothing is saved.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { choose, newAutomationIn } from './flow-helpers';
import { A, capture, horizontalOverflow, login, turnOffTurnedOn, turnOnMissing } from './helpers';
import { THREE_SIZES } from './screen';

const LANGUAGES = [
  {
    code: 'en',
    happens: 'Something happens',
    app: 'Online orders',
    events: {
      'online_order.order.sent': 'an online order arrives',
      'online_order.order.rejected': 'an online order is rejected',
      'online_order.customer.erased': "the delivery addresses of a customer's online orders are erased",
    },
    waiting: 'Look for the online orders to accept',
    settings: 'Read the online orders settings',
    data: { pickup_at: 'Pickup or delivery time', address: 'Address', postal_code: 'Postal code' },
    link: 'Order-ahead address',
  },
  {
    code: 'es',
    happens: 'Pasa algo',
    app: 'Pedidos online',
    events: {
      'online_order.order.sent': 'llega un pedido online',
      'online_order.order.rejected': 'se rechaza un pedido online',
      'online_order.customer.erased': 'se borran las direcciones de entrega de los pedidos online de un cliente',
    },
    waiting: 'Buscar los pedidos online por aceptar',
    settings: 'Leer los ajustes de Pedidos online',
    data: { pickup_at: 'Hora de recogida o de entrega', address: 'Dirección', postal_code: 'Código postal' },
    link: 'Dirección para encargar',
  },
] as const;

const option = (page: Page, list: string, id: string): Locator => page.locator(`[data-testid="${list}-option-${id}"]`);

/** A step that looks up `operation`, said as `words`, added to the automation. */
async function lookUp(page: Page, editor: Locator, step: string, operation: string, words: string, app: string): Promise<void> {
  await editor.locator('[data-testid=flow-editor-add-query]').click();
  await editor.locator(`[data-testid=flow-step-action-${step}] input`).click();
  await expect(option(page, `flow-step-action-${step}`, operation)).toHaveText(`${words} ${app}`);
  await option(page, `flow-step-action-${step}`, operation).click();
}

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`the online orders are said as what they are, in ${language.code} at ${at}`, async ({ browser }) => {
      const context = await browser.newContext({ baseURL: A, viewport: size });
      const page = await context.newPage();
      const turnedOn: string[] = [];
      try {
        await login(page, A, '/');
        await turnOnMissing(context, A, ['online_order'], turnedOn);
        const editor = await newAutomationIn(page, language.code);
        await editor.locator('[data-testid=flow-trigger-open]').click();
        await choose(page, 'flow-trigger-kind', language.happens);
        await editor.locator('[data-testid=flow-trigger-event] input').click();
        for (const [event, words] of Object.entries(language.events)) {
          await expect(option(page, 'flow-trigger-event', event)).toHaveText(`${words} ${language.app}`);
        }
        await option(page, 'flow-trigger-event', 'online_order.customer.erased').scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-ONLINE-ORDER-events-${language.code}-${at}`);
        await option(page, 'flow-trigger-event', 'online_order.order.sent').click();

        await lookUp(page, editor, 's1', 'online_order.order.list', language.waiting, language.app);
        await lookUp(page, editor, 's2', 'online_order.settings.get', language.settings, language.app);
        await editor.locator('[data-testid=flow-editor-add-command]').click();
        await editor.locator('[data-testid=flow-step-action-s3] input').click();
        await option(page, 'flow-step-action-s3', 'task.task.create').click();
        await editor.locator('[data-testid=flow-step-param-s3-title-insert]').click();
        for (const [datum, words] of Object.entries(language.data)) {
          await expect(page.locator(`[data-testid^="flow-picker-steps.s1."][data-testid$=".${datum}"]`).first()).toContainText(words);
        }
        const link = page.locator('[data-testid="flow-picker-steps.s2.pickup_url"]');
        await expect(link).toContainText(language.link);
        await link.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-ONLINE-ORDER-data-${language.code}-${at}`);
      } finally {
        await turnOffTurnedOn(context, A, turnedOn);
        await context.close();
      }
    });
  }
}
