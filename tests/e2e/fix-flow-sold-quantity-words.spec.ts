// flow: FLOW-F11 SALE-F43
// After looking for the lines of the sales, «Which data?» names how much of a line counts as sold in the screen's
// language (hub#4871): «Quantity sold», «Cantidad vendida», never its internal name. In English and in Spanish, at the
// three sizes. Nothing is saved.
import { expect, test } from '@playwright/test';

import { lookUp, newAutomationIn, whichDataOfATask, withAppsOn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { capturedFitting, THREE_SIZES } from './screen';

const KEY = 'FIX-FLOW-SOLD-QUANTITY-WORDS';
const LANGUAGES = [
  { code: 'en', read: 'Look for the lines of the sales Sales & POS', said: '1. Look for the lines of the sales › Quantity sold' },
  { code: 'es', read: 'Buscar las líneas de las ventas Ventas / TPV', said: '1. Buscar las líneas de las ventas › Cantidad vendida' },
] as const;

for (const language of LANGUAGES) {
  for (const size of THREE_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`«Which data?» names the quantity sold of a line, in ${language.code} at ${at}`, async ({ browser }) => {
      await withAppsOn({ browser, viewport: size, apps: ['sale', 'task'] }, async (page, context) => {
        await saveSessionForTheSweep(context);
        const editor = await newAutomationIn(page, language.code);
        await lookUp(editor, 's1', { operation: 'sale.sale_line.list', said: language.read });
        await whichDataOfATask(editor, 's2');

        const sold = page.locator('[data-testid="flow-picker-steps.s1.sold_quantity"]');
        await sold.scrollIntoViewIfNeeded();
        await expect(sold.locator('.flow-picker__label')).toHaveText(language.said);
        await capturedFitting(page, `${KEY}-${language.code}-${at}`, at);
      });
    });
  }
}
