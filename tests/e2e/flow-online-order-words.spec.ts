// flow: FLOW-F10 FLOW-F11 ONLINE_ORDER-F17
// Automations calls the online orders what they are, whether a table sends them or somebody orders ahead for pickup or
// delivery: what starts it («an online order arrives», «the delivery addresses of a customer's online orders are
// erased»), what a step looks up, and the data it leaves (where a delivery goes, a time that is of a pickup or of a
// delivery, the order-ahead address), in English and in Spanish, at the three sizes. Nothing is saved.
import { expect, test } from '@playwright/test';

import { eventsOpenIn, lookUp, option, withAppsOn } from './flow-helpers';
import { capture, horizontalOverflow } from './helpers';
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

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`the online orders are said as what they are, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['online_order'] }, async (page) => {
        const editor = await eventsOpenIn(page, language.code, language.happens);
        for (const [event, words] of Object.entries(language.events)) {
          await expect(option(page, 'flow-trigger-event', event)).toHaveText(`${words} ${language.app}`);
        }
        await option(page, 'flow-trigger-event', 'online_order.customer.erased').scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-ONLINE-ORDER-events-${language.code}-${at}`);
        await option(page, 'flow-trigger-event', 'online_order.order.sent').click();

        await lookUp(editor, 's1', { operation: 'online_order.order.list', said: `${language.waiting} ${language.app}` });
        await lookUp(editor, 's2', { operation: 'online_order.settings.get', said: `${language.settings} ${language.app}` });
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
      });
    });
  }
}
