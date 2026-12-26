// flow: BASE-F138, CUSTOMER-F27, CUSTOMER-F28
// A yes or a no comes down in the file as its table says it: with the Hub in Spanish, an active group and one that is
// not, and the same with two tags, download in Excel, CSV and PDF with «Sí» and «No» in their «Activo» («Activa»)
// column, as the list shows them, never the words of its filter («Activos», «No activas»), at a phone, a tablet and a
// desk.
import { readFile } from 'node:fs/promises';

import { expect, type Page, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { capture } from './captures';
import { e2eName } from './customer-helpers';
import { api } from './hub-api';
import { readPdf } from './invoice-helpers';
import { searchedList } from './list-files';
import { DESK, downloadFrom, openFilters } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep } from './login';
import { testid, THREE_SIZES } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

appsOnForTheFile(['customer']);

const LISTS = [
  { flow: 'CUSTOMER-F27', path: '/customer/groups', table: 'customer-groups', heading: 'Activo', filterWords: /\bActivos\b|No activos/ },
  { flow: 'CUSTOMER-F28', path: '/customer/tags', table: 'customer-tags', heading: 'Activa', filterWords: /\bActivas\b|No activas/ },
] as const;

/** The column `heading` of each row of `rows` (its header row first), by the row's name. */
function byName(rows: unknown[][], heading: string): Record<string, unknown> {
  const [headings, ...lines] = rows;
  const at = headings.indexOf(heading);
  expect(at, `the column «${heading}» in ${JSON.stringify(headings)}`).toBeGreaterThan(0);
  return Object.fromEntries(lines.map((line) => [String(line[0]), line[at]]));
}

/** The list `table`, downloaded in its three formats: the Excel and the CSV as rows, the PDF as its words. */
async function downloaded(page: Page, table: string): Promise<{ excel: unknown[][]; csv: string[][]; pdf: string }> {
  const [{ data: excel }] = await readXlsxFile((await (await downloadFrom(page, table, 'xlsx')).path()) as string);
  const csvFile = await downloadFrom(page, table, 'csv');
  const text = await readFile((await csvFile.path()) as string, 'utf8');
  const csv = text.replace(/^﻿/, '').trim().split(/\r?\n/).map((line) => line.split(','));
  const { words } = await readPdf(downloadFrom(page, table, 'pdf'));
  return { excel, csv, pdf: words };
}

for (const list of LISTS) {
  test(`${list.flow} — its «${list.heading}» comes down as «Sí» and «No» in Excel, CSV and PDF, at every size`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, DESK, { language: 'es' });
    const word = e2eName('SiNo');
    const made: string[] = [];
    try {
      await saveSessionForTheSweep(context);
      for (const [name, active] of [[`${word} on`, true], [`${word} off`, false]] as const) {
        const created = await api<{ id: string }>(context, A, 'POST', list.path, { name });
        expect(created.status, name).toBe(201);
        made.push(created.data.id);
        if (!active) expect((await api(context, A, 'POST', `${list.path}/update`, { id: created.data.id, is_active: false })).status).toBe(200);
      }
      await page.goto(`${A}${list.path}`);
      await searchedList(page, list.table, word, 2);
      const shown = page.locator(`[data-testid="${list.table}-row"]:visible`);
      await expect(shown.filter({ hasText: `${word} on` }).locator(`[data-testid=${list.table}-active]`)).toHaveText('Sí');
      await expect(shown.filter({ hasText: `${word} off` }).locator(`[data-testid=${list.table}-active]`)).toHaveText('No');
      for (const size of THREE_SIZES) {
        await page.setViewportSize({ width: size.width, height: size.height });
        await expect(testid(page, `${list.table}-row`).first()).toBeVisible();
        await capture(page, `${list.table}-yes-no-${size.width}x${size.height}`);
        const { excel, csv, pdf } = await downloaded(page, list.table);
        const said = { [`${word} on`]: 'Sí', [`${word} off`]: 'No' };
        expect(byName(excel, list.heading), `Excel at ${size.label}`).toEqual(said);
        expect(byName(csv, list.heading), `CSV at ${size.label}`).toEqual(said);
        expect(pdf, `PDF at ${size.label}`).toContain(`${word} on`);
        expect(pdf, `PDF at ${size.label}`).toMatch(/(^|\s)Sí(\s|$)/);
        expect(pdf, `PDF at ${size.label}`).not.toMatch(list.filterWords);
      }
      // Its filter asks for a yes or a no, as Fields does: «Activo» with «Sí» and «No».
      for (const size of THREE_SIZES) {
        await page.setViewportSize({ width: size.width, height: size.height });
        await page.reload();
        await expect(testid(page, `${list.table}-row`).first()).toBeVisible();
        await openFilters(page, list.table);
        await expect(testid(page, `${list.table}-filter-is_active`)).toBeVisible();
        await capture(page, `${list.table}-filters-${size.width}x${size.height}`);
      }
    } finally {
      for (const id of made) await api(context, A, 'POST', `${list.path}/delete`, { id });
      await context.close();
    }
  });
}
