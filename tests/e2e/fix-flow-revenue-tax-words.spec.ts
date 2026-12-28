// flow: FLOW-F11 SALE-F28
// After looking for sales, «Which data?» names the taxable base and the tax a sale counts as sold in the screen's
// language (hub#5100): «Taxable base of revenue», «Impuestos de los ingresos», never their internal names. In English
// and in Spanish, at the three sizes. Nothing is saved.
import { expect, test } from '@playwright/test';

import { lookUp, newAutomationIn, whichDataOfATask, withAppsOn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { capturedFitting, THREE_SIZES } from './screen';

const KEY = 'FIX-FLOW-REVENUE-TAX-WORDS';
const LANGUAGES = [
  {
    code: 'en',
    read: 'Look for sales Sales & POS',
    base: '1. Look for sales › Taxable base of revenue',
    tax: '1. Look for sales › Tax of revenue',
  },
  {
    code: 'es',
    read: 'Buscar ventas Ventas / TPV',
    base: '1. Buscar ventas › Base imponible de los ingresos',
    tax: '1. Buscar ventas › Impuestos de los ingresos',
  },
] as const;

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`«Which data?» names the base and the tax of what a sale sold, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['sale', 'task'] }, async (page, context) => {
        await saveSessionForTheSweep(context);
        const editor = await newAutomationIn(page, language.code);
        await lookUp(editor, 's1', { operation: 'sale.sale.list', said: language.read });
        await whichDataOfATask(editor, 's2');

        const base = page.locator('[data-testid="flow-picker-steps.s1.revenue_base"]');
        const tax = page.locator('[data-testid="flow-picker-steps.s1.revenue_tax"]');
        await tax.scrollIntoViewIfNeeded();
        await expect(base.locator('.flow-picker__label')).toHaveText(language.base);
        await expect(tax.locator('.flow-picker__label')).toHaveText(language.tax);
        await capturedFitting(page, `${KEY}-${language.code}-${at}`, at);
      });
    });
  }
}
