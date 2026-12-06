// What the browser tests of the assistant on a quote's sheet share (INVOICE-F40, INVOICE-F41): the sheet's tool, the
// three sizes, the sheet's paper, a new quote opened, and the assistant's panel closed back onto the sheet.
import { expect, type Locator, type Page } from '@playwright/test';

import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { panel } from './assistant-panel';

export const TOOL = 'invoice_sheet_propose';

export const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
];

export const quoteSheet = (page: Page): Locator => shown(page).locator('[data-testid=quote-sheet-paper]');

/** The sheet of a new quote, painted and still. */
export async function openNewQuote(page: Page): Promise<void> {
  await login(page, A, '/invoice/quotes/new');
  await expect(quoteSheet(page)).toBeVisible();
  await untilStill(page, 'the new quote');
}

export async function closePanel(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
  await untilStill(page, 'the sheet, the panel closed');
}
