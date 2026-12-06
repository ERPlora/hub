import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { capture } from './captures';
import { hostPage, signedInSpanish } from './login';
import { relayPassAndWait } from './outbox-relay';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { seededProvider, spend } from './provider-helpers';

const SHOTS = '/tmp/expense-kimi/screenshots';
const SIZES = [390, 820, 1280] as const;
const SCHEMES = ['light', 'dark'] as const;
const turnedOn: string[] = [];
let provider: Provider | undefined;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  provider = await seededProvider();
  const { context } = await hostPage(browser, A, { next: '/expense' });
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
  expect(await horizontalOverflow(page), name).toBe(0);
  const png = await capture(page, name);
  writeFileSync(join(SHOTS, `${name}.png`), png);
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

async function balance(page: Page, width: number, scheme: string): Promise<void> {
  await page.goto('/expense?tab=balance');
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

async function uploadDocument(page: Page, context: BrowserContext, name: string): Promise<void> {
  const document = await context.newPage();
  await document.setContent(`<h1>Iberdrola Clientes</h1><p>${name} · E2E-2026-01 · 121,00 €</p>`);
  const pdf = await document.pdf();
  await document.close();
  const uploaded = page.waitForResponse((response) => response.url().includes('/api/expense/expenses/upload') && response.status() === 200);
  await shown(page).getByTestId('expense-file-input').setInputFiles({ name, mimeType: 'application/pdf', buffer: pdf });
  await uploaded;
}

async function captureLinkedPages(page: Page): Promise<void> {
  await page.goto('/expense?tab=suppliers');
  await expect(shown(page).locator('.data-table')).toContainText('Iberdrola Clientes');
  await snapAtSizes(page, 'expense-suppliers');
  await page.goto('/files?shown_by=expense');
  await expect(shown(page).getByTestId('files-folder-select')).toContainText('Gastos');
  await expect(shown(page).getByTestId('files-items')).toContainText('2026');
  await snapAtSizes(page, 'expense-files');
  await page.goto('/');
  const panel = shown(page).getByTestId('expense-panel');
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
  await page.goto('/expense');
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
  mkdirSync(SHOTS, { recursive: true });
  let reviewed = false;
  let corrected = false;
  let linkedCaptured = false;
  for (const width of SIZES) {
    for (const scheme of SCHEMES) {
      const { context, page } = await signedInSpanish(browser, { width, height: width === 390 ? 844 : 1000 }, '/expense');
      try {
        context.setDefaultTimeout(30_000);
        await page.emulateMedia({ colorScheme: scheme });
        await expect(page.locator('html')).toHaveClass(scheme === 'dark' ? /ion-palette-dark/ : /^(?!.*ion-palette-dark)/);
        if (!reviewed) {
          await expect(shown(page).locator('.data-table')).toContainText('Todavía no hay gastos');
          await snapAtSizes(page, 'expense-empty');
          await uploadDocument(page, context, 'expense-e2e.pdf');
          await expect(shown(page).locator('.data-table')).toContainText('Leyendo');
          await relayPassAndWait('a');
          expect(psql("select status || '|' || reading_failure || '|' || reading_attempts::text from expense_expense where file_name = 'expense-e2e.pdf'")).toBe('to_review||1');
          expect(provider?.seen.filter((seen) => seen.path === '/v1/chat/completions')).not.toHaveLength(0);
          await expect(shown(page).locator('.data-table')).toContainText('Por revisar');
          await shown(page).getByText('Iberdrola Clientes', { exact: true }).first().click();
          await expect(shown(page).getByTestId('expense-form')).toBeVisible();
          await expect(shown(page).getByTestId('expense-form-number').locator('input')).toHaveValue('E2E-2026-01');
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
        await page.goto('/expense');
        await expect(shown(page).locator('.data-table')).toContainText('Iberdrola Clientes');
        await snap(page, `expense-list-${width}-${scheme}`);
      } finally {
        await context.close();
      }
    }
  }
});

test('EXPENSE-F05/F06/F17: duplicate, pending and recoverable reading states', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, { width: 390, height: 844 }, '/expense');
  context.setDefaultTimeout(30_000);
  try {
    await page.emulateMedia({ colorScheme: 'light' });
    await uploadDocument(page, context, 'expense-duplicate.pdf');
    await relayPassAndWait('a');
    await shown(page).getByText('Iberdrola Clientes', { exact: true }).first().click();
    await expect(shown(page).getByRole('alert')).toContainText('Posible duplicado');
    await documentReady(page);
    await snapAtSizes(page, 'expense-duplicate');

    await page.goto('/expense');
    await uploadDocument(page, context, 'expense-slow.pdf');
    await expect(shown(page).locator('.data-table')).toContainText('Leyendo');
    await expect(shown(page).locator('.data-table')).toContainText('Por revisar');
    const reading = relayPassAndWait('a');
    await snapAtSizes(page, 'expense-reading');
    await reading;

    spend(30);
    await uploadDocument(page, context, 'expense-failure.pdf');
    await relayPassAndWait('a');
    expect(psql("select status || '|' || reading_failure from expense_expense where file_name = 'expense-failure.pdf'")).toBe('to_review|quota');
    await expect(shown(page).locator('.data-table')).toContainText('expense-failure.pdf');
    await shown(page).getByText('expense-failure.pdf', { exact: true }).click();
    await expect(shown(page).getByTestId('expense-read-again')).toBeVisible();
    await expect(shown(page).getByTestId('expense-view-plans')).toBeVisible();
    await documentReady(page);
    await snapAtSizes(page, 'expense-reading-failure');
  } finally {
    spend(0);
    await context.close();
  }
});
