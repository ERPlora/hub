// flow: FLOW-F13, FLOW-F27
// «Try it» on a call that sends what an earlier look-up found: what cannot be known is said by the field of the call, as
// its card names it («What it sends»), never by the path of the datum («Steps.s1.name»), and nothing on the screen is an
// internal code. In English and in Spanish, at the three sizes. Nothing is saved and nothing is called.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { expectInWords, newAutomationIn, option, withAppsOn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, THREE_SIZES } from './page-on-view';

const LANGUAGES = [
  { code: 'en', said: 'Comes from an earlier step that has not run: What it sends' },
  { code: 'es', said: 'Sale de un paso anterior que no ha corrido: Qué envía' },
];

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    test(`FLOW-F13: «Try it» names what a call cannot know by its field, in ${language.code} at ${size.label}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['customer'] }, async (page, context) => {
        const editor = await newAutomationIn(page, language.code);
        await editor.locator('[data-testid=flow-editor-add-query]').click();
        await editor.locator('[data-testid=flow-step-action-s1] input').click();
        await option(page, 'flow-step-action-s1', 'customer.customer.list').click();
        await editor.locator('[data-testid=flow-editor-add-http]').click();
        await editor.locator('[data-testid=flow-http-url-s2-text-0]').fill('https://localhost/e2e-hook');
        await editor.locator('[data-testid=flow-http-body-s2-insert]').click();
        await page.locator('[data-testid="flow-picker-steps.s1.name"]').click();
        await expect(editor.locator('[data-testid^=flow-http-body-s2-pill-]')).toBeVisible();

        await editor.locator('[data-testid=flow-editor-test]').click();
        const call = editor.locator('[data-testid=flow-test-step-s2]');
        await expect(call).toHaveAttribute('data-outcome', 'cannot_tell');
        await expect(call.locator('.flow-test__note')).toHaveText(language.said);
        await call.scrollIntoViewIfNeeded();
        await expectInWords(page, context);
        expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-F13-try-it-call-${language.code}-${size.label}`);
        await saveSessionForTheSweep(context);
      });
    });
  }
}
