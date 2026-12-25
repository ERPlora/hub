// The links between a quote and its invoices, for whoever may not open the other document (apps/invoice/WORKBOOK.md): the
// employee reads on her quote the number of the invoice the owner issued, with a button only for the one she issued
// (INVOICE-F31), and a person of the accountancy firm reads the number of the quote on its invoice, without a link
// (INVOICE-F17). The owner is the positive control: both open. Each one is captured in the three sizes. The employee
// plays the firm with a role of the business made from it, taken away after; what the run makes is deleted.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { uniqueName } from './business';
import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, issuedIds, readyToInvoice } from './invoice-helpers';
import { hostPage } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { stamp } from './sale-helpers';
import { A } from './stack';

const CUSTOMER = `e2e Enlaces ${stamp()}`;
const HOURS = { description: 'Hours of work', quantity: '2', unit_price: 4000, tax_rate: '21' };
const RECIPIENT = { customer_name: CUSTOMER, customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3' };

interface Linked {
  id: string;
  number: string;
}
interface QuoteOut extends Linked {
  invoices: Linked[];
}

type Signed = Awaited<ReturnType<typeof hostPage>>;
type Context = Signed['context'];

async function sent<T>(context: Context, path: string, body: unknown): Promise<T> {
  const answer = await api<T>(context, A, 'POST', path, body);
  expect(answer.status, JSON.stringify(answer.data)).toBeLessThan(300);
  return answer.data;
}

/** Invoices one hour of `quote` as whoever `context` is signed in as. */
async function invoiceAnHour(context: Context, quote: Linked): Promise<QuoteOut> {
  const lines = [{ ...HOURS, quantity: '1', quote_position: 1 }];
  const done = await sent<QuoteOut>(context, '/invoice/quotes/convert', { quote_id: quote.id, lines, ...RECIPIENT });
  done.invoices.forEach((invoice) => issuedIds.add(invoice.id));
  return done;
}

/** `use` with a person whose role is the accountancy firm's; the employee's own role comes back after it. */
async function asTheFirm(browser: Browser, owner: Context, next: string, use: (page: Page) => Promise<void>): Promise<void> {
  const person = psql(`select username from auth_user where email = '${EMPLOYEE.email}'`);
  const { key: role } = await sent<{ key: string }>(owner, '/roles', { based_on: 'hub_accountant', name: uniqueName('Gestoría') });
  try {
    await sent(owner, '/roles/assign', { person, role });
    const firm = await hostPage(browser, A, { credentials: EMPLOYEE, next });
    try {
      await use(firm.page);
    } finally {
      await firm.context.close();
    }
  } finally {
    await sent(owner, '/roles/assign', { person, role: 'hub_employee' });
    await sent(owner, '/roles/delete', { role });
  }
}

async function captured(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of FLEET_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await ready();
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
}

const numbers = (quote: QuoteOut): string[] => quote.invoices.map((invoice) => invoice.number);

let owner: Context;
let employee: Signed;
let quote: QuoteOut;

test.beforeAll(async ({ browser }) => {
  owner = await readyToInvoice(browser);
  employee = await hostPage(browser, A, { credentials: EMPLOYEE, next: '/invoice/quotes' });
  const made = await sent<Linked>(employee.context, '/invoice/quotes', { customer_name: CUSTOMER, lines: [HOURS] });
  await sent(employee.context, '/invoice/quotes/accept', { quote_id: made.id });
  await invoiceAnHour(owner, made);
  quote = await invoiceAnHour(employee.context, made);
});

test.afterAll(async () => {
  await employee?.context.close();
  await owner?.close();
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
});

test('INVOICE-F31: the employee reads the number of every invoice of the quote and opens only hers', async () => {
  test.setTimeout(180_000);
  const { page } = employee;
  const [theirs, hers] = numbers(quote);
  await page.goto(`${A}/invoice/quotes/${quote.id}`);
  const notice = shown(page).locator('[data-testid=quote-sheet-answered]');
  const links = shown(page).locator('[data-testid=quote-sheet-invoice-link]');
  await captured(page, 'invoice-links-employee-quote', async () => {
    await expect(notice).toContainText(theirs);
    await expect(notice).toContainText(hers);
    await expect(links).toHaveText([hers]);
  });
  await links.first().click();
  await expect(shown(page).locator('[data-testid=invoice-document-quote-link]')).toHaveText(quote.number);
});

test('INVOICE-F17: the accountancy firm reads the number of the quote of an invoice, without a link', async ({ browser }) => {
  test.setTimeout(180_000);
  await asTheFirm(browser, owner, `/invoice/invoices/${quote.invoices[0].id}`, async (page) => {
    const fact = shown(page).locator('[data-testid=invoice-document-quote]');
    await captured(page, 'invoice-links-firm-invoice', async () => {
      await expect(fact).toHaveText(quote.number);
      await expect(fact.locator('a')).toHaveCount(0);
    });
  });
});

test('INVOICE-F31 and F17: whoever may open both goes from the quote to each invoice and back', async () => {
  test.setTimeout(180_000);
  const page = await owner.newPage();
  await page.goto(`${A}/invoice/quotes/${quote.id}`);
  const links = shown(page).locator('[data-testid=quote-sheet-invoice-link]');
  await captured(page, 'invoice-links-owner-quote', () => expect(links).toHaveText(numbers(quote)));
  await links.last().click();
  const back = shown(page).locator('[data-testid=invoice-document-quote-link]');
  await captured(page, 'invoice-links-owner-invoice', () => expect(back).toHaveText(quote.number));
  await back.click();
  await expect(links).toHaveText(numbers(quote));
});
