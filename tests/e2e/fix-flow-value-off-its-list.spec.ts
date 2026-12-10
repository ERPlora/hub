// flow: FLOW-F10 FLOW-F11
// A condition saved with a value that is not on the list of its datum («Payment method name equal to Tarjeta», typed
// before the list came, where a sale keeps «Card») opens with that value in its row, marked «(no está en la lista)» so it
// is not taken for the «Tarjeta» of the list; the line of the step says it the same. Nothing changes it by itself: with
// «one of» it stays while others are ticked, and it goes once another is chosen. In Spanish and in English, at the three
// sizes. The automation is made and removed by the spec; nothing is saved from its editor.
import { expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { withAppsOn } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const KEY = 'FIX-FLOW-VALUE-OFF-ITS-LIST';
const METHOD = 'input.payment_method_name';
const LANGUAGES = [
  { code: 'es', typed: 'Tarjeta (no está en la lista)', visa: 'Visa (no está en la lista)', cash: 'Efectivo', card: 'Tarjeta', line: 'Nombre de la forma de pago uno de Tarjeta, Visa (no está en la lista)' },
  { code: 'en', typed: 'Tarjeta (not in the list)', visa: 'Visa (not in the list)', cash: 'Cash', card: 'Card', line: 'Payment method name one of Card, Visa (not in the list)' },
] as const;
const FLOW = {
  trigger: { kind: 'event', event: 'sale.sale.completed', filter: { [METHOD]: { eq: 'Tarjeta' } } },
  steps: [{ id: 's1', kind: 'condition', when: { [METHOD]: { in: ['Card', 'Visa'] } } }],
};

/** The list of values open on the page, with what it offers. */
const list = (page: Page) => page.locator('ion-popover.select-popover:not(.overlay-hidden)');

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`a saved value that is not on its list is kept and marked, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['sale'] }, async (page, context) => {
        const made = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name: `E2E off its list ${language.code} ${at} ${Date.now()}`, ...FLOW });
        expect(made.status, JSON.stringify(made.data)).toBeLessThan(300);
        try {
          await context.addCookies([{ name: 'django_language', value: language.code, domain: new URL(A).hostname, path: '/' }]);
          await openWhenFree(page, `${A}/flow/automations/${made.data.id}`);
          await shown(page).locator('[data-testid=flow-trigger-open]').click();
          const value = shown(page).locator('[data-testid="flow-trigger-filter-value-0"]');
          await expect(value.locator('.select-text')).toHaveText(language.typed);
          await value.scrollIntoViewIfNeeded();
          await capturedFitting(page, `${KEY}-row-${language.code}-${at}`, at);
          await value.click();
          await expect(list(page).locator('ion-radio')).toHaveText([language.cash, language.card, language.typed]);
          await capturedFitting(page, `${KEY}-list-${language.code}-${at}`, at);
          await list(page).locator('ion-radio').nth(1).click();
          await expect(list(page)).toHaveCount(0);
          await expect(value.locator('.select-text')).toHaveText(language.card);
          await value.click();
          await expect(list(page).locator('ion-radio')).toHaveText([language.cash, language.card]);
          await page.keyboard.press('Escape');
          await expect(list(page)).toHaveCount(0);

          await expect(shown(page).locator('[data-testid=flow-step-open-s1]')).toContainText(language.line);
          await shown(page).locator('[data-testid=flow-step-open-s1]').click();
          const several = shown(page).locator('[data-testid="flow-step-cond-s1-value-0"]');
          await expect(several.locator('.select-text')).toHaveText(`${language.card}, ${language.visa}`);
          await several.click();
          await expect(list(page).locator('ion-checkbox')).toHaveText([language.cash, language.card, language.visa]);
          await list(page).locator('ion-checkbox').first().click();
          await capturedFitting(page, `${KEY}-several-${language.code}-${at}`, at);
          await page.keyboard.press('Escape');
          await expect(list(page)).toHaveCount(0);
          await expect(several.locator('.select-text')).toHaveText(`${language.cash}, ${language.card}, ${language.visa}`);
          await saveSessionForTheSweep(context);
        } finally {
          await api(context, A, 'POST', '/flow/flows/delete', { id: made.data.id });
        }
      });
    });
  }
}
