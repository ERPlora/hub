// The preview of the first row in «Columns», for a list with more columns than the window holds side by side (Expenses,
// Kitchen › Tickets) or with a value longer than a column grows (Quotes, VeriFactu's queue and events): every value,
// heading and document number reads whole, a long value ends in «…» only as the list ends it, and no word of the name
// breaks inside, at the three sizes, on a phone of 320 and on one of 360 with the interface at 120 %, in Spanish and in
// English. Where the columns do not fit, the preview scrolls sideways, as the market's table previews do.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { forgetExpenses, insertExpense } from './expense-helpers';
import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, ensureIssuer, issueManualInvoice, snapshotSeries } from './invoice-helpers';
import { cleanTickets } from './kitchen-helpers';
import { login, saveSessionForTheSweep, signedInSpanish } from './login';
import { inRoboto, measureInOneFont } from './one-font';
import { shown } from './page-on-view';
import { A } from './stack';
import { cutTexts } from './text-cut';
import { atSize, WINDOW_SIZES } from './text-fits-sizes';

const EXPENSE = 'e2e-columns-preview';
/** One word wider than half a phone's preview: the name's column takes its width rather than break it. */
const SUPPLIER = 'Comercializadora de Electrodomésticos SL';
const TICKET = 'E2E columns preview';
/** Longer than a column grows (20 rem): the list ends it in «…», and so does its preview. */
const CUSTOMER = 'e2e Talleres y Reformas Hermanos Fernández-Villaverde SL';
const QUOTES = `select id from invoice_quote where customer_name = '${CUSTOMER}'`;
const LISTS = [
  { name: 'expenses', address: '/expense/expenses' },
  { name: 'kitchen tickets', address: '/kitchen/tickets' },
  { name: 'quotes', address: '/invoice/quotes' },
  { name: 'verifactu queue', address: '/verifactu/contingency' },
  { name: 'verifactu events', address: '/verifactu/events' },
] as const;
const MODAL = 'ion-modal.data-table__columns-modal:not(.overlay-hidden)';
/** Time for one walk: signing in, and each list opened, measured and captured at each size, on a loaded machine too. */
const WALK_MS = 60_000 + 15_000 * LISTS.length * WINDOW_SIZES.length;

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
    for (const size of WINDOW_SIZES) {
      await page.goto(`${A}${list.address}`);
      await atSize(page, size);
      await shown(page).locator('.data-table [data-testid$="-columns"]:not([data-testid$="-more-columns"]):visible').first().click();
      const modal = page.locator(MODAL);
      await expect(modal.locator('.data-table__preview tbody tr')).toBeVisible();
      const where = `${list.name}, ${language}, ${size.label}`;
      // Softly: one list cut does not hide the others.
      await expect.configure({ soft: true }).poll(() => cutTexts(page, '', MODAL), { message: `texts cut in the preview of ${where}` }).toEqual([]);
      expect.soft(await splitCodes(modal), `document numbers split in the preview of ${where}`).toEqual([]);
      await capture(page, `list-columns-preview-${list.name.replaceAll(' ', '-')}-${language}-${size.label}`);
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
  await turnOnMissing(context, A, ['expense', 'kitchen', 'invoice', 'verifactu'], turnedOn);
  insertExpense(EXPENSE, 'F-2026-000123', { supplier: SUPPLIER, total: 123456 });
  const made = await api(context, A, 'POST', '/kitchen/tickets', { label: `${TICKET} 20270101-0005`, items: [{ name: 'Croquetas de jamón ibérico', notes: '' }] });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  snapshotSeries();
  await ensureIssuer(context);
  await issueManualInvoice(context, CUSTOMER);
  const line = { description: 'Toldos motorizados para la terraza cubierta', quantity: '2', unit_price: 45000, tax_rate: '21' };
  const quote = await api(context, A, 'POST', '/invoice/quotes', { customer_name: CUSTOMER, lines: [line] });
  expect(quote.status, JSON.stringify(quote.data)).toBe(201);
});

test.afterAll(async () => {
  try {
    forgetExpenses([EXPENSE]);
    cleanTickets(TICKET);
    deleteQuotes(QUOTES);
    cleanInvoices();
    await turnOffTurnedOn(context, A, turnedOn);
  } finally {
    await context.close();
  }
});

test('«Columns» previews the first row of a crowded list whole, scrolling sideways, in Spanish at the three sizes, at 320 and at 360 with the interface at 120 %', async ({ browser }) => {
  test.setTimeout(WALK_MS);
  const { context: spanish, page } = await signedInSpanish(browser, WINDOW_SIZES[0], '/expense/expenses');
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

test('«Columns» previews the first row of a crowded list whole, scrolling sideways, in English at the three sizes, at 320 and at 360 with the interface at 120 %', async () => {
  test.setTimeout(WALK_MS);
  const page = await context.newPage();
  await measureInOneFont(context);
  await page.goto(`${A}/expense/expenses`);
  expect(await inRoboto(page), 'measured in Roboto').toBe(true);
  await walk(page, 'en');
});
