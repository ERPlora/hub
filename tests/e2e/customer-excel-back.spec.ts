// flow: CUSTOMER-F08 — the Excel the list downloads, with the stage by the name the app shows and the headers in the
// language of the Hub, is imported back: the card returns with the same stage.
import { type Browser, expect, test } from '@playwright/test';

import { cleanUp, createCard, customersReady, e2eName, rowNamed, searchList, spanishMobile } from './customer-helpers';
import { api } from './hub-api';
import { downloadFrom, importInto } from './list-tools-helpers';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { capturedAtEachSize } from './screen';
import { A } from './stack';

const LIST = '/customer/customers';

test.afterAll(() => cleanUp());

const LANGUAGES = [
  { language: 'es', signedIn: (browser: Browser) => signedInSpanish(browser, { width: 1440, height: 900 }, LIST), stage: 'En riesgo', summary: 'Importación: 1 fila — 1 creada, 0 omitidas.' },
  { language: 'en', signedIn: (browser: Browser) => hostPage(browser, A, { next: LIST }), stage: 'At risk', summary: 'Import: 1 row — 1 created, 0 skipped.' },
];

for (const { language, signedIn, stage, summary } of LANGUAGES) {
  test(`CUSTOMER-F08: the Excel downloaded from the list is imported back with its stage (${language})`, async ({ browser }) => {
    const { context, page } = await signedIn(browser);
    await saveSessionForTheSweep(context);
    await customersReady(page);
    const name = e2eName(`Excel ${language}`);
    const { id } = await createCard(context, { name, phone: spanishMobile(), lifecycle_stage: 'at_risk' });
    await searchList(page, 'customer-list', name);
    await expect(rowNamed(page, 'customer-list', name)).toBeVisible();
    const file = await downloadFrom(page, 'customer-list', 'xlsx');
    const path = test.info().outputPath('customers.xlsx');
    await file.saveAs(path);

    expect((await api(context, A, 'POST', '/customer/customers/delete', { id })).status).toBe(200);
    await expect(rowNamed(page, 'customer-list', name)).toHaveCount(0);
    await importInto(page, 'customer-list', path);

    const report = shown(page).locator('[data-testid=customer-import-report]');
    await expect(report.locator('[data-testid=customer-import-summary]')).toHaveText(summary);
    await expect(report.locator('[data-testid=customer-import-skipped]')).toHaveCount(0);
    await expect(rowNamed(page, 'customer-list', name).locator('[data-testid=customer-list-stage]')).toHaveText(stage);
    await capturedAtEachSize(page, `customer-excel-back-${language}`, 'customer-import-report');
    await context.close();
  });
}
