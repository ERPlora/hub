// flow: FLOW-F11 FLOW-F25 FLOW-F31
// «Which data?» never offers two data by the same name (hub#3384): after «Send a message» with «Only if…» and «If it
// fails, carry on», who wrote the message and where it came from go by a name each, its failure code is offered once,
// whether it was skipped or failed reads «Skipped» and «Failed» («Se saltó», «Falló», hub#3412), and once inserted a
// datum keeps that name on its pill. The same after reading an expense, where the supplier on file and the name on the
// document were both «Supplier». In English and in Spanish, at the three sizes. Nothing is saved.
import { expect, type Page, test } from '@playwright/test';

import { expectInWords, lookUp, newAutomationIn, whichDataOfATask, withAppsOn } from './flow-helpers';
import { capturedFitting, THREE_SIZES } from './screen';

const KEY = 'FIX-FLOW-DATA-NAMES-APART';
const LANGUAGES = [
  {
    code: 'en',
    sent: '1. Send a WhatsApp to a customer',
    message: ['Who wrote it', 'Source', 'Skipped', 'Failed', 'Failure code'],
    read: 'Read an expense Expenses',
    expense: ['Supplier', 'Supplier name'],
  },
  {
    code: 'es',
    sent: '1. Enviar un WhatsApp a un cliente',
    message: ['Quién lo escribió', 'Origen', 'Se saltó', 'Falló', 'Código del fallo'],
    read: 'Leer un gasto Gastos',
    expense: ['Proveedor', 'Nombre del proveedor'],
  },
] as const;

/** The names «Which data?» offers, open on `page`, with no two alike. */
async function namesApart(page: Page): Promise<string[]> {
  const labels = page.locator('[data-testid=flow-picker] .flow-picker__label');
  await expect(labels.first()).toBeVisible();
  const names = await labels.allInnerTexts();
  expect(names.filter((name, at) => names.indexOf(name) !== at)).toEqual([]);
  return names;
}

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`no two data of «Which data?» read the same, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['whatsapp_inbox', 'expense', 'task'] }, async (page, context) => {
        const editor = await newAutomationIn(page, language.code);
        await editor.locator('[data-testid=flow-editor-add-message]').click();
        await editor.locator('[data-testid=flow-step-options-toggle-s1]').click();
        await editor.locator('[data-testid=flow-step-runif-s1]').click();
        await editor.locator('[data-testid=flow-step-onerror-s1]').click();
        await lookUp(editor, 's2', { operation: 'expense.expense.get', said: language.read });
        await whichDataOfATask(editor, 's3');

        const names = await namesApart(page);
        for (const name of language.message) expect(names).toContain(`${language.sent} › ${name}`);
        for (const name of language.expense) expect(names.filter((said) => said.startsWith('2. ') && said.endsWith(` › ${name}`))).toHaveLength(1);
        await expectInWords(page, context);

        for (const datum of ['s2.supplier_name', 's1.failed', 's1.origin']) {
          await page.locator(`[data-testid="flow-picker-steps.${datum}"]`).scrollIntoViewIfNeeded();
          await capturedFitting(page, `${KEY}-${datum.replace('.', '-')}-${language.code}-${at}`, at);
        }

        await page.locator('[data-testid="flow-picker-steps.s1.origin"]').click();
        await expect(page.locator('[data-testid=flow-picker] .flow-picker__label')).toHaveCount(0);
        const pill = editor.locator('[data-testid^=flow-step-param-s3-title-pill-]');
        await expect(pill).toHaveText(`${language.sent} › ${language.message[0]}`);
        await pill.scrollIntoViewIfNeeded();
        await capturedFitting(page, `${KEY}-pill-${language.code}-${at}`, at);
      });
    });
  }
}
