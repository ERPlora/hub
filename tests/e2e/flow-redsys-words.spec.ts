// flow: FLOW-F10 FLOW-F11
// Automations calls Redsys's settings what they are: what starts it («the Redsys settings change»), the read a step
// looks up and the data it leaves (the merchant code, whether the secret key is saved, whether a test payment charges
// here), in English and in Spanish, at the three sizes; saving the key is never a step. A payment from a table's page
// too: what starts it («a customer goes to pay their check by card»), its reads and its action, and the datum that says
// whether a check can be paid; and the bank's notice of it: the action, and what it starts (the payment charged, not
// made, or to give back). And what the staff does with the payments: what a printed receipt starts, the list a step
// reads, printing a receipt and the datum of a receipt left to print; deciding a payment needs a person, so it is no
// action of an automation. And its refund: what starts it (given back, or not given back by Redsys) and the read that
// counts the refunds left to settle; retrying one or marking it returned is never a step. Nothing is saved.
import { expect, test } from '@playwright/test';

import { eventsOpenIn, lookUp, option, stepsSaidAs, withAppsOn } from './flow-helpers';
import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow } from './page-on-view';
import { THREE_SIZES } from './screen';

const LANGUAGES = [
  {
    code: 'en',
    happens: 'Something happens',
    app: 'Redsys',
    changed: 'the Redsys settings change',
    read: 'Read the Redsys settings',
    change: 'Change the Redsys settings',
    data: { merchant_code: 'Merchant code', key_saved: 'Secret key saved', test_payments_charge: 'A test payment charges' },
    payment: {
      started: 'a customer goes to pay their check by card',
      offer: "Read whether a table's check can be paid by card",
      status: 'Read how a card payment from a table is going',
      start: "Start paying a table's check by card",
      payable: 'Can be paid',
      notice: {
        action: "Take the bank's notice of a card payment",
        paid: 'a card payment from a table is charged',
        declined: 'a card payment from a table is not made',
        refund: 'a card payment from a table is to be given back',
      },
    },
    staff: {
      printed: 'the receipt of a card payment from a table is printed',
      list: 'List the card payments from the tables',
      get: 'Read a card payment from a table',
      print: 'Print the receipt of a card payment from a table',
      toPrint: 'Receipt to print',
    },
    refund: {
      done: 'a card payment from a table is given back',
      failed: 'Redsys does not give back a card payment from a table',
      count: 'Count the card payment refunds left to settle',
      counted: 'How many',
    },
  },
  {
    code: 'es',
    happens: 'Pasa algo',
    app: 'Redsys',
    changed: 'cambian los ajustes de Redsys',
    read: 'Leer los ajustes de Redsys',
    change: 'Cambiar los ajustes de Redsys',
    data: { merchant_code: 'Código de comercio', key_saved: 'Clave secreta guardada', test_payments_charge: 'Un pago de prueba cobra' },
    payment: {
      started: 'un cliente va a pagar su cuenta con tarjeta',
      offer: 'Leer si la cuenta de una mesa se puede pagar con tarjeta',
      status: 'Leer cómo va un pago con tarjeta desde una mesa',
      start: 'Empezar a pagar con tarjeta la cuenta de una mesa',
      payable: 'Se puede pagar',
      notice: {
        action: 'Recibir el aviso del banco de un pago con tarjeta',
        paid: 'se cobra un pago con tarjeta desde una mesa',
        declined: 'un pago con tarjeta desde una mesa no se hace',
        refund: 'hay que devolver un pago con tarjeta desde una mesa',
      },
    },
    staff: {
      printed: 'se imprime el tique de un pago con tarjeta desde una mesa',
      list: 'Listar los pagos con tarjeta desde las mesas',
      get: 'Leer un pago con tarjeta desde una mesa',
      print: 'Imprimir el tique de un pago con tarjeta desde una mesa',
      toPrint: 'Tique por imprimir',
    },
    refund: {
      done: 'se devuelve un pago con tarjeta desde una mesa',
      failed: 'Redsys no devuelve un pago con tarjeta desde una mesa',
      count: 'Contar las devoluciones de pagos con tarjeta por resolver',
      counted: 'Cuántas',
    },
  },
] as const;

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`Redsys's settings are said as what they are, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['redsys'] }, async (page, context) => {
        await saveSessionForTheSweep(context);
        const editor = await eventsOpenIn(page, language.code, language.happens);
        const changed = option(page, 'flow-trigger-event', 'redsys.settings.updated');
        await expect(changed).toHaveText(`${language.changed} ${language.app}`);
        await changed.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-events-${language.code}-${at}`);
        await changed.click();

        await lookUp(editor, 's1', { operation: 'redsys.settings.get', said: `${language.read} ${language.app}` });
        await editor.locator('[data-testid=flow-editor-add-command]').click();
        await editor.locator('[data-testid=flow-step-action-s2] input').click();
        await expect(option(page, 'flow-step-action-s2', 'redsys.settings.update')).toHaveText(`${language.change} ${language.app}`);
        await expect(option(page, 'flow-step-action-s2', 'redsys.settings.set_key')).toHaveCount(0);
        await option(page, 'flow-step-action-s2', 'task.task.create').click();
        await editor.locator('[data-testid=flow-step-param-s2-title-insert]').click();
        for (const [datum, words] of Object.entries(language.data)) {
          await expect(page.locator(`[data-testid="flow-picker-steps.s1.${datum}"]`)).toContainText(words);
        }
        await page.locator('[data-testid="flow-picker-steps.s1.test_payments_charge"]').scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-data-${language.code}-${at}`);
      });
    });
  }
}

for (const language of LANGUAGES) {
  const words = language.payment;
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`A payment from a table's page is said as what it is, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['redsys'] }, async (page) => {
        const editor = await eventsOpenIn(page, language.code, language.happens);
        const started = option(page, 'flow-trigger-event', 'redsys.payment.started');
        await expect(started).toHaveText(`${words.started} ${language.app}`);
        await started.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-PAYMENT-events-${language.code}-${at}`);
        const notice = words.notice;
        await expect(option(page, 'flow-trigger-event', 'redsys.payment.paid')).toHaveText(`${notice.paid} ${language.app}`);
        await expect(option(page, 'flow-trigger-event', 'redsys.payment.declined')).toHaveText(`${notice.declined} ${language.app}`);
        const refund = option(page, 'flow-trigger-event', 'redsys.refund.requested');
        await expect(refund).toHaveText(`${notice.refund} ${language.app}`);
        await refund.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-NOTICE-events-${language.code}-${at}`);
        await started.click();

        await stepsSaidAs(editor, {
          reads: [
            { operation: 'redsys.payment.offer', said: `${words.offer} ${language.app}` },
            { operation: 'redsys.payment.status', said: `${words.status} ${language.app}` },
          ],
          action: { operation: 'redsys.payment.start', said: `${words.start} ${language.app}` },
          others: [{
            operation: 'redsys.payment.notify',
            said: `${words.notice.action} ${language.app}`,
            shot: `FLOW-REDSYS-NOTICE-action-${language.code}-${at}`,
          }],
          datum: { name: 'payable', words: words.payable },
          shot: `FLOW-REDSYS-PAYMENT-data-${language.code}-${at}`,
        });
      });
    });
  }
}

for (const language of LANGUAGES) {
  const words = language.staff;
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`What the staff does with the online payments is said as what it is, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['redsys'] }, async (page) => {
        const editor = await eventsOpenIn(page, language.code, language.happens);
        const printed = option(page, 'flow-trigger-event', 'redsys.payment.receipt_printed');
        await expect(printed).toHaveText(`${words.printed} ${language.app}`);
        await printed.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-STAFF-events-${language.code}-${at}`);
        await printed.click();

        await lookUp(editor, 's1', { operation: 'redsys.payment.list', said: `${words.list} ${language.app}` });
        await lookUp(editor, 's2', { operation: 'redsys.payment.get', said: `${words.get} ${language.app}` });
        await editor.locator('[data-testid=flow-editor-add-command]').click();
        await editor.locator('[data-testid=flow-step-action-s3] input').click();
        const print = option(page, 'flow-step-action-s3', 'redsys.payment.print_receipt');
        await expect(print).toHaveText(`${words.print} ${language.app}`);
        await expect(option(page, 'flow-step-action-s3', 'redsys.payment.mark_paid')).toHaveCount(0);
        await expect(option(page, 'flow-step-action-s3', 'redsys.payment.mark_not_paid')).toHaveCount(0);
        await print.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-STAFF-actions-${language.code}-${at}`);
        await option(page, 'flow-step-action-s3', 'task.task.create').click();
        await editor.locator('[data-testid=flow-step-param-s3-title-insert]').click();
        const toPrint = page.locator('[data-testid="flow-picker-steps.s2.receipt_pending"]');
        await expect(toPrint).toContainText(words.toPrint);
        await toPrint.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-STAFF-data-${language.code}-${at}`);
      });
    });
  }
}

for (const language of LANGUAGES) {
  const words = language.refund;
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`A refund of a card payment is said as what it is, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['redsys'] }, async (page) => {
        const editor = await eventsOpenIn(page, language.code, language.happens);
        await expect(option(page, 'flow-trigger-event', 'redsys.refund.done')).toHaveText(`${words.done} ${language.app}`);
        const failed = option(page, 'flow-trigger-event', 'redsys.refund.failed');
        await expect(failed).toHaveText(`${words.failed} ${language.app}`);
        await failed.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-REFUND-events-${language.code}-${at}`);
        await failed.click();

        await lookUp(editor, 's1', { operation: 'redsys.refund.count_pending', said: `${words.count} ${language.app}` });
        await editor.locator('[data-testid=flow-editor-add-command]').click();
        await editor.locator('[data-testid=flow-step-action-s2] input').click();
        await expect(option(page, 'flow-step-action-s2', 'redsys.refund.retry')).toHaveCount(0);
        await expect(option(page, 'flow-step-action-s2', 'redsys.refund.mark_done')).toHaveCount(0);
        await option(page, 'flow-step-action-s2', 'task.task.create').click();
        await editor.locator('[data-testid=flow-step-param-s2-title-insert]').click();
        const counted = page.locator('[data-testid="flow-picker-steps.s1.count"]');
        await expect(counted).toContainText(words.counted);
        await counted.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-REFUND-data-${language.code}-${at}`);
      });
    });
  }
}
