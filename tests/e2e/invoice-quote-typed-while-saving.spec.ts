// What is written on a quote's sheet while «Save» waits for the server stays there, in Chrome (apps/invoice/WORKBOOK.md):
// on a saved quote (INVOICE-F29) the description goes on being typed and an item is added, Back asks before leaving, and
// the next «Save» sends them; a new one (INVOICE-F36) takes what was written to its own page. The answer of the save is
// held until the writing is done, as a slow connection does. What the run makes is deleted.
// flow: INVOICE-F29, INVOICE-F36
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { deleteQuotes } from './invoice-helpers';
import { quoteSheet as sheet } from './invoice-sheet-proposals';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { askedQuestion } from './unsaved-back-helpers';

const CUSTOMER = `e2e Guardado lento ${stamp()}`;
const UPDATE = '/api/invoice/quotes/update';
const CREATE = '/api/invoice/quotes';

interface Saved {
  customer_name: string;
  lines: { description: string }[];
}

test.afterAll(() => deleteQuotes(`select id from invoice_quote where customer_name like '${CUSTOMER}%'`));

const field = (page: Page, hook: string): Locator => sheet(page).locator(`[data-testid=${hook}]`);
const saveButton = (page: Page): Locator => shown(page).locator('[data-testid=quote-sheet-save]');

/** Presses «Save», does `write` once the server has answered and before the page hears it, and lets the page hear it. */
async function writeWhileSaving(page: Page, path: string, write: () => Promise<void>): Promise<void> {
  let release = () => {};
  const written = new Promise<void>((resolve) => (release = resolve));
  let reached = () => {};
  const answered = new Promise<void>((resolve) => (reached = resolve));
  const only = (url: URL) => url.pathname === path;
  await page.route(only, async (route) => {
    const response = await route.fetch();
    reached();
    await written;
    await route.fulfill({ response });
  });
  await saveButton(page).click();
  await answered;
  await write();
  const heard = page.waitForResponse((response) => only(new URL(response.url())));
  release();
  await heard;
  await page.unroute(only);
}

const savedQuote = async (page: Page, id: string): Promise<Saved> =>
  (await api<Saved>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${id}`)).data;

for (const size of THREE_SIZES) {
  test(`INVOICE-F29 at ${size.width}: what is written while a quote is saved stays, asks before leaving and goes with the next Save`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');
    const made = await api<{ id: string }>(page.context(), A, 'POST', '/invoice/quotes', {
      customer_name: `${CUSTOMER} ${size.width}`,
      lines: [{ description: 'Slow', quantity: '1', unit_price: 10000, tax_rate: '21' }],
    });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    await page.goto(`${A}/invoice/quotes/${made.data.id}`);
    const description = field(page, 'sheet-row-1-description');
    await description.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' day');
    await writeWhileSaving(page, UPDATE, async () => {
      await field(page, 'sheet-add-item').click();
      await field(page, 'sheet-row-2-description').fill('Added meanwhile');
      await field(page, 'sheet-row-2-price').fill('50');
      await description.click();
      await page.keyboard.press('End');
      await page.keyboard.type(' with');
    });
    // The writing goes on where it was.
    await expect(shown(page).locator('[data-testid=quote-sheet-save]')).toBeEnabled();
    await page.keyboard.type(' scrolling');
    await expect(description).toHaveValue('Slow day with scrolling');
    await expect(field(page, 'sheet-row-2-description')).toHaveValue('Added meanwhile');
    await capture(page, `APP-INVOICE-F29-typed-while-saving-${size.width}`);

    const ask = await askedQuestion(page, () => shown(page).locator('[data-testid=topbar-back]').click());
    await ask.locator('.ep-form-modal__cancel').click();
    await expect(ask).toBeHidden();
    expect((await savedQuote(page, made.data.id)).lines.map((line) => line.description)).toEqual(['Slow day']);
    await saveButton(page).click();
    await expect.poll(async () => (await savedQuote(page, made.data.id)).lines.map((line) => line.description)).toEqual(['Slow day with scrolling', 'Added meanwhile']);
  });
}

test('INVOICE-F36: what is written while a new quote is saved goes with it to its own page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes/new');
  await field(page, 'sheet-customer-name').fill(`${CUSTOMER} new`);
  await field(page, 'sheet-row-1-description').fill('Slow');
  await field(page, 'sheet-row-1-price').fill('100');
  await writeWhileSaving(page, CREATE, async () => {
    await field(page, 'sheet-row-1-description').fill('Slow, written during the save');
    await field(page, 'sheet-row-1-price').fill('250');
  });
  await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}$/);
  const id = page.url().split('/').at(-1) ?? '';
  await expect(shown(page).locator('[data-testid=quote-sheet-status]')).toHaveText('Draft');
  await expect(field(page, 'sheet-row-1-description')).toHaveValue('Slow, written during the save');
  await expect(field(page, 'sheet-totals-total')).toContainText(/302[.,]50/);
  await capture(page, 'APP-INVOICE-F36-typed-while-saving-1440');
  expect((await savedQuote(page, id)).lines.map((line) => line.description)).toEqual(['Slow']);
  await saveButton(page).click();
  await expect.poll(async () => (await savedQuote(page, id)).lines.map((line) => line.description)).toEqual(['Slow, written during the save']);
});
