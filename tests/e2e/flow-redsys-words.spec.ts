// flow: FLOW-F10 FLOW-F11
// Automations calls Redsys's settings what they are: what starts it («the Redsys settings change»), the read a step
// looks up and the data it leaves (the merchant code, whether the secret key is saved, whether a test payment charges
// here), in English and in Spanish, at the three sizes; saving the key is never a step. A payment from a table's page
// too: what starts it («a customer goes to pay their check by card»), its reads and its action, and the datum that says
// whether a check can be paid. Nothing is saved.
import { expect, test } from '@playwright/test';

import { eventsOpenIn, lookUp, option, withAppsOn } from './flow-helpers';
import { capture, horizontalOverflow, saveSessionForTheSweep } from './helpers';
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
        await started.click();

        await lookUp(editor, 's1', { operation: 'redsys.payment.offer', said: `${words.offer} ${language.app}` });
        await lookUp(editor, 's2', { operation: 'redsys.payment.status', said: `${words.status} ${language.app}` });
        await editor.locator('[data-testid=flow-editor-add-command]').click();
        await editor.locator('[data-testid=flow-step-action-s3] input').click();
        await expect(option(page, 'flow-step-action-s3', 'redsys.payment.start')).toHaveText(`${words.start} ${language.app}`);
        await option(page, 'flow-step-action-s3', 'task.task.create').click();
        await editor.locator('[data-testid=flow-step-param-s3-title-insert]').click();
        const payable = page.locator('[data-testid="flow-picker-steps.s1.payable"]');
        await expect(payable).toContainText(words.payable);
        await payable.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-PAYMENT-data-${language.code}-${at}`);
      });
    });
  }
}
