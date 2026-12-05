import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

import type { Provider } from './assistant-provider';
import { A, capture, horizontalOverflow, hostPage, psql, shown, signedInSpanish, turnOffTurnedOn, turnOnMissing } from './helpers';
import { relayPassAndWait } from './outbox-relay';
import { seededProvider } from './provider-helpers';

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

async function reviewSnap(page: Page, width: number, scheme: string): Promise<void> {
  await expect(shown(page).getByTestId('expense-document-pdf').locator('canvas').first()).toBeVisible();
  await snap(page, `expense-review-${width}-${scheme}`);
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

test('EXPENSE-F01/F04/F12: upload, review, confirm and see the balance at three sizes in both themes', async ({ browser }) => {
  test.setTimeout(600_000);
  mkdirSync(SHOTS, { recursive: true });
  let reviewed = false;
  for (const width of SIZES) {
    for (const scheme of SCHEMES) {
      const { context, page } = await signedInSpanish(browser, { width, height: width === 390 ? 844 : 1000 }, '/expense');
      try {
        context.setDefaultTimeout(30_000);
        await page.emulateMedia({ colorScheme: scheme });
        await expect(page.locator('html')).toHaveClass(scheme === 'dark' ? /ion-palette-dark/ : /^(?!.*ion-palette-dark)/);
        if (!reviewed) {
          const document = await context.newPage();
          await document.setContent('<h1>Iberdrola Clientes</h1><p>E2E-2026-01 · 121,00 €</p>');
          const pdf = await document.pdf();
          await document.close();
          const uploaded = page.waitForResponse((response) => response.url().includes('/api/expense/expenses/upload') && response.status() === 200);
          await shown(page).getByTestId('expense-file-input').setInputFiles({ name: 'expense-e2e.pdf', mimeType: 'application/pdf', buffer: pdf });
          await uploaded;
          await expect(shown(page).locator('.data-table')).toContainText('Leyendo');
          await relayPassAndWait('a');
          expect(psql("select status || '|' || reading_failure || '|' || reading_attempts::text from expense_expense where file_name = 'expense-e2e.pdf'")).toBe('to_review||1');
          expect(provider?.seen.filter((seen) => seen.path === '/v1/chat/completions')).not.toHaveLength(0);
          await expect(shown(page).locator('.data-table')).toContainText('Por revisar');
          await shown(page).getByText('Iberdrola Clientes', { exact: true }).first().click();
          await expect(shown(page).getByTestId('expense-form')).toBeVisible();
          await expect(shown(page).getByTestId('expense-form-number').locator('input')).toHaveValue('E2E-2026-01');
          await reviewSnap(page, width, scheme);
          await expectFooterClear(page);
          await shown(page).getByTestId('expense-confirm').click();
          await expect(shown(page).getByTestId('expense-review-complete')).toContainText('Todo revisado');
          await shown(page).getByTestId('expense-review-balance').click();
          await balance(page, width, scheme);
          reviewed = true;
        } else {
          await snap(page, `expense-list-${width}-${scheme}`);
          await balance(page, width, scheme);
          await page.goto('/expense');
          await shown(page).getByText('Iberdrola Clientes', { exact: true }).first().click();
          await expect(shown(page).getByTestId('expense-form')).toBeVisible();
          await expect(shown(page).getByTestId('expense-confirm')).toHaveCount(0);
          await reviewSnap(page, width, scheme);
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
