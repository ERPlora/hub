// flow: FLOW-F10 FLOW-F11
// Automations calls Redsys's settings what they are: what starts it («the Redsys settings change»), the read a step
// looks up and the data it leaves (the merchant code, whether the secret key is saved, whether a test payment charges
// here), in English and in Spanish, at the three sizes; saving the key is never a step. Nothing is saved.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { choose, newAutomationIn } from './flow-helpers';
import { A, capture, horizontalOverflow, login, turnOffTurnedOn, turnOnMissing } from './helpers';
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
  },
  {
    code: 'es',
    happens: 'Pasa algo',
    app: 'Redsys',
    changed: 'cambian los ajustes de Redsys',
    read: 'Leer los ajustes de Redsys',
    change: 'Cambiar los ajustes de Redsys',
    data: { merchant_code: 'Código de comercio', key_saved: 'Clave secreta guardada', test_payments_charge: 'Un pago de prueba cobra' },
  },
] as const;

const option = (page: Page, list: string, id: string): Locator => page.locator(`[data-testid="${list}-option-${id}"]`);

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`Redsys's settings are said as what they are, in ${language.code} at ${at}`, async ({ browser }) => {
      const context = await browser.newContext({ baseURL: A, viewport: size });
      const page = await context.newPage();
      const turnedOn: string[] = [];
      try {
        await login(page, A, '/');
        await turnOnMissing(context, A, ['redsys'], turnedOn);
        // The owner's session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`).
        if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
        const editor = await newAutomationIn(page, language.code);
        await editor.locator('[data-testid=flow-trigger-open]').click();
        await choose(page, 'flow-trigger-kind', language.happens);
        await editor.locator('[data-testid=flow-trigger-event] input').click();
        const changed = option(page, 'flow-trigger-event', 'redsys.settings.updated');
        await expect(changed).toHaveText(`${language.changed} ${language.app}`);
        await changed.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-REDSYS-events-${language.code}-${at}`);
        await changed.click();

        await editor.locator('[data-testid=flow-editor-add-query]').click();
        await editor.locator('[data-testid=flow-step-action-s1] input').click();
        await expect(option(page, 'flow-step-action-s1', 'redsys.settings.get')).toHaveText(`${language.read} ${language.app}`);
        await option(page, 'flow-step-action-s1', 'redsys.settings.get').click();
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
      } finally {
        await turnOffTurnedOn(context, A, turnedOn);
        await context.close();
      }
    });
  }
}
