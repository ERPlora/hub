// flow: CASH_REGISTER-F01 COMBO-F05 DEMO-F01
// What is written on the settings of Cash register, the builder of a menu and «New item» of Demo, discarded on the way
// out through «Mis apps», is gone when that screen is opened again: Ionic keeps the page under the screens opened after
// it, and opening it again shows that same page. It opens as saved, as the owner of `a`, in Spanish, at the fleet's
// three sizes. Nothing is saved; the menu the file makes carries the run's tag and goes away around the file.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { openFromMyApps } from './topbar';
import { question } from './unsaved-back-helpers';

const TAG = 'E2E left discarded';
const MENU = `${TAG} ${Date.now().toString(36)}`;
let menu = '';

const forget = () =>
  psql(
    [
      `delete from combo_choicegroup where combo_id in (select id from combo_combo where name like '${TAG}%')`,
      `delete from combo_combo where name like '${TAG}%'`,
    ].join('; '),
  );

appsOnForTheFile(['cash_register', 'combo', 'demo']);
test.beforeAll(forget);
test.afterAll(forget);

async function created(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<string> {
  const answer = await api<{ id: string }>(context, A, 'POST', path, body);
  expect(answer.status, JSON.stringify(answer.data)).toBe(201);
  return answer.data.id;
}

/** The menu of the file, with one course; made once, by the first test that needs it. */
async function menuOfTheFile(context: BrowserContext): Promise<string> {
  if (!menu) {
    menu = await created(context, '/combo/combos', { name: MENU, price: 1350, tax_category_key: 'product.generic' });
    await created(context, '/combo/groups', { combo_id: menu, name: 'Primeros' });
  }
  return menu;
}

/** Through «Mis apps» to Taxes, the changes discarded on the way out, and back through «Mis apps» to `app`. */
async function discardedOnTheWayOut(page: Page, app: string | RegExp): Promise<void> {
  await openFromMyApps(page, 'Impuestos');
  await question(page).locator('.ep-form-modal__submit').click();
  await page.waitForURL(/\/tax\//);
  await openFromMyApps(page, app);
}

const value = (control: Locator): Promise<unknown> => control.evaluate((element) => (element as HTMLElement & { value?: unknown }).value);

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`CASH_REGISTER-F01 a setting changed and discarded on the way out is back as saved when the settings are opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/cash_register/settings');
    await saveSessionForTheSweep(context);
    const blind = shown(page).locator('[data-testid=cash-register-setting-require_blind_count]');
    await expect(blind).toBeVisible({ timeout: 30_000 });
    const saved = await blind.evaluate((toggle) => (toggle as HTMLElement & { checked: boolean }).checked);
    await blind.click();
    await expect(blind).toHaveJSProperty('checked', !saved);

    await discardedOnTheWayOut(page, 'Caja');
    await page.waitForURL(/\/cash_register\//);
    await shown(page).locator('[data-testid=tab-settings]').click();
    await page.waitForURL(/\/cash_register\/settings$/);

    await expect(shown(page).locator('[data-testid=cash-register-setting-require_blind_count]')).toHaveJSProperty('checked', saved);
    await capture(page, `cash-register-settings-after-discard-${label}`);
    await context.close();
  });

  test(`COMBO-F05 a course half written and discarded on the way out is gone when the menu is opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/combo/menus');
    const id = await menuOfTheFile(context);
    await page.goto(`${A}/combo/menus/${id}`);
    await saveSessionForTheSweep(context);
    const name = shown(page).locator('[data-testid=combo-course-form-name]');
    await expect(name).toBeVisible({ timeout: 30_000 });
    await name.locator('input').fill('Postres descartados');
    await expect.poll(() => value(name)).toBe('Postres descartados');

    await discardedOnTheWayOut(page, /Menús/);
    await page.waitForURL(/\/combo\/menus$/);
    await shown(page).locator('[data-testid=combo-menus-search] input').fill(MENU);
    await shown(page).locator(`[data-testid=combo-menus-row][data-id="${id}"]`).click();
    await page.waitForURL(new RegExp(`/combo/menus/${id}$`));

    await expect.poll(() => value(shown(page).locator('[data-testid=combo-course-form-name]'))).toBe('');
    await capture(page, `combo-builder-after-discard-${label}`);
    await context.close();
  });

  test(`DEMO-F01 an item half written and discarded on the way out is gone when «Nuevo elemento» is opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/demo/items/new');
    await saveSessionForTheSweep(context);
    const name = shown(page).locator('[data-testid=demo-form-name]');
    await expect(name).toBeVisible({ timeout: 30_000 });
    await name.locator('input').fill('Mesa descartada');
    await expect.poll(() => value(name)).toBe('Mesa descartada');

    await discardedOnTheWayOut(page, 'Demo');
    await page.waitForURL(/\/demo\/items$/);
    await shown(page).locator('[data-testid=demo-items-add]').click();
    await page.waitForURL(/\/demo\/items\/new$/);

    await expect.poll(() => value(shown(page).locator('[data-testid=demo-form-name]'))).toBe('');
    await capture(page, `demo-new-item-after-discard-${label}`);
    await context.close();
  });
}
