// flow: FLOW-F10 FLOW-F11 ONLINE_ORDER-F17 REDSYS-F03 REDSYS-F04
// Automations calls the online orders what they are, whether a table sends them or somebody orders ahead for pickup or
// delivery: what starts it («an online order arrives», «the delivery addresses of a customer's online orders are
// erased»), what a step looks up (also how many orders ahead wait, the bell's count), and the data it leaves (where a
// delivery goes, a time that is of a pickup or of a delivery, the order-ahead address), in English and in Spanish, at
// the three sizes. Paying a table's check by card from its page too: its two reads, its action and whether the check
// can be paid. Nothing is saved.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { horizontalOverflow } from './page-on-view';
import { eventsOpenIn, lookUp, option, stepsSaidAs, whichDataOfATask, withAppsOn } from './flow-helpers';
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
    count: 'Count the orders for pickup or delivery to accept',
    settings: 'Read the online orders settings',
    data: { pickup_at: 'Pickup or delivery time', address: 'Address', postal_code: 'Postal code' },
    link: 'Order-ahead address',
    pay: {
      check: "Read what is left to pay of a table's check",
      payment: 'Read how a card payment a phone started from its table is going',
      start: "Start paying a table's check by card from its QR",
      payable: 'Can be paid',
    },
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
    count: 'Contar los encargos para recoger o a domicilio por aceptar',
    settings: 'Leer los ajustes de Pedidos online',
    data: { pickup_at: 'Hora de recogida o de entrega', address: 'Dirección', postal_code: 'Código postal' },
    link: 'Dirección para encargar',
    pay: {
      check: 'Leer lo que queda por pagar de la cuenta de una mesa',
      payment: 'Leer cómo va un pago con tarjeta que un móvil ha empezado desde su mesa',
      start: 'Empezar a pagar con tarjeta la cuenta de una mesa desde su QR',
      payable: 'Se puede pagar',
    },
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
        await lookUp(editor, 's3', { operation: 'online_order.order.count_pending', said: `${language.count} ${language.app}` });
        await editor.locator('[data-testid=flow-step-action-s3]').scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-ONLINE-ORDER-count-${language.code}-${at}`);
        await whichDataOfATask(editor, 's4');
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

for (const language of LANGUAGES) {
  const words = language.pay;
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`paying a table's check from its page is said as what it is, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['online_order', 'redsys'] }, async (page) => {
        const editor = await eventsOpenIn(page, language.code, language.happens);
        await option(page, 'flow-trigger-event', 'online_order.order.sent').click();
        await stepsSaidAs(editor, {
          reads: [
            { operation: 'online_order.public.check', said: `${words.check} ${language.app}` },
            { operation: 'online_order.public.payment', said: `${words.payment} ${language.app}` },
          ],
          action: { operation: 'online_order.public.pay', said: `${words.start} ${language.app}` },
          datum: { name: 'payable', words: words.payable },
          shot: `FLOW-ONLINE-ORDER-PAY-${language.code}-${at}`,
        });
      });
    });
  }
}
