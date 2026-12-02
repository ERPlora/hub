// Quotes in Chrome (apps/invoice/WORKBOOK.md): INVOICE-F32, the owner changes the prefix of the quotes in Invoicing →
// Quotes; INVOICE-F28, they make a quote for a company with its card of Customers and two lines and another for a person
// by name only, and both show in the list with their number and «Pending»; INVOICE-F31, the company's is found and opened
// with its lines and totals; INVOICE-F29, it opens with its card, the card is taken away and its notes change, and the
// quote keeps the name and is no longer linked to the card; INVOICE-F30, the company accepts it and the person rejects theirs, and neither
// can be changed after. The quote numbering goes back as it was and what the run makes is deleted.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { cleanUp as cleanCards, createCard, pickCustomer } from './customer-helpers';
import { A, api, horizontalOverflow, login, psql, saveSessionForTheSweep, shown } from './helpers';
import { flowShots, openDialog } from './invoice-helpers';
import { stamp } from './sale-helpers';

const RUN = stamp();
const COMPANY = `e2e Presupuesto ${RUN}`;
const PERSON = `e2e Particular ${RUN}`;
const PREFIX = `E2E${RUN}`.slice(0, 20);

interface Numbering {
  prefix: string;
  format: string;
  next_number: string;
}

let before: Numbering | undefined;
/** The company's card in Customers, made for the run. */
let card: { id: string; name: string } | undefined;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/invoice/quotes');
  before = (await api<Numbering>(context, A, 'GET', '/invoice/quote_numbering')).data;
  card = await createCard(context, { name: COMPANY });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const made = `select id from invoice_quote where customer_name in ('${COMPANY}', '${PERSON}')`;
  psql(`delete from invoice_quoteline where quote_id in (${made}); delete from invoice_quote where id in (${made})`);
  cleanCards();
  if (!before) return;
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/invoice/quotes');
  const back = await api(context, A, 'POST', '/invoice/quote_numbering', { prefix: before.prefix, format: before.format });
  expect(back.status, 'the quote numbering back as it was').toBe(200);
  await context.close();
});

/** «New quote», filled with `customer` (its card, when it has one) and its `lines` (description and price, 1 unit at
 *  21 % unless said). */
async function makeQuote(page: Page, customer: string, lines: { description: string; price: string; quantity?: string }[], withCard?: { id: string; name: string }): Promise<void> {
  await shown(page).locator('[data-testid=quote-list-add]').click();
  const dialog = openDialog(page, 'quote-form');
  await expect(dialog).toBeVisible();
  if (withCard) await pickCustomer(page, dialog, withCard);
  await dialog.locator('[data-testid=quote-form-customer] input').fill(customer);
  for (const [index, line] of lines.entries()) {
    if (index > 0) await dialog.locator('[data-testid=invoice-lines-add]').click();
    const row = dialog.locator('[data-testid^=invoice-line-][data-testid$=-description]').nth(index);
    await row.locator('input').fill(line.description);
    const uid = (await row.getAttribute('data-testid'))?.split('-')[2];
    await dialog.locator(`[data-testid=invoice-line-${uid}-quantity] input`).fill(line.quantity ?? '1');
    await dialog.locator(`[data-testid=invoice-line-${uid}-price] input`).fill(line.price);
    await dialog.locator(`[data-testid=invoice-line-${uid}-tax-rate] input`).fill('21');
  }
  if (customer === COMPANY) {
    await flowShots(page, 'INVOICE-F28', async (p) => {
      await expect(openDialog(p, 'quote-form')).toBeVisible();
    });
  }
  await dialog.locator('[data-testid=quote-form-submit]').click();
  await expect(dialog).toBeHidden();
}

/** The listed quote of `customer`, found by the search. */
async function listed(page: Page, customer: string): Promise<Locator> {
  await shown(page).locator('[data-testid=quote-list-search] input').fill(customer);
  return shown(page).locator('[data-testid=quote-list-row]', { hasText: customer }).first();
}

/** Asks to mark the open quote `answer` and confirms it. */
async function answer(page: Page, number: string, answer: 'accepted' | 'rejected'): Promise<void> {
  await shown(page).locator(`[data-testid=quote-detail-${answer === 'accepted' ? 'accept' : 'reject'}]`).click();
  const confirm = page.locator('ion-modal').filter({ hasText: `Mark ${number} as ${answer}?` }).last();
  await expect(confirm).toBeVisible();
  await confirm.locator('.ep-form-modal__submit').click();
  await expect(confirm).toBeHidden();
}

test('INVOICE-F32, F28, F31, F29 and F30: quotes are numbered, made, found, changed and answered on the screens', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await saveSessionForTheSweep(page.context());

  // INVOICE-F32: the quotes start with the run's prefix from now on.
  await shown(page).locator('[data-testid=quote-numbering-open]').click();
  const numbering = openDialog(page, 'quote-numbering');
  await expect(numbering.locator('[data-testid=quote-numbering-next]')).toContainText(before?.next_number ?? 'PRE');
  await numbering.locator('[data-testid=quote-numbering-prefix] input').fill(PREFIX);
  await flowShots(page, 'INVOICE-F32', async (p) => {
    await expect(openDialog(p, 'quote-numbering')).toBeVisible();
  });
  await numbering.locator('[data-testid=quote-numbering-submit]').click();
  await expect(numbering).toBeHidden();

  // INVOICE-F28: 20 hours at 40 and 150 of material, and the person's by name only.
  await makeQuote(page, COMPANY, [
    { description: 'e2e Hours of painting and preparing the walls of the second floor', price: '40', quantity: '20' },
    { description: 'e2e Material', price: '150' },
  ], card);
  await makeQuote(page, PERSON, [{ description: 'e2e Visit', price: '60' }]);

  const row = await listed(page, COMPANY);
  await expect(row).toContainText(new RegExp(`${PREFIX}-\\d{4}-\\d{6}`));
  await expect(row.locator('[data-testid=quote-list-status]')).toHaveText('Pending');
  await expect(row).toContainText(/1[.,]149[.,]50/);
  await flowShots(page, 'INVOICE-F31-list', async (p) => {
    await expect(shown(p).locator('[data-testid=quote-list-row]', { hasText: COMPANY }).first()).toBeVisible();
  });

  // INVOICE-F31: its page, with its lines and its totals: 950.00 + 21 % = 1,149.50.
  await row.click();
  await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]+$/);
  const detail = shown(page);
  const number = (await detail.locator('[data-testid=quote-detail-title]').innerText()).replace('Quote ', '').trim();
  expect(number).toMatch(new RegExp(`^${PREFIX}-`));
  await expect(detail.locator('[data-testid=quote-detail-customer]')).toHaveText(COMPANY);
  await expect(detail.locator('[data-testid=invoice-line-row]')).toHaveCount(2);
  await expect(detail.locator('[data-testid=invoice-detail-total]')).toContainText(/1[.,]149[.,]50/);
  // A long line wraps on a phone instead of pushing the page sideways.
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(detail.locator('[data-testid=invoice-line-row]').first()).toBeVisible();
  expect(await horizontalOverflow(page), 'the lines fit the phone').toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await flowShots(page, 'INVOICE-F31', async (p) => {
    await expect(shown(p).locator('[data-testid=quote-detail-accept]')).toBeVisible();
  });

  // INVOICE-F29: it opens with its card; the card taken away and a note, saved; the page follows it.
  const id = page.url().split('/').at(-1) ?? '';
  const linked = async () => (await api<{ customer_id: string | null; customer_name: string }>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${id}`)).data;
  expect((await linked()).customer_id).toBe(card?.id);
  await detail.locator('[data-testid=quote-detail-edit]').click();
  const edit = openDialog(page, 'quote-form');
  await expect(edit.locator('[data-testid=quote-form-customer] input')).toHaveValue(COMPANY);
  await expect(edit.locator('[data-testid=customer-search-trigger]')).toContainText(COMPANY);
  await edit.locator('[data-testid=customer-search-trigger]').click();
  const search = page.locator('ion-modal[data-testid=customer-search-modal]');
  await search.locator('[data-testid=customer-search-remove]').click();
  await expect(search).toBeHidden();
  await edit.locator('[data-testid=quote-form-notes] input').fill('e2e Materials not included');
  await edit.locator('[data-testid=quote-form-submit]').click();
  await expect(edit).toBeHidden();
  await expect(detail.locator('[data-testid=quote-detail-notes]')).toHaveText('e2e Materials not included');
  expect(await linked()).toMatchObject({ customer_id: null, customer_name: COMPANY });

  // INVOICE-F30: accepted, it says who and when and no longer changes.
  await answer(page, number, 'accepted');
  await expect(detail.locator('[data-testid=quote-detail-status]')).toHaveText('Accepted');
  await expect(detail.locator('[data-testid=quote-detail-decided]')).toBeVisible();
  await expect(detail.locator('[data-testid=quote-detail-edit]')).toHaveCount(0);
  await flowShots(page, 'INVOICE-F30', async (p) => {
    await expect(shown(p).locator('[data-testid=quote-detail-decided]')).toBeVisible();
  });

  // The person's, rejected.
  await detail.locator('[data-testid=quote-detail-back]').click();
  const theirs = await listed(page, PERSON);
  await theirs.click();
  await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]+$/);
  const personNumber = (await shown(page).locator('[data-testid=quote-detail-title]').innerText()).replace('Quote ', '').trim();
  await answer(page, personNumber, 'rejected');
  await expect(shown(page).locator('[data-testid=quote-detail-status]')).toHaveText('Rejected');
  await expect(shown(page).locator('[data-testid=quote-detail-accept]')).toHaveCount(0);

  const statuses = psql(`select string_agg(status, ',' order by customer_name) from invoice_quote where customer_name in ('${COMPANY}', '${PERSON}')`);
  expect(statuses.trim()).toBe('rejected,accepted');
});
