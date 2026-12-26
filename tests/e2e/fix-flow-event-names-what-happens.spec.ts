// flow: FLOW-F10 APPOINTMENT-F23
// hub#4813: «Choose what happens» offered «an appointment changes professional» for what only happens when two
// customer cards are merged, and «a customer's voucher is erased» for what only empties its personal data. Each is
// offered by what really happens, in Spanish and in English and at the three sizes, and the trigger card says it whole
// once chosen. Nothing is saved.
import { expect, type Page, test } from '@playwright/test';

import { VIEWPORTS } from './assistant-card-helpers';
import { capture } from './captures';
import { choose, newAutomationIn } from './flow-helpers';
import { hostPage } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';

const LANGUAGES = [
  {
    code: 'es',
    happens: 'Pasa algo',
    search: 'al unir dos',
    merge: 'las citas de un cliente pasan a otra ficha, al unir dos',
    app: 'Citas',
    when: 'Cuando las citas de un cliente pasan a otra ficha, al unir dos',
    erased: 'se borran los datos personales de los bonos de un cliente',
  },
  {
    code: 'en',
    happens: 'Something happens',
    search: 'two are merged',
    merge: "a customer's appointments move to another card as two are merged",
    app: 'Appointments',
    when: "When a customer's appointments move to another card as two are merged",
    erased: "the personal data of a customer's vouchers are erased",
  },
];
const MERGE = 'appointment.appointment.reassigned';
const ERASED = 'service.grant.erased';

const option = (page: Page, event: string) => page.locator(`[data-testid="flow-trigger-event-option-${event}"]`);

for (const language of LANGUAGES) {
  test(`FLOW-F10: the events of a merge and of an erasure are offered by what happens, in ${language.code}`, async ({ browser }) => {
    const { context, page } = await hostPage(browser, A, { next: '/', viewport: VIEWPORTS[2] });
    try {
      for (const size of VIEWPORTS) {
        await page.setViewportSize(size);
        const editor = await newAutomationIn(page, language.code);
        await editor.locator('[data-testid=flow-trigger-open]').click();
        await choose(page, 'flow-trigger-kind', language.happens);
        const events = shown(page).locator('[data-testid=flow-trigger-event] input');
        await events.click();
        await events.fill(language.search);
        await expect(option(page, MERGE)).toHaveText(`${language.merge} ${language.app}`);
        expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-F10-merge-event-${language.code}-${size.label}`);
        await option(page, MERGE).click();
        await expect(editor.locator('[data-testid=flow-trigger-open] .flow-card__title')).toHaveText(language.when);
        await capture(page, `FLOW-F10-merge-trigger-${language.code}-${size.label}`);

        await events.click();
        await events.fill(language.erased);
        await expect(option(page, ERASED)).toContainText(language.erased);
      }
    } finally {
      await context.close();
    }
  });
}
