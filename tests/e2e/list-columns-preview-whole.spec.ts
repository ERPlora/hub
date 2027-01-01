// The preview of the first row in «Columns», for a list with more columns than the window holds side by side (Expenses,
// Kitchen › Tickets): every value, heading and document number reads whole at the three sizes, in Spanish and in
// English. Where the columns do not fit, the preview scrolls sideways, as the market's table previews do.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { forgetExpenses, insertExpense } from './expense-helpers';
import { api } from './hub-api';
import { cleanTickets } from './kitchen-helpers';
import { login, saveSessionForTheSweep, signedInSpanish } from './login';
import { inRoboto, measureInOneFont } from './one-font';
import { shown } from './page-on-view';
import { A } from './stack';
import { cutTexts } from './text-cut';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;
const EXPENSE = 'e2e-columns-preview';
const TICKET = 'E2E columns preview';
const LISTS = [
  { name: 'expenses', address: '/expense/expenses' },
  { name: 'kitchen tickets', address: '/kitchen/tickets' },
] as const;
const MODAL = 'ion-modal.data-table__columns-modal:not(.overlay-hidden)';

/** Each document number of the preview that starts on one line and ends on the next while narrower than its line. */
function splitCodes(modal: Locator): Promise<string[]> {
  return modal.locator('.data-table__preview').evaluate((table) => {
    const found: string[] = [];
    const walker = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      const line = node.parentElement?.getBoundingClientRect().width ?? 0;
      for (const match of text.matchAll(/[\p{L}\p{N}]*\d[\p{L}\p{N}]*(?:-[\p{L}\p{N}]+)+/gu)) {
        const at = match.index ?? 0;
        const char = (from: number) => {
          const range = document.createRange();
          range.setStart(node, from);
          range.setEnd(node, from + 1);
          return range.getBoundingClientRect();
        };
        const whole = document.createRange();
        whole.setStart(node, at);
        whole.setEnd(node, at + match[0].length);
        const wide = [...whole.getClientRects()].reduce((sum, rect) => sum + rect.width, 0);
        if (Math.abs(char(at).top - char(at + match[0].length - 1).top) > 2 && wide < line) found.push(match[0]);
      }
    }
    return found;
  });
}

async function walk(page: Page, language: string): Promise<void> {
  for (const list of LISTS) {
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.goto(`${A}${list.address}`);
      await shown(page).locator('.data-table [data-testid$="-columns"]:not([data-testid$="-more-columns"]):visible').first().click();
      const modal = page.locator(MODAL);
      await expect(modal.locator('.data-table__preview tbody tr')).toBeVisible();
      const where = `${list.name}, ${language}, ${size.width}x${size.height}`;
      await expect.poll(() => cutTexts(page, '', MODAL), { message: `texts cut in the preview of ${where}` }).toEqual([]);
      expect(await splitCodes(modal), `document numbers split in the preview of ${where}`).toEqual([]);
      await capture(page, `list-columns-preview-${list.name.replace(' ', '-')}-${language}-${size.width}x${size.height}`);
      await modal.locator('[data-testid$="-columns-close"]').click();
      await expect(modal).toBeHidden();
    }
  }
}

let context: BrowserContext;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/expense/expenses');
  await turnOnMissing(context, A, ['expense', 'kitchen'], turnedOn);
  insertExpense(EXPENSE, 'F-2026-000123', { supplier: 'Distribuciones Hosteleras del Centro SL', total: 123456 });
  const made = await api(context, A, 'POST', '/kitchen/tickets', { label: `${TICKET} 20270101-0005`, items: [{ name: 'Croquetas de jamón ibérico', notes: '' }] });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
});

test.afterAll(async () => {
  try {
    forgetExpenses([EXPENSE]);
    cleanTickets(TICKET);
    await turnOffTurnedOn(context, A, turnedOn);
  } finally {
    await context.close();
  }
});

test('«Columns» previews the first row of a crowded list whole, scrolling sideways, in Spanish at the three sizes', async ({ browser }) => {
  const { context: spanish, page } = await signedInSpanish(browser, SIZES[0], '/expense/expenses');
  try {
    await saveSessionForTheSweep(spanish);
    await measureInOneFont(spanish);
    await page.reload();
    expect(await inRoboto(page), 'measured in Roboto').toBe(true);
    await walk(page, 'es');
  } finally {
    await spanish.close();
  }
});

test('«Columns» previews the first row of a crowded list whole, scrolling sideways, in English at the three sizes', async () => {
  const page = await context.newPage();
  await measureInOneFont(context);
  await page.goto(`${A}/expense/expenses`);
  expect(await inRoboto(page), 'measured in Roboto').toBe(true);
  await walk(page, 'en');
});
