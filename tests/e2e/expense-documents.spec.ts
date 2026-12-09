import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { capture } from './captures';
import { documentPdf, expectReviewFilledByReading, expectReviewWhileReading } from './expense-helpers';
import { hostPage, signedInSpanish } from './login';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { relayPassAndWait } from './outbox-relay';
import { horizontalOverflow, shown } from './page-on-view';
import { seededProvider, spend } from './provider-helpers';
import { psql } from './psql';
import { A } from './stack';
import { settled } from './still';

const SIZES = [390, 820, 1280] as const;
const SCHEMES = ['light', 'dark'] as const;
const turnedOn: string[] = [];
let provider: Provider | undefined;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  provider = await seededProvider();
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  try {
    const { context } = await hostPage(browser, A);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  } finally {
    await provider?.close();
  }
});

async function snap(page: Page, name: string): Promise<void> {
  await settled(page);
  expect(await horizontalOverflow(page), name).toBe(0);
  await capture(page, name);
}

async function snapAtSizes(page: Page, name: string): Promise<void> {
  const original = page.viewportSize();
  for (const width of SIZES) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await snap(page, `${name}-${width}-light`);
  }
  if (original) await page.setViewportSize(original);
}

async function documentReady(page: Page): Promise<void> {
  await expect(shown(page).getByTestId('expense-document-pdf').locator('canvas').first()).toBeVisible();
}

// The fake provider dates every document on 2026-12-05: its month is named so the figures do not move with the clock.
const READ_MONTH = '2026-12';

async function balance(page: Page, width: number, scheme: string): Promise<void> {
  await page.goto(`/expense/dashboard?period=${READ_MONTH}`);
  await expect(shown(page).getByTestId('expense-balance-expenses')).toBeVisible();
  await expect(shown(page).getByTestId('expense-balance-expenses').locator('.ep-stat-card__value')).toContainText('100,00');
  await expect(shown(page).getByTestId('expense-balance-vat')).toContainText('IVA a compensar');
  await snap(page, `expense-balance-${width}-${scheme}`);
}

async function expectFooterClear(page: Page): Promise<void> {
  const total = shown(page).getByTestId('expense-form-total');
  await total.scrollIntoViewIfNeeded();
  const field = await total.boundingBox();
  const footer = await shown(page).locator('.expense-review__actions').boundingBox();
  expect(field).not.toBeNull();
  expect(footer).not.toBeNull();
  expect(field!.y + field!.height).toBeLessThanOrEqual(footer!.y);
}

/** The row of `name` says `status`: in the row, or under it on a page too narrow for the column. */
async function expectStatus(page: Page, name: string, status: string): Promise<void> {
  const row = shown(page).getByTestId('expense-table-row').filter({ hasText: name }).first();
  await expectInOpenedRow(page, row, async (opened) => expect(opened.getByText(status, { exact: true }).first()).toBeVisible(ONE_LOOK));
}

async function uploadDocument(page: Page, context: BrowserContext, name: string): Promise<void> {
  const pdf = await documentPdf(context, name);
  const uploaded = page.waitForResponse((response) => response.url().includes('/api/expense/expenses/upload') && response.status() === 200);
  await shown(page).getByTestId('expense-file-input').setInputFiles({ name, mimeType: 'application/pdf', buffer: pdf });
  await uploaded;
}

async function captureLinkedPages(page: Page): Promise<void> {
  await page.goto('/expense/suppliers');
  await expect(shown(page).locator('.data-table')).toContainText('Iberdrola Clientes');
  await snapAtSizes(page, 'expense-suppliers');
  await page.goto('/files?shown_by=expense');
  await expect(shown(page).getByTestId('files-folder-select')).toContainText('Gastos');
  await expect(shown(page).getByTestId('files-items')).toContainText('2026');
  await snapAtSizes(page, 'expense-files-root');
  await page.goto('/files?shown_by=expense&folder=2026%2Finvoices');
  await expect(shown(page).locator('.files-crumbs')).toContainText('Archivos');
  await expect(shown(page).locator('.files-crumbs')).toContainText('Gastos');
  await expect(shown(page).locator('.files-crumbs')).toContainText('Facturas recibidas');
  await expect.poll(async () => shown(page).getByTestId('files-folder-select').locator('ion-select').evaluate(
    (element) => (element as HTMLElement & { selectedText?: string }).selectedText,
  )).toBe('Facturas recibidas');
  await snapAtSizes(page, 'expense-files');
  await page.goto('/');
  const panel = shown(page).locator('.expense-panel');
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId('expense-panel-balance')).toHaveAttribute('data-state', 'ready');
  await expect(panel.getByTestId('expense-panel-review')).toContainText('0 por revisar');
  await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
  await panel.scrollIntoViewIfNeeded();
  await snapAtSizes(page, 'expense-home');
}

async function captureConfirmed(page: Page, size: { width: number; scheme: string }, corrected: boolean): Promise<boolean> {
  await snap(page, `expense-list-${size.width}-${size.scheme}`);
  await balance(page, size.width, size.scheme);
  await page.goto(`/expense/expenses?period=${READ_MONTH}`);
  await shown(page).getByText('Iberdrola Clientes', { exact: true }).first().click();
  await expect(shown(page).getByTestId('expense-readonly')).toBeVisible();
  await expect(shown(page).getByTestId('expense-confirm')).toHaveCount(0);
  if (!corrected) {
    const edit = page.getByTestId('expense-edit');
    if (!await edit.isVisible()) await shown(page).getByTestId('topbar-more').click();
    await edit.click();
    await shown(page).getByTestId('expense-form-number').locator('input').fill('E2E-2026-01-EDIT');
    await shown(page).getByTestId('expense-save').click();
    await expect(shown(page).getByTestId('expense-readonly-number')).toContainText('E2E-2026-01-EDIT');
  }
  const toast = page.getByTestId('toast');
  if (await toast.isVisible()) {
    await toast.focus();
    await page.keyboard.press('Escape');
  }
  await expect(page.getByText('Gasto guardado', { exact: true })).toBeHidden();
  await documentReady(page);
  await snap(page, `expense-review-${size.width}-${size.scheme}`);
  if (size.scheme === 'light' || size.width === 390) {
    await page.emulateMedia({ colorScheme: 'light' });
    await snap(page, `expense-confirmed-${size.width}-light`);
    if (size.scheme === 'dark') await page.emulateMedia({ colorScheme: 'dark' });
  }
  return true;
}

test('EXPENSE-F01/F04/F08/F12: the complete expense flow at three sizes in both themes', async ({ browser }) => {
  test.setTimeout(600_000);
  let reviewed = false;
  let corrected = false;
  let linkedCaptured = false;
  for (const width of SIZES) {
    for (const scheme of SCHEMES) {
      const { context, page } = await signedInSpanish(browser, { width, height: width === 390 ? 844 : 1000 }, '/expense/expenses');
      try {
        context.setDefaultTimeout(30_000);
        await page.emulateMedia({ colorScheme: scheme });
        await expect(page.locator('html')).toHaveClass(scheme === 'dark' ? /ion-palette-dark/ : /^(?!.*ion-palette-dark)/);
        if (!reviewed) {
          await expect(shown(page).locator('.data-table')).toContainText('No hay gastos en este periodo');
          await snapAtSizes(page, 'expense-empty');
          await uploadDocument(page, context, 'expense-e2e.pdf');
          await expectReviewWhileReading(page, 'expense-e2e.pdf');
          await expectReviewFilledByReading(page);
          expect(psql("select status || '|' || reading_failure || '|' || reading_attempts::text from expense_expense where file_name = 'expense-e2e.pdf'")).toBe('to_review||1');
          expect(provider?.seen.filter((seen) => seen.path === '/v1/chat/completions')).not.toHaveLength(0);
          await documentReady(page);
          await snap(page, `expense-review-${width}-${scheme}`);
          await expectFooterClear(page);
          await shown(page).getByTestId('expense-confirm').click();
          await expect(shown(page).getByTestId('expense-review-complete')).toContainText('Todo revisado');
          await snapAtSizes(page, 'expense-complete');
          await shown(page).getByTestId('expense-review-balance').click();
          await balance(page, width, scheme);
          reviewed = true;
        } else {
          corrected = await captureConfirmed(page, { width, scheme }, corrected);
        }
        if (reviewed && !linkedCaptured) {
          await captureLinkedPages(page);
          linkedCaptured = true;
        }
        await page.goto(`/expense/expenses?period=${READ_MONTH}`);
        await expect(shown(page).locator('.data-table')).toContainText('Iberdrola Clientes');
        await snap(page, `expense-list-${width}-${scheme}`);
      } finally {
        await context.close();
      }
    }
  }
});

test('EXPENSE-F03: three confirmations keep the whole review batch summary', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, '/expense/expenses');
  context.setDefaultTimeout(30_000);
  try {
    const names = ['expense-batch-1.pdf', 'expense-batch-2.pdf', 'expense-batch-3.pdf'];
    const files = await Promise.all(names.map(async (name) => ({ name, mimeType: 'application/pdf', buffer: await documentPdf(context, name) })));
    await shown(page).getByTestId('expense-file-input').setInputFiles(files);
    await expect(shown(page).locator('.data-table')).toContainText('Leyendo');
    await relayPassAndWait('a');
    await page.goto('/expense/expenses?status=to_review&period=all');
    await shown(page).getByText('Iberdrola Clientes', { exact: true }).first().click();
    for (const index of names.keys()) {
      await expect(shown(page).getByTestId('expense-form')).toBeVisible();
      await shown(page).getByTestId('expense-form-number').locator('input').fill(`BATCH-2026-${index + 1}`);
      const previous = page.url();
      await shown(page).getByTestId('expense-confirm').click();
      if (index < names.length - 1) await expect(page).not.toHaveURL(previous);
      else await expect(shown(page).getByTestId('expense-review-complete')).toBeVisible();
      expect(psql("select count(*) from expense_expense where file_name like 'expense-batch-%.pdf' and status = 'confirmed'")).toBe(String(index + 1));
    }
    const complete = shown(page).getByTestId('expense-review-complete');
    await expect(complete).toContainText('3 gastos registrados');
    await expect(complete).toContainText('363,00');
    await expect(complete).toContainText('63,00');
    await snapAtSizes(page, 'expense-complete-three');
  } finally {
    await context.close();
  }
});

async function chooseKind(page: Page, kind: string): Promise<void> {
  await shown(page).getByTestId('expense-period-type').click();
  await page.locator('ion-select-popover ion-radio').filter({ hasText: kind }).click();
  await expect(page.locator('ion-select-popover')).toHaveCount(0);
}

test('EXPENSE-F12: the period selector moves the Panel and follows a category into the list', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, `/expense/dashboard?period=${READ_MONTH}`);
  context.setDefaultTimeout(30_000);
  try {
    const current = shown(page).getByTestId('expense-period-current');
    const range = shown(page).locator('.expense-report__range');
    await expect(current).toHaveText('diciembre de 2026');
    await expect(range).toHaveText('1/12/2026 – 31/12/2026');
    await expect(shown(page).getByTestId('expense-category-supplies')).toBeVisible();
    await snapAtSizes(page, 'expense-period-balance-month');
    await shown(page).getByTestId('expense-period-previous').click();
    await expect(current).toHaveText('noviembre de 2026');
    await chooseKind(page, 'Trimestre');
    await expect(current).toHaveText('4.º trimestre de 2026');
    await expect(range).toHaveText('1/10/2026 – 31/12/2026');
    await snapAtSizes(page, 'expense-period-balance-quarter');
    await shown(page).getByTestId('expense-period-previous').click();
    await expect(current).toHaveText('3.er trimestre de 2026');
    await chooseKind(page, 'Semestre');
    await expect(current).toHaveText('2.º semestre de 2026');
    await shown(page).getByTestId('expense-period-previous').click();
    await expect(current).toHaveText('1.er semestre de 2026');
    await shown(page).getByTestId('expense-period-next').click();
    await expect(current).toHaveText('2.º semestre de 2026');
    await expect(range).toHaveText('1/7/2026 – 31/12/2026');
    await expect(shown(page).getByTestId('expense-category-supplies')).toBeVisible();
    await snapAtSizes(page, 'expense-period-balance-half');
    await chooseKind(page, 'Año');
    await expect(current).toHaveText('2026');
    await shown(page).getByTestId('expense-period-previous').click();
    await expect(current).toHaveText('2025');
    await expect(range).toHaveText('1/1/2025 – 31/12/2025');
    await expect(shown(page).getByTestId('expense-balance-expenses').locator('.ep-stat-card__value')).toHaveText(/^0,00\s*€$/);
    await snapAtSizes(page, 'expense-period-balance-year');
    await shown(page).getByTestId('expense-period-next').click();
    await expect(current).toHaveText('2026');
    await expect(shown(page).getByTestId('expense-category-supplies')).toBeVisible();
    await shown(page).getByTestId('expense-category-supplies').click();
    await expect(page).toHaveURL(/\/expense\/expenses\?/);
    await expect(page).toHaveURL(/period=2026(&|$)/);
    await expect(page).toHaveURL(/date_from=2026-01-01/);
    await expect(page).toHaveURL(/date_to=2026-12-31/);
    await expect(page).toHaveURL(/category=supplies/);
    await expect(current).toHaveText('2026');
    await expect(shown(page).locator('.data-table')).toContainText('Iberdrola Clientes');
    await snapAtSizes(page, 'expense-period-list');
    await chooseKind(page, 'Todas las fechas');
    await expect(current).toHaveCount(0);
    await expect(shown(page).locator('.data-table')).toContainText('Iberdrola Clientes');
    await snapAtSizes(page, 'expense-period-list-all');
  } finally {
    await context.close();
  }
});

test('EXPENSE-F05/F06/F17: duplicate, pending and recoverable reading states', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, { width: 390, height: 844 }, '/expense/expenses');
  context.setDefaultTimeout(30_000);
  try {
    await page.emulateMedia({ colorScheme: 'light' });
    await uploadDocument(page, context, 'expense-duplicate.pdf');
    await expectReviewWhileReading(page, 'expense-duplicate.pdf');
    await relayPassAndWait('a');
    await expect(shown(page).getByRole('alert')).toContainText('Posible duplicado');
    await documentReady(page);
    await snapAtSizes(page, 'expense-duplicate');

    await page.goto('/expense/expenses');
    await uploadDocument(page, context, 'expense-slow.pdf');
    await expectReviewWhileReading(page, 'expense-slow.pdf');
    const reading = relayPassAndWait('a');
    await snapAtSizes(page, 'expense-reading');
    await reading;
    await page.goto('/expense/expenses?period=all');
    await expectStatus(page, 'Iberdrola Clientes', 'Por revisar');

    spend(30);
    await uploadDocument(page, context, 'expense-failure.pdf');
    await expectReviewWhileReading(page, 'expense-failure.pdf');
    await relayPassAndWait('a');
    expect(psql("select status || '|' || reading_failure from expense_expense where file_name = 'expense-failure.pdf'")).toBe('to_review|quota');
    await expect(shown(page).getByTestId('expense-read-again')).toBeVisible();
    await expect(shown(page).getByTestId('expense-view-plans')).toBeVisible();
    await documentReady(page);
    await snapAtSizes(page, 'expense-reading-failure');
  } finally {
    spend(0);
    await context.close();
  }
});


test('EXPENSE-F02: four documents upload one at a time without a rate-limit failure', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, '/expense/expenses');
  context.setDefaultTimeout(30_000);
  let active = 0;
  let maximum = 0;
  let answered = 0;
  const isUpload = (url: string) => url.includes('/api/expense/expenses/upload');
  page.on('request', (request) => {
    if (!isUpload(request.url())) return;
    active += 1;
    maximum = Math.max(maximum, active);
  });
  const done = () => { active = Math.max(0, active - 1); };
  page.on('requestfinished', (request) => { if (isUpload(request.url())) done(); });
  page.on('requestfailed', (request) => { if (isUpload(request.url())) done(); });
  page.on('response', (response) => { if (isUpload(response.url()) && response.status() === 200) answered += 1; });
  try {
    const names = ['expense-four-1.pdf', 'expense-four-2.pdf', 'expense-four-3.pdf', 'expense-four-4.pdf'];
    const files = await Promise.all(names.map(async (name) => ({ name, mimeType: 'application/pdf', buffer: await documentPdf(context, name) })));
    await shown(page).getByTestId('expense-file-input').setInputFiles(files);
    await expect.poll(() => answered).toBe(4);
    expect(maximum).toBe(1);
    await expect(shown(page).locator('.data-table')).toContainText('Leyendo');
    await expect(shown(page).locator('.data-table')).toContainText('Por revisar');
    await expect(shown(page).getByText('Demasiadas peticiones', { exact: false })).toHaveCount(0);
    await snapAtSizes(page, 'expense-upload-four');
    await relayPassAndWait('a');
    expect(psql("select count(*) from expense_expense where file_name like 'expense-four-%.pdf' and status = 'to_review'")).toBe('4');
    await expect(shown(page).getByTestId('expense-reading-progress')).toHaveCount(0);
    await expect(shown(page).locator('.data-table').getByText('Leyendo', { exact: true })).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F04/F10: a document with no invoice data says so, is marked in the list and is found with one tap', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, '/expense/expenses');
  context.setDefaultTimeout(30_000);
  try {
    await uploadDocument(page, context, 'weekly-cleaning-plan.pdf');
    // What a reading leaves when the model finds no invoice: read, nothing proposed and no failure.
    psql("update expense_expense set status = 'to_review', reading_failure = '' where file_name = 'weekly-cleaning-plan.pdf'");
    const id = psql("select id from expense_expense where file_name = 'weekly-cleaning-plan.pdf'");
    await page.goto(`/expense/expenses/${id}`);
    await expect(shown(page).getByTestId('expense-nothing-found')).toContainText('No hemos encontrado datos de una factura en este documento.');
    await expect(shown(page).getByTestId('expense-form')).toBeVisible();
    await documentReady(page);
    await snapAtSizes(page, 'expense-nothing-found');

    // Confirmed empty, each reason goes as its field is filled, and a receipt asks for no tax ID, number nor VAT line.
    const said = (field: string) => shown(page).getByTestId(`expense-form-${field}`);
    await shown(page).getByTestId('expense-confirm').click();
    for (const field of ['supplier', 'tax-id', 'number', 'date']) await expect(said(field)).toContainText('Rellena esto para confirmar el gasto.');
    await expect(shown(page).getByText('Añade al menos una línea de IVA.')).toBeVisible();
    await snapAtSizes(page, 'expense-confirm-refused');
    await said('supplier').locator('input').fill('Mercería Lola');
    await expect(said('supplier')).not.toHaveClass(/ion-invalid/);
    await said('kind').locator('ion-segment-button', { hasText: 'Tique' }).click();
    for (const field of ['tax-id', 'number']) await expect(said(field)).not.toHaveClass(/ion-invalid/);
    await expect(shown(page).getByText('Añade al menos una línea de IVA.')).toHaveCount(0);
    await expect(said('date')).toContainText('Rellena esto para confirmar el gasto.');
    await snapAtSizes(page, 'expense-confirm-corrected');
    await shown(page).getByTestId('expense-vat-add').click();
    await expect(shown(page).getByTestId('expense-vat-base-0')).toBeVisible();
    await snapAtSizes(page, 'expense-vat-line');

    await page.goto('/expense/dashboard');
    const figure = shown(page).getByTestId('expense-stat-no-data');
    await expect(figure).toHaveAttribute('data-state', 'ready');
    await expect(figure).toContainText('1');
    await figure.click();
    await expect(page).toHaveURL(/\/expense\/expenses\?no_data=true&period=all$/);
    const row = shown(page).locator('.data-table').getByText('weekly-cleaning-plan.pdf', { exact: true });
    await expect(row).toBeVisible();
    await expect(shown(page).locator('.data-table')).toContainText('Sin datos de factura');
    await expect(shown(page).locator('.data-table').getByText('Iberdrola Clientes', { exact: true })).toHaveCount(0);
    await snapLoadedAtSizes(page, 'expense-tabs-no-data-list', row);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F03: a document in another currency says so and asks for its amounts in euros', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, '/expense/expenses');
  context.setDefaultTimeout(30_000);
  try {
    await uploadDocument(page, context, 'hosting-invoice-usd.pdf');
    // What a reading leaves for a document in dollars: its currency kept and no amount written.
    psql("update expense_expense set status = 'to_review', reading_failure = '', supplier_name = 'Cloud Hosting LLC', document_currency = 'USD' where file_name = 'hosting-invoice-usd.pdf'");
    const id = psql("select id from expense_expense where file_name = 'hosting-invoice-usd.pdf'");
    await page.goto(`/expense/expenses/${id}`);
    const notice = shown(page).getByTestId('expense-document-currency');
    await expect(notice).toContainText('Este documento está en USD');
    await expect(notice).toContainText('Escribe sus importes en EUR: los que te cobró el banco.');
    await documentReady(page);
    await snapAtSizes(page, 'expense-document-currency');
  } finally {
    await context.close();
  }
});

/** The screen at the three sizes in `scheme`, each capture once its content is in and nothing on it is still loading. */
async function snapLoadedAtSizes(page: Page, name: string, ready: Locator, scheme: 'light' | 'dark' = 'light'): Promise<void> {
  const original = page.viewportSize();
  for (const width of SIZES) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await expect(ready).toBeVisible();
    await expect(shown(page).getByText('Cargando…')).toHaveCount(0);
    await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
    await snap(page, `${name}-${width}-${scheme}`);
  }
  if (original) await page.setViewportSize(original);
}

test('EXPENSE-F10: Expenses opens on its dashboard and its screens are the tab bar every app has', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, '/');
  context.setDefaultTimeout(30_000);
  try {
    await page.emulateMedia({ colorScheme: 'light' });
    await shown(page).getByTestId('home-my-app').filter({ hasText: 'Gastos' }).click();
    await expect(page).toHaveURL(/\/expense\/dashboard$/);
    const tabs = shown(page).locator('.section-tabbar ion-segment-button');
    await expect(tabs).toHaveText(['Panel', 'Gastos', 'Proveedores']);
    await expect(shown(page).getByTestId('tab-dashboard')).toHaveClass(/segment-button-checked/);
    const month = shown(page).getByTestId('expense-balance-expenses').and(shown(page).locator('[data-state="ready"]'));
    await snapLoadedAtSizes(page, 'expense-tabs-dashboard', month);
    await page.emulateMedia({ colorScheme: 'dark' });
    await snapLoadedAtSizes(page, 'expense-tabs-dashboard', month, 'dark');
    await page.emulateMedia({ colorScheme: 'light' });

    const screens = [
      ['expenses', shown(page).locator('.data-table').getByText('Iberdrola Clientes').first()],
      ['suppliers', shown(page).getByTestId('expense-suppliers').getByText('Iberdrola Clientes').first()],
    ] as const;
    for (const [tab, ready] of screens) {
      await shown(page).getByTestId(`tab-${tab}`).click();
      await expect(page).toHaveURL(new RegExp(`/expense/${tab}$`));
      await expect(shown(page).getByTestId(`tab-${tab}`)).toHaveClass(/segment-button-checked/);
      await snapLoadedAtSizes(page, `expense-tabs-${tab}`, ready);
    }

    await shown(page).getByTestId('tab-dashboard').click();
    // A figure opens its list only once it has loaded: while loading, the card is not a link.
    await expect(shown(page).getByTestId('expense-stat-review')).toHaveAttribute('data-state', 'ready');
    await shown(page).getByTestId('expense-stat-review').click();
    await expect(page).toHaveURL(/\/expense\/expenses\?status=to_review&period=all$/);
    await expect(shown(page).getByTestId('tab-expenses')).toHaveClass(/segment-button-checked/);
    await expect(shown(page).locator('.data-table')).toContainText('Por revisar');

    await page.goto('/invoice/invoices');
    await snapLoadedAtSizes(page, 'expense-tabs-compare-invoice', shown(page).locator('.section-tabbar'));
  } finally {
    await context.close();
  }
});
