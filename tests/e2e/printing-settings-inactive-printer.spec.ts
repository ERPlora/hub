// Printing › Settings in Chrome: the printer chosen for a role and switched off afterwards stays named in its field,
// «(inactive)», with the line that says where the paper goes meanwhile, and its list does not let it be chosen again;
// switched back on, the field names it as before. In English and in Spanish, in the three sizes. What this spec
// creates and chooses is undone after it.
// flow: PRINTING-F04, PRINTING-F06
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login, whileSignedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { fleetShots } from './printing-helpers';
import { stamp } from './sale-helpers';
import { A } from './stack';

test.describe.configure({ mode: 'serial' });

const RUN = stamp();
const KITCHEN = `e2e Old kitchen ${RUN}`;
const FIELD = '[data-testid=printing-setting-kitchen_printer]';
let printerId = '';
let before: string | null = null;

test.afterAll(() => {
  psql(`update printing_settings set kitchen_printer_id = ${before ? `'${before}'` : 'null'} where kitchen_printer_id = '${printerId}'`);
  psql(`delete from printing_printer where name = '${KITCHEN}'`);
});

async function switched(context: BrowserContext, on: boolean): Promise<void> {
  const done = await api(context, A, 'POST', '/printing/printers/update', { printer_id: printerId, is_active: on });
  expect(done.status, JSON.stringify(done.data)).toBe(200);
}

/** The field's text as Ionic paints it closed, and the line under it. */
function painted(page: Page): { text: Locator; helper: Locator } {
  const field = shown(page).locator(FIELD);
  return { text: field.locator('[part~="text"]'), helper: field.locator('.helper-text') };
}

/** The kitchen's field painted and in sight, below the receipt settings on a phone. */
async function settingsReady(page: Page): Promise<void> {
  await expect(painted(page).text).toHaveText(/\S/);
  await shown(page).locator(FIELD).scrollIntoViewIfNeeded();
}

/** The kitchen's list opened at the size the page has now: a list left open would stay where the last size put it. */
async function listOpen(page: Page): Promise<Locator> {
  await page.keyboard.press('Escape');
  await expect(page.locator('ion-select-popover')).toHaveCount(0);
  await settingsReady(page);
  await shown(page).locator(FIELD).click();
  const offered = page.locator('ion-select-popover ion-radio', { hasText: KITCHEN });
  await expect(offered).toBeVisible();
  return offered;
}

test('the kitchen printer chosen and then switched off stays named, inactive, and says where the paper goes', async ({ page, context }) => {
  await login(page, A, '/printing/settings');
  // Once per run, so a repeat finds the same printer and still puts the business's own choice back after it.
  if (!printerId) {
    before = (await api<{ kitchen_printer_id: string | null }>(context, A, 'GET', '/printing/settings')).data.kitchen_printer_id;
    const created = await api<{ id: string }>(context, A, 'POST', '/printing/printers', { name: KITCHEN, kind: 'network', address: '10.0.0.78', usage: 'kitchen' });
    expect(created.status, JSON.stringify(created.data)).toBe(201);
    printerId = created.data.id;
  }
  const chosen = await api(context, A, 'POST', '/printing/settings', { kitchen_printer: printerId });
  expect(chosen.status, JSON.stringify(chosen.data)).toBe(200);
  await switched(context, false);

  await page.reload();
  const { text, helper } = painted(page);
  await expect(text).toHaveText(`${KITCHEN} (inactive)`);
  await expect(helper).toHaveText('It is inactive: meanwhile, it comes out of the first active one of this role.');
  await fleetShots(page, 'printing-settings-inactive', settingsReady);

  const offered = await listOpen(page);
  await expect(offered).toHaveText(`${KITCHEN} (inactive)`);
  await expect(offered).toHaveJSProperty('disabled', true);
  await fleetShots(page, 'printing-settings-inactive-open', async (p) => {
    await listOpen(p);
  });
  await page.keyboard.press('Escape');
  await expect(page.locator('ion-select-popover')).toHaveCount(0);

  // Switched on again from elsewhere: the field, live, names it as any other printer, with nothing under it.
  await switched(context, true);
  await expect(text).toHaveText(KITCHEN);
  await expect(helper).toHaveCount(0);
});

test('in Spanish it says «(inactiva)» and where the paper goes meanwhile', async ({ browser }) => {
  await whileSignedInSpanish(browser, { width: 1440, height: 900 }, '/printing/settings', async (page, context) => {
    await switched(context, false);
    await page.reload();
    const { text, helper } = painted(page);
    await expect(text).toHaveText(`${KITCHEN} (inactiva)`);
    await expect(helper).toHaveText('Está inactiva: mientras tanto, sale por la primera activa con esa función.');
    await fleetShots(page, 'printing-settings-inactive-es', settingsReady);
  });
});
