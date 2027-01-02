// What the Expenses specs share: the hooks of a spec that reads documents, the documents they upload, waiting for the
// server to keep them, the review that a document uploaded alone opens by itself, the list searched in Spanish, and a
// screen captured whole at each size.
import { type Browser, type BrowserContext, expect, type Page, test, type ViewportSize } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { capture } from './captures';
import { hostPage, saveSessionForTheSweep } from './login';
import { relayPassAndWait } from './outbox-relay';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { seededProvider, spend } from './provider-helpers';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { A } from './stack';
import { settled } from './still';

const READING = 'Este gasto aún se está leyendo';

/** The month in course as the period selector names it: «diciembre de 2026». */
export const monthInCourse = (): string =>
  new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(new Date());

/** The hooks of a spec that uploads documents and has them read: Invoicing and Expenses on for its tests (off again
 *  after them, if it turned them on), the assistant's provider started before them, and none of the month's readings of
 *  `a` spent before each test, so the spec runs again and again without using up the plan's. What it uploads goes away
 *  before and after it: `documents`, the names of its files, SQL-like (`expense-drop-%.pdf`). */
export function readingSpec(...documents: [string, ...string[]]): void {
  const turnedOn: string[] = [];
  let provider: Provider | undefined;

  test.beforeAll(async ({ browser }) => {
    provider = await seededProvider();
    const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
    await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
    await context.close();
    forgetDocuments(...documents);
  });

  test.beforeEach(() => spend(0));

  test.afterAll(async ({ browser }) => {
    try {
      forgetDocuments(...documents);
      const { context } = await hostPage(browser, A);
      await turnOffTurnedOn(context, A, turnedOn);
      await context.close();
    } finally {
      await provider?.close();
    }
  });
}

/** A one-page PDF of an invoice named `name`, printed by the browser: what the fake provider reads as Iberdrola's. */
export async function documentPdf(context: BrowserContext, name: string): Promise<Buffer> {
  const document = await context.newPage();
  await document.setContent(`<h1>Iberdrola Clientes</h1><p>${name} · E2E-2026-01 · 121,00 €</p>`);
  const pdf = await document.pdf();
  await document.close();
  return pdf;
}

/** The page as tall as its content, so a capture shows the whole screen and no blank under it: the scroller with the
 *  most left to scroll is the page's, never the side menu's. */
export async function fitToContent(page: Page, width: number): Promise<void> {
  const hidden = await page.evaluate(async () => {
    type Scrolling = HTMLElement & { getScrollElement(): Promise<HTMLElement> };
    const scrollers = await Promise.all([...document.querySelectorAll<Scrolling>('ion-content')].map((content) => content.getScrollElement()));
    return Math.max(0, ...scrollers.map((scroller) => scroller.scrollHeight - scroller.clientHeight));
  });
  const height = page.viewportSize()?.height ?? 1000;
  await page.setViewportSize({ width, height: height + Math.ceil(hidden) });
}

/** Expenses › Expenses in Spanish for the owner of `a`, at `size`, in all dates and searched for `search`, with the
 *  session kept for the visual sweep. The caller closes the context. */
export async function expensesSearched(browser: Browser, size: ViewportSize, search: string): Promise<{ context: BrowserContext; page: Page }> {
  const { context, page } = await localOwner(browser, size, { language: 'es' });
  try {
    await page.goto(`${A}/expense/expenses?period=all`);
    await saveSessionForTheSweep(context);
    await testid(page, 'expense-table-search').locator('input').fill(search);
    return { context, page };
  } catch (error) {
    await context.close();
    throw error;
  }
}

/** An unpaid expense on the Register, of `total` cents (121 € by default), written straight in the database: `key`,
 *  unique to it, names its document, `day` is an SQL date (today by default) and `due` its due date (none by default).
 *  `forgetExpenses` removes it. */
export function insertExpense(key: string, number: string, { supplier = 'Luz E2E', day = 'current_date', total = 12100, due = 'null' } = {}): void {
  psql(
    'insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date, due_date, total, ' +
      'withholding_amount, category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure, ' +
      'reading_attempts, registry_year, registry_number, confirmed_at, created_at, updated_at) values (gen_random_uuid(), ' +
      `'invoice', 'confirmed', '${supplier}', 'A95758389', '${number}', ${day}, ${due}, ${total}, 0, 'supplies', false, ` +
      `'e2e/${key}.pdf', 'e2e-${key}.pdf', 'application/pdf', 100, md5('${key}a') || md5('${key}b'), '', 1, 1990, ` +
      "(select coalesce(max(registry_number), 6) + 1 from expense_expense where registry_year = 1990), now(), now(), now())",
  );
}

interface Unconfirmed {
  kind: 'invoice' | 'receipt';
  status: 'reading' | 'to_review';
  supplier: string;
  /** An SQL date, or `null` while nothing has been read. */
  issueDate: string;
  total: number;
}

/** An expense not confirmed yet, written straight in the database: `key`, unique to it, names its document. Returns its
 *  id; `forgetExpenses` removes it. */
function unconfirmedExpense(key: string, { kind, status, supplier, issueDate, total }: Unconfirmed): string {
  return psql(
    'insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date, total, ' +
      'withholding_amount, category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure, ' +
      `reading_attempts, created_at, updated_at) values (gen_random_uuid(), '${kind}', '${status}', '${supplier}', '', '', ` +
      `${issueDate}, ${total}, 0, '', false, 'e2e/${key}.pdf', '${key}.pdf', 'application/pdf', 100, md5('${key}a') || ` +
      `md5('${key}b'), '', 1, now(), now()) returning id`,
  )
    .trim()
    .split('\n')[0];
}

/** An expense of `kind` waiting for its review, of 12,10 €, from `supplier`. Returns its id; `forgetExpenses` removes it. */
export function expenseToReview(key: string, kind: 'invoice' | 'receipt', supplier: string): string {
  return unconfirmedExpense(key, { kind, status: 'to_review', supplier, issueDate: 'current_date', total: 1210 });
}

/** A document just uploaded whose reading has not ended: nothing read from it yet. Returns its id; `forgetExpenses`
 *  removes it. The stack runs no reading, so it stays being read. */
export function expenseBeingRead(key: string): string {
  return unconfirmedExpense(key, { kind: 'invoice', status: 'reading', supplier: '', issueDate: 'null', total: 0 });
}

export function forgetExpenses(keys: readonly string[]): void {
  psql(`delete from expense_expense where file_key in (${keys.map((key) => `'e2e/${key}.pdf'`).join(', ')})`);
}

/** Removes the expenses whose document's name is SQL-like one of `names`, with the VAT its reading gave them: one left to
 *  review joins the queue of every spec that comes after. */
export function forgetDocuments(...names: string[]): void {
  const documents = `select id from expense_expense where ${names.map((name) => `file_name like '${name}'`).join(' or ')}`;
  psql(`delete from expense_expensetaxline where expense_id in (${documents}); delete from expense_expense where id in (${documents})`);
}

export async function snapAtSizes(page: Page, name: string, scheme: 'light' | 'dark', sizes: readonly ViewportSize[]): Promise<void> {
  for (const size of sizes) {
    await page.setViewportSize(size);
    await settled(page);
    await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
    expect(await horizontalOverflow(page), `${name} ${size.width}`).toBe(0);
    await fitToContent(page, size.width);
    await settled(page);
    await capture(page, `${name}-${size.width}-${scheme}`);
  }
}

/** The PDFs of `names`, to drop on the list or to pick with its upload button. */
export async function documentPdfs(context: BrowserContext, names: string[]): Promise<{ name: string; mimeType: string; buffer: Buffer }[]> {
  return Promise.all(names.map(async (name) => ({ name, mimeType: 'application/pdf', buffer: await documentPdf(context, name) })));
}

/** Resolves once `count` uploads have been answered with a 200. */
export function uploaded(page: Page, count: number): Promise<void> {
  let answered = 0;
  return new Promise((resolve) => {
    page.on('response', (response) => {
      if (!response.url().includes('/api/expense/expenses/upload') || response.status() !== 200) return;
      answered += 1;
      if (answered === count) resolve();
    });
  });
}

/** The review of `name`, opened by itself after its upload: the document in sight and the data loading while it is read. */
export async function expectReviewWhileReading(page: Page, name: string): Promise<void> {
  await expect(page).toHaveURL(/\/expense\/expenses\/[0-9a-f-]{36}$/);
  await expect(shown(page)).toContainText(name);
  await expect(shown(page).getByText(READING, { exact: true })).toBeVisible();
  await expect(shown(page).getByTestId('expense-readonly')).toHaveAttribute('aria-busy', 'true');
  await expect(shown(page).getByTestId('expense-document-pdf').locator('canvas').first()).toBeVisible();
}

/** Ends the reading and waits for the open review to fill its form by itself, without reloading the page. */
export async function expectReviewFilledByReading(page: Page): Promise<void> {
  await page.evaluate(() => Object.assign(window, { expenseReviewNotReloaded: true }));
  await relayPassAndWait('a');
  await expect(shown(page).getByTestId('expense-form-number').locator('input')).toHaveValue('E2E-2026-01');
  await expect(shown(page).getByTestId('expense-form-supplier').locator('input')).toHaveValue('Iberdrola Clientes');
  await expect(shown(page).getByText(READING, { exact: true })).toHaveCount(0);
  await expect(shown(page).getByTestId('expense-readonly')).toHaveCount(0);
  expect(await page.evaluate(() => 'expenseReviewNotReloaded' in window)).toBe(true);
}
