// Redsys › Settings end to end in a browser (REDSYS-F01, REDSYS-F02): with the app on, the owner types the merchant
// code, the terminal and the secret key of Redsys's public test terminal, switches on «Pay the check from the table»
// and saves them at once; the key is never painted again, only «Saved», and it is kept sealed; a change saved
// elsewhere shows up on its own; whoever may not change the settings has neither the tab nor the screen, only the online
// payments. Screenshots at the three sizes and one in Spanish. «You are in test…» is not on this Hub: here a test
// payment charges the check, so the notice would not be true (only production says it). Its settings are removed and
// Redsys turned off after the run.
// flow: REDSYS-F01, REDSYS-F02

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { capturedAtEachSize, THREE_SIZES } from './screen';

/** Redsys's public test terminal: its merchant code, terminal and signing key are published for anyone to test with. */
const TEST_TERMINAL = { merchant_code: '999008881', terminal: '001', key: 'sq7HjrUOBfKmC576ILgskD5srU870gJ7' };
const SETTINGS = '/redsys/settings';

let owner: { context: BrowserContext; page: Page };
const turnedOn: string[] = [];

const field = (page: Page, name: string): Locator => shown(page).locator(`[data-testid=redsys-settings-${name}]`);
const typed = (page: Page, name: string): Locator => field(page, name).locator('input');

test.beforeAll(async ({ browser }) => {
  owner = await hostPage(browser, A, { next: '/' });
  await turnOnMissing(owner.context, A, ['redsys'], turnedOn);
  psql('delete from redsys_settings');
  await saveSessionForTheSweep(owner.context);
});

test.afterAll(async () => {
  try {
    psql('delete from redsys_settings');
    await turnOffTurnedOn(owner.context, A, turnedOn);
  } finally {
    await owner.context.close();
  }
});

test('REDSYS-F01, F02: the owner saves the terminal’s details with its key and turns on paying from the table', async () => {
  const { page } = owner;
  await page.goto(`${A}${SETTINGS}`);
  await expect(field(page, 'save')).toHaveJSProperty('disabled', true);
  await expect(typed(page, 'key')).toHaveAttribute('placeholder', '');

  await typed(page, 'merchant_code').fill(TEST_TERMINAL.merchant_code);
  await typed(page, 'terminal').fill(TEST_TERMINAL.terminal);
  await typed(page, 'key').fill(TEST_TERMINAL.key);
  await field(page, 'table_payments').click();
  await field(page, 'save').click();

  await expect(field(page, 'saved')).toContainText('Settings saved.');
  await expect(typed(page, 'key')).toHaveValue('');
  await expect(typed(page, 'key')).toHaveAttribute('placeholder', 'Saved');
  await expect(field(page, 'table_payments')).toHaveJSProperty('checked', true);
  expect(psql('select merchant_code, terminal, environment, table_payments from redsys_settings')).toBe('999008881|001|test|t');
  // Kept sealed: something is kept, and it is not the key.
  expect(psql(`select key_token <> '' and strpos(key_token, '${TEST_TERMINAL.key}') = 0 from redsys_settings`)).toBe('t');
  await expect(field(page, 'testing')).toHaveCount(0);

  // Opened again, the key is still never sent back.
  await page.reload();
  await expect(typed(page, 'merchant_code')).toHaveValue(TEST_TERMINAL.merchant_code);
  await expect(typed(page, 'key')).toHaveValue('');
  await expect(typed(page, 'key')).toHaveAttribute('placeholder', 'Saved');
  await capturedAtEachSize(page, 'REDSYS-SETTINGS', 'redsys-settings');
});

test('REDSYS-F01: a change saved by someone else shows up on its own', async () => {
  const { context, page } = owner;
  await page.goto(`${A}${SETTINGS}`);
  await expect(typed(page, 'terminal')).toHaveValue(TEST_TERMINAL.terminal);
  const saved = await api(context, A, 'POST', SETTINGS, { terminal: '002' });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  await expect(typed(page, 'terminal')).toHaveValue('002');
});

test('REDSYS-F01: in Spanish', async ({ browser }) => {
  const spanish = await signedInSpanish(browser, THREE_SIZES[1], SETTINGS);
  try {
    await expect(field(spanish.page, 'merchant_code')).toHaveJSProperty('label', 'Código de comercio (FUC)');
    await expect(typed(spanish.page, 'key')).toHaveAttribute('placeholder', 'Guardada');
    await capture(spanish.page, `REDSYS-SETTINGS-ES-${THREE_SIZES[1].width}x${THREE_SIZES[1].height}`);
  } finally {
    await spanish.context.close();
  }
});

test('REDSYS-F01: whoever may not change the settings has neither the tab nor the screen, only the online payments', async ({ browser }) => {
  const employee = await hostPage(browser, A, { next: '/', credentials: EMPLOYEE });
  try {
    const me = await api<{ menu: { id: string; items: { path: string }[] }[] }>(employee.context, A, 'GET', '/me');
    expect(me.status).toBe(200);
    const redsys = me.data.menu.find((section) => section.id === 'redsys');
    expect(redsys?.items.map((item) => item.path)).toEqual(['/redsys/payments']);
    expect((await api(employee.context, A, 'GET', SETTINGS)).status).toBe(403);
    await employee.page.goto(`${A}${SETTINGS}`);
    await expect(shown(employee.page).locator('[data-testid=no-access]')).toBeVisible();
    await expect(shown(employee.page).locator('[data-testid=redsys-settings]')).toHaveCount(0);
  } finally {
    await employee.context.close();
  }
});
