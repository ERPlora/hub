// flow: CUSTOMER-F34
// Whose birthday falls on a day, on the real stack: the list of customers through the API brings the cards born that
// month and day whatever the year (one kept without its year too) and no other; and the automation editor offers that
// filter of «Look for customers» in its own words, in English and in Spanish, at the three sizes (one sign-in per
// language, so the Hub's request limit is not spent on logins). Nothing is saved.
import { writeFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { cleanUp, createCard, e2eName } from './customer-helpers';
import { choose, lookUp, newAutomationIn, withAppsOn } from './flow-helpers';
import { capture } from './captures';
import { api } from './hub-api';
import { horizontalOverflow } from './page-on-view';
import { THREE_SIZES } from './screen';
import { A } from './stack';

test.afterAll(() => cleanUp());

const LANGUAGES = [
  { code: 'en', read: 'Look for customers', app: 'Customers', datum: 'Birthday on' },
  { code: 'es', read: 'Buscar clientes', app: 'Clientes', datum: 'Cumpleaños el día' },
] as const;

test('the list brings whose birthday falls on a day, whatever the year', async ({ browser }) => {
  await withAppsOn({ browser, viewport: THREE_SIZES[2], apps: ['customer'] }, async (_page, context) => {
    const tag = e2eName('birthday');
    const born = await createCard(context, { name: `${tag} born`, birthday: '1990-03-14' });
    const yearless = await createCard(context, { name: `${tag} yearless`, birthday: '--03-14' });
    await createCard(context, { name: `${tag} next day`, birthday: '1990-03-15' });
    await createCard(context, { name: `${tag} next month`, birthday: '1990-04-14' });

    const listed = await api<{ rows: { id: string }[] }>(
      context,
      A,
      'GET',
      `/customer/customers?birthday_on=2026-03-14&name=${encodeURIComponent(tag)}`,
    );
    expect(listed.status).toBe(200);
    expect(listed.data.rows.map((row) => row.id).sort()).toEqual([born.id, yearless.id].sort());
  });
});

for (const language of LANGUAGES) {
  test(`the editor offers the day of the birthday as «${language.datum}» at the three sizes`, async ({ browser }) => {
    await withAppsOn({ browser, viewport: THREE_SIZES[2], apps: ['customer'] }, async (page) => {
      const editor = await newAutomationIn(page, language.code);
      await lookUp(editor, 's1', { operation: 'customer.customer.list', said: `${language.read} ${language.app}` });
      await choose(page, 'flow-step-addinfo-s1', language.datum);
      const datum = editor.locator('[data-testid=flow-step-param-s1-birthday_on]');
      await expect(datum).toContainText(language.datum);
      for (const size of THREE_SIZES) {
        const at = `${size.width}x${size.height}`;
        await page.setViewportSize(size);
        await datum.scrollIntoViewIfNeeded();
        expect(await horizontalOverflow(page), `no sideways scroll at ${at}`).toBeLessThanOrEqual(0);
        const name = `CUSTOMER-F34-birthday-on-${language.code}-${at}`;
        writeFileSync(test.info().outputPath(`${name}.png`), await capture(page, name));
      }
    });
  });
}
