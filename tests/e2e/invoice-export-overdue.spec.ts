// «Download» of the Invoices list in Chrome (INVOICE-F16, INVOICE-F24), at each of the three sizes: an invoice past its
// due date and not paid says «Overdue» in the list, and its PDF and its CSV say so too; one with no due date says
// «Issued» in all three. The invoices go in a series of the run's own, so the ones of today in FACT never stop a date in
// the past. What it creates is deleted.
import { readFileSync } from 'node:fs';

import { type Download, expect, type Page, test } from '@playwright/test';

import { madridToday, shifted } from './assistant-setup';
import { api } from './hub-api';
import { cleanInvoices, FLOW_VIEWPORTS, issueByHand, readPdf, readyToInvoice } from './invoice-helpers';
import { downloadFrom } from './list-tools-helpers';
import { login, saveSessionForTheSweep } from './login';
import { expectRowShows } from './opened-row';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { A } from './stack';

const RUN = stamp();
const SERIES = `E2E-${RUN}`.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
const CUSTOMER = `e2e Dunning ${RUN}`;
const ISSUED_ON = shifted(madridToday(new Date()), -2);
const LINE = { description: 'Consultoría', quantity: '1', unit_price: 10000, tax_rate: '21' };

let overdue: { id: string; number: string };
let notDue: { id: string; number: string };

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const series = await api(context, A, 'POST', '/invoice/series', { code: SERIES, invoice_type: 'F1', year: Number(ISSUED_ON.slice(0, 4)), name: 'e2e overdue' });
  expect(series.status, JSON.stringify(series.data)).toBe(201);
  const invoice = { series_code: SERIES, customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3', issue_date: ISSUED_ON, lines: [LINE] };
  overdue = await issueByHand(context, { ...invoice, customer_name: `${CUSTOMER} A`, due_date: shifted(ISSUED_ON, 1) });
  notDue = await issueByHand(context, { ...invoice, customer_name: `${CUSTOMER} B` });
  await context.close();
});

test.afterAll(() => cleanInvoices());

async function searchForTheRun(page: Page): Promise<void> {
  await page.goto(`${A}/invoice/invoices`);
  await shown(page).locator('[data-testid=invoice-list-search] input').fill(CUSTOMER);
  await expect(shown(page).locator('[data-testid=invoice-list-row]')).toHaveCount(2);
}

/** The status the CSV writes of each invoice, by its number. */
async function csvStatuses(file: Download): Promise<Record<string, string>> {
  const [headers, ...rows] = readFileSync((await file.path()) as string, 'utf8')
    .replace('﻿', '')
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split(','));
  const number = headers.indexOf('Number');
  const status = headers.indexOf('Status');
  expect([number, status], headers.join(', ')).not.toContain(-1);
  return Object.fromEntries(rows.map((row) => [row[number], row[status]]));
}

for (const size of FLOW_VIEWPORTS) {
  test(`at ${size.label}, the list, its PDF and its CSV say «Overdue» of the invoice past its due date`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/invoices');
    await saveSessionForTheSweep(page.context());
    await searchForTheRun(page);
    await expectRowShows(page, 'invoice-list', overdue.id, 'Overdue');
    await expectRowShows(page, 'invoice-list', notDue.id, 'Issued');

    expect(await csvStatuses(await downloadFrom(page, 'invoice-list', 'csv'))).toEqual({ [overdue.number]: 'Overdue', [notDue.number]: 'Issued' });

    const { words } = await readPdf(downloadFrom(page, 'invoice-list', 'pdf'));
    const statusOf = (number: string, customer: string) => new RegExp(`${number} ${customer} \\S+ (\\w+) `).exec(words)?.[1];
    expect([statusOf(overdue.number, `${CUSTOMER} A`), statusOf(notDue.number, `${CUSTOMER} B`)], words).toEqual(['Overdue', 'Issued']);
  });
}
