// flow: FLOW-F13
// «Try it» says a datum of yes or no a step would send as Yes or No, the words the editor chose it with, never as the
// action keeps it («Is active: true», hub#3340), and nothing on its screen is an internal code (`expectInWords`). In
// English and in Spanish, at the three sizes. Nothing is saved.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { expectInWords, newAutomationIn, option, withAppsOn } from './flow-helpers';

const LANGUAGES = [
  { code: 'en', active: 'Is active', yes: 'Yes' },
  { code: 'es', active: 'Activo', yes: 'Sí' },
];
const LOOK_UP = 'customer.customer.list';

/** Picks the option of the `IonSelect` `testid` that reads exactly `text`. */
async function pickExactly(page: Page, testid: string, text: string): Promise<void> {
  await shown(page).locator(`[data-testid="${testid}"]`).click();
  const popover = page.locator('ion-popover.select-popover:not(.overlay-hidden)');
  await popover.locator('ion-radio').filter({ hasText: new RegExp(`^${text}$`) }).click();
  await expect(popover).toHaveCount(0);
}

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    test(`FLOW-F13: «Try it» says a yes or a no as the editor does, in ${language.code} at ${size.label}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['customer'] }, async (page, context) => {
        const editor = await newAutomationIn(page, language.code);
        await editor.locator('[data-testid=flow-editor-add-query]').click();
        await editor.locator('[data-testid=flow-step-action-s1] input').click();
        await option(page, 'flow-step-action-s1', LOOK_UP).click();
        await pickExactly(page, 'flow-step-addinfo-s1', language.active);
        await pickExactly(page, 'flow-step-param-s1-is_active-choice', language.yes);

        await editor.locator('[data-testid=flow-editor-test]').click();
        const step = editor.locator('[data-testid=flow-test-step-s1]');
        const active = step.locator('.flow-test__value').filter({ has: page.locator('.flow-test__key', { hasText: new RegExp(`^${language.active}$`) }) });
        await expect(active.locator('span').nth(1)).toHaveText(language.yes);
        await expect(step).not.toContainText(/\b(true|false)\b/);
        await expectInWords(page, context);
        expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-F13-try-it-yes-no-${language.code}-${size.label}`);
        await saveSessionForTheSweep(context);
      });
    });
  }
}
