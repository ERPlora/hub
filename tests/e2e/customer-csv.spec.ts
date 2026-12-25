// «Download» › CSV and «Import» of the customers in Chrome (CUSTOMER-F09, F08): the download gives
// `customers.csv` with every card matching the search (not just the page shown); the import reads a
// spreadsheet's CSV (Spanish headers, semicolons), creates the good rows and reports the skipped one
// with its line and reason; the live list shows the new cards by themselves.
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { capture, shot } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanUp, createCard, customersReady, e2eName, FLOW_VIEWPORTS, rowNamed, searchList, spanishMobile } from './customer-helpers';
import { downloadFrom, importInto } from './list-tools-helpers';

test.afterAll(() => cleanUp());

test('«Download» › CSV gives customers.csv with every card matching the search', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const marker = e2eName('Export');
  const phone = spanishMobile();
  await createCard(context, { name: `${marker} one`, phone });
  await createCard(context, { name: `${marker} two` });
  await page.goto('/customer/customers');
  await customersReady(page);
  await searchList(page, 'customer-list', marker);
  await expect(shown(page).locator('[data-testid=customer-list-row]')).toHaveCount(2);

  const file = await downloadFrom(page, 'customer-list', 'csv');
  expect(file.suggestedFilename()).toBe('customers.csv');
  const text = readFileSync((await file.path()) as string, 'utf8').replace(/^﻿/, '');
  const [header, ...rows] = text.trim().split('\n');
  expect(header.split(',').slice(0, 3)).toEqual(['name', 'email', 'phone']);
  expect(rows).toHaveLength(2);
  expect(rows.join('\n')).toContain(`${marker} one`);
  // A value starting with «+» is guarded with an apostrophe so a spreadsheet does not run it.
  expect(rows.join('\n')).toContain(`'+34${phone}`);
});

test('«Import» creates the good rows of a spreadsheet\'s file and reports the skipped one', async ({ page }) => {
  await login(page, A, '/customer/customers');
  await customersReady(page);
  const marker = e2eName('Import');
  const csv = join(tmpdir(), `customers-${Date.now()}.csv`);
  writeFileSync(
    csv,
    ['Nombre;Teléfono;Email;País;Etapa', `${marker} Ana;${spanishMobile()};;España;`, `;${spanishMobile()};nobody@example.com;;`, `${marker} Luis;;;Narnia;vip`].join('\n'),
  );
  await importInto(page, 'customer-list', csv);
  const report = shown(page).locator('[data-testid=customer-import-report]');
  await expect(report.locator('[data-testid=customer-import-summary]')).toHaveText(/^(Import: 3 rows — 2 created, 1 skipped\.|Importación: 3 filas — 2 creadas, 1 omitida\.)$/);
  await expect(report.locator('[data-testid=customer-import-skipped] li')).toHaveText([
    /^(Row 3: Name: This field is required\.|Fila 3: Nombre: Este campo es obligatorio\.)$/,
  ]);
  await expect(report.locator('[data-testid=customer-import-warnings] li')).toHaveText([/^(Row|Fila) 4: /]);
  await page.screenshot({ path: shot('customer-import-report') });

  await searchList(page, 'customer-list', marker);
  await expect(rowNamed(page, 'customer-list', `${marker} Ana`)).toBeVisible();
  await expect(rowNamed(page, 'customer-list', `${marker} Luis`)).toContainText(/VIP/);
  await report.locator('[data-testid=customer-import-close]').click();
  await expect(report).toBeHidden();
});

// flow: CUSTOMER-F08 — the same file imported again only skips: a skipped row has nothing to review
test('CUSTOMER-F08: importing the same file again lists each row once, as skipped, and nothing to review', async ({ page }) => {
  await login(page, A, '/customer/customers');
  await customersReady(page);
  const marker = e2eName('Again');
  const csv = join(tmpdir(), `customers-again-${Date.now()}.csv`);
  writeFileSync(
    csv,
    ['Nombre,Email,Teléfono,CP,País,Etapa,Notas', `${marker} Andrés,${Date.now()}@example.com,${spanishMobile()},,Narnia,,`].join('\n'),
  );
  const report = shown(page).locator('[data-testid=customer-import-report]');
  await importInto(page, 'customer-list', csv);
  await expect(report.locator('[data-testid=customer-import-summary]')).toHaveText(/^(Import: 1 row — 1 created, 0 skipped\.|Importación: 1 fila — 1 creada, 0 omitidas\.)$/);
  await expect(report.locator('[data-testid=customer-import-warnings] li')).toHaveText([/^(Row|Fila) 2: /]);

  for (const vp of FLOW_VIEWPORTS) {
    await report.locator('[data-testid=customer-import-close]').click();
    await expect(report).toBeHidden();
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await importInto(page, 'customer-list', csv);
    await expect(report.locator('[data-testid=customer-import-summary]')).toHaveText(/^(Import: 1 row — 0 created, 1 skipped\.|Importación: 1 fila — 0 creadas, 1 omitida\.)$/);
    await expect(report.locator('[data-testid=customer-import-skipped] li')).toHaveText([
      /^(Row 2: Name: There is already a card with this name, phone and email, and no different tax ID: it is not created again\.|Fila 2: Nombre: Ya hay una ficha con este nombre, teléfono y email, y sin otro NIF: no se vuelve a crear\.)$/,
    ]);
    await expect(report.locator('[data-testid=customer-import-warnings]')).toHaveCount(0);
    await capture(page, `customer-import-again-${vp.label}`);
  }
});
