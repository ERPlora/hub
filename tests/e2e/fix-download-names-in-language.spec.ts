// flow: TIP-F13, CUSTOMER-F09 — with the Hub in Spanish, the files the Hub saves are named in Spanish: each view of
// Tips › Report saved by «Exportar», and the customers' CSV of the table's «Descargar». Seen at a desk, a tablet and a
// phone. The apps this file turns on go back as they were.
import { expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { customersReady } from './customer-helpers';
import { downloadFrom } from './list-tools-helpers';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { capturedAtEachSize } from './screen';
import { A } from './stack';
import { pickSelect } from './tax-helpers';

const DESK = { width: 1440, height: 900 };
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A);
  await turnOnMissing(context, A, ['tip', 'attendance', 'customer'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

async function exported(page: Page): Promise<string> {
  const report = shown(page);
  await expect(report.locator('[data-testid=tip-report-export]')).toBeEnabled();
  const download = page.waitForEvent('download');
  await report.locator('[data-testid=tip-report-export]').click();
  return (await download).suggestedFilename();
}

test('TIP-F13: with the Hub in Spanish, each view of the tips report saves its file with a Spanish name', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, DESK, '/tip/report');
  await saveSessionForTheSweep(context);
  const report = shown(page);
  expect(await exported(page)).toMatch(/^propinas-por-persona-\d{4}-\d{2}-\d{2}\.csv$/);
  // «Exportar» saves the view on screen, which changes once the server answers the one just picked.
  await pickSelect(page, report.locator('[data-testid=tip-report-by]'), /^Por turno$/);
  await expect.poll(() => exported(page)).toMatch(/^propinas-por-turno-\d{4}-\d{2}-\d{2}\.csv$/);
  await pickSelect(page, report.locator('[data-testid=tip-report-by]'), /^Por pagar$/);
  await expect.poll(() => exported(page)).toMatch(/^propinas-por-pagar-\d{4}-\d{2}-\d{2}\.csv$/);
  await capturedAtEachSize(page, 'tip-report-es', 'tip-report-export');
  await context.close();
});

test('CUSTOMER-F09: with the Hub in Spanish, the customers’ CSV is «clientes.csv»', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, DESK, '/customer/customers');
  await customersReady(page);
  const download = await downloadFrom(page, 'customer-list', 'csv');
  expect(download.suggestedFilename()).toBe('clientes.csv');
  await context.close();
});
