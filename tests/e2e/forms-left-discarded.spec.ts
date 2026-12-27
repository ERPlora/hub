// flow: CASH_REGISTER-F01 TIP-F01 PRINTING-F06 SALE-F34 COMBO-F05 DEMO-F01 CUSTOMER-F04 CUSTOMER-F32 TAX-F11 BASE-F79 BASE-F69 BASE-F65
// What is written on the settings of Cash register, Tips, Printing and Sales & POS, the builder of a menu, «New item» of Demo, a
// customer's card with its health and allergies and the tax region, and in the Hub's own screens a person's badge, a
// device's name in Settings and the PIN of My profile, discarded on the way out through «Mis apps», is gone
// when that screen is opened again: Ionic keeps the page under the screens opened after it, and opening it again shows
// that same page. The card's edit is gone too when Customers is left from another card opened over it, though Ionic
// tells the card under it nothing. It opens as saved, as the owner of `a`, in Spanish, at the fleet's three sizes.
// Nothing is saved; the menu and the cards the file makes carry the run's tag and go away around the file. Tips'
// settings form is the page's own and Printing's sits in a part inside the page, as the card's health and allergies do.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { openUserCard } from './access-door';

import { capture } from './captures';
import { cleanUp as forgetCards, createCard, e2eName, openFromTheList, spanishMobile } from './customer-helpers';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { EMPLOYEE } from './saas-sign-in';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { openInside } from './router';
import { pickSelect } from './tax-helpers';
import { fromSideMenu } from './topbar';
import { discardedOnTheWayOut } from './unsaved-back-helpers';

const TAG = 'E2E left discarded';
const MENU = `${TAG} ${Date.now().toString(36)}`;
let menu = '';
let card: { id: string; name: string } | undefined;
const ALLERGIES = 'PPD (tinte)';

const forget = () =>
  psql(
    [
      `delete from combo_choicegroup where combo_id in (select id from combo_combo where name like '${TAG}%')`,
      `delete from combo_combo where name like '${TAG}%'`,
    ].join('; '),
  );

appsOnForTheFile(['cash_register', 'tip', 'printing', 'sale', 'combo', 'demo', 'customer', 'tax']);
test.beforeAll(forget);
test.afterAll(forget);
test.afterAll(() => forgetCards());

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

/** The card of the file, with her permission and her allergies noted; made once, by the first test that needs it. */
async function cardOfTheFile(context: BrowserContext): Promise<{ id: string; name: string }> {
  if (!card) {
    card = await createCard(context, { name: e2eName('Left discarded'), phone: spanishMobile() });
    for (const [path, body] of [
      ['/customer/health/grant', { notice_text: 'Doy mi permiso para que guardéis mis alergias.' }],
      ['/customer/health/update', { allergies: ALLERGIES }],
    ] as const) {
      expect((await api(context, A, 'POST', path, { customer_id: card.id, ...body })).status, path).toBeLessThan(300);
    }
  }
  return card;
}

let employeeEntered = false;

/** The owner of `a` on Employees, and the employee of `a`, who enters once first so the business has them: a fresh e2e
 *  database has only who entered. */
async function onEmployees(browser: Browser, size: { width: number; height: number }) {
  if (!employeeEntered) {
    const visit = await signedInSpanish(browser, size, '/', EMPLOYEE);
    await visit.context.close();
    employeeEntered = true;
  }
  const signed = await signedInSpanish(browser, size, '/employees');
  const staff = await api<{ people: { id: string; role: string }[] }>(signed.context, A, 'GET', '/people');
  return { ...signed, person: staff.data.people.find((one) => one.role === 'hub_employee')!.id };
}

const value = (control: Locator): Promise<unknown> => control.evaluate((element) => (element as HTMLElement & { value?: unknown }).value);

/** Through «Mis apps» to Taxes with the changes discarded, back to Customers and `card` opened again from its list:
 *  it shows its data, not its edit form. */
async function cardOpenedAgain(page: Page, card: { id: string; name: string }): Promise<void> {
  await discardedOnTheWayOut(page, 'Clientes');
  await page.waitForURL(/\/customer\/customers$/);
  await openFromTheList(page, card);
  await expect(shown(page).locator('[data-testid=customer-edit-form]')).toHaveCount(0);
}

/** A switch of each app's settings, and the name «Mis apps» gives the app. */
const SETTINGS = [
  { flow: 'CASH_REGISTER-F01', app: 'Caja', path: 'cash_register', toggle: 'cash-register-setting-require_blind_count', shot: 'cash-register-settings' },
  { flow: 'TIP-F01', app: 'Propinas', path: 'tip', toggle: 'tip-settings-enabled', shot: 'tip-settings' },
  { flow: 'PRINTING-F06', app: 'Impresión', path: 'printing', toggle: 'printing-setting-open_drawer_on_sale', shot: 'printing-settings' },
];

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  for (const settings of SETTINGS) {
    test(`${settings.flow} a setting changed and discarded on the way out is back as saved when the settings are opened again, at ${label}`, async ({ browser }) => {
      test.setTimeout(180_000);
      const { context, page } = await signedInSpanish(browser, size, `/${settings.path}/settings`);
      await saveSessionForTheSweep(context);
      const toggle = () => shown(page).locator(`[data-testid=${settings.toggle}]`);
      await expect(toggle()).toBeVisible({ timeout: 30_000 });
      const saved = await toggle().evaluate((element) => (element as HTMLElement & { checked: boolean }).checked);
      await toggle().click();
      await expect(toggle()).toHaveJSProperty('checked', !saved);

      await discardedOnTheWayOut(page, settings.app);
      await page.waitForURL(new RegExp(`/${settings.path}/`));
      await shown(page).locator('[data-testid=tab-settings]').click();
      await page.waitForURL(new RegExp(`/${settings.path}/settings$`));

      await expect(toggle()).toHaveJSProperty('checked', saved);
      await capture(page, `${settings.shot}-after-discard-${label}`);
      await context.close();
    });
  }

  test(`SALE-F34 a maximum discount changed and discarded on the way out is back as saved when the settings are opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/sale/settings');
    await saveSessionForTheSweep(context);
    const discount = () => shown(page).locator('[data-testid=sale-settings-field-max_discount_percent]');
    await expect(discount()).toBeVisible({ timeout: 30_000 });
    const saved = await value(discount());
    const changed = saved === '55' ? '45' : '55';
    await discount().locator('input').fill(changed);
    await expect.poll(() => value(discount())).toBe(changed);

    await discardedOnTheWayOut(page, 'Ventas / TPV');
    await page.waitForURL(/\/sale\//);
    await shown(page).locator('[data-testid=tab-settings]').click();
    await page.waitForURL(/\/sale\/settings$/);

    await expect.poll(() => value(discount())).toBe(saved);
    await capture(page, `sale-settings-after-discard-${label}`);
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

  test(`CUSTOMER-F04 CUSTOMER-F32 a card's edit and its allergies discarded on the way out are gone when the card is opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/customer/customers');
    const card = await cardOfTheFile(context);
    await page.goto(`${A}/customer/customers/${card.id}`);
    await saveSessionForTheSweep(context);
    const allergies = shown(page).locator('[data-testid=customer-health-allergies]');
    await expect(allergies).toContainText(ALLERGIES, { timeout: 30_000 });
    await shown(page).locator('[data-testid=customer-detail-edit]').click();
    await shown(page).locator('[data-testid=customer-form-city] input').fill('Sevilla descartada');
    await shown(page).locator('[data-testid=customer-health-edit]').click();
    await shown(page).locator('[data-testid=customer-health-allergies-input] textarea').fill('Látex descartado');

    await cardOpenedAgain(page, card);
    await expect(shown(page).locator('[data-testid=customer-health-form]')).toHaveCount(0);
    await expect(allergies).toContainText(ALLERGIES);
    await capture(page, `customer-card-after-discard-${label}`);
    await context.close();
  });

  test(`CUSTOMER-F04 a card's edit left under another card is gone once Customers is left from that card, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/customer/customers');
    const card = await cardOfTheFile(context);
    const other = await createCard(context, { name: e2eName('Left discarded, over it') });
    await page.goto(`${A}/customer/customers/${card.id}`);
    await saveSessionForTheSweep(context);
    await shown(page).locator('[data-testid=customer-detail-edit]').click({ timeout: 30_000 });
    await shown(page).locator('[data-testid=customer-form-city] input').fill('Sevilla descartada');
    await openInside(page, `/customer/customers/${other.id}`);
    await expect(shown(page).locator('[data-testid=customer-detail-edit]')).toBeVisible();

    await cardOpenedAgain(page, card);
    await capture(page, `customer-card-under-another-after-discard-${label}`);
    await context.close();
  });

  test(`TAX-F11 a tax region chosen and discarded on the way out is back as saved when the settings are opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/tax/settings');
    await saveSessionForTheSweep(context);
    const region = () => shown(page).locator('[data-testid=tax-settings-region]');
    await expect(region()).toBeVisible({ timeout: 30_000 });
    const saved = await value(region());
    await pickSelect(page, region(), saved === 'ES-CE' ? 'Melilla (IPSI)' : 'Ceuta (IPSI)');
    await expect.poll(() => value(region())).not.toBe(saved);

    await discardedOnTheWayOut(page, 'Impuestos', { app: 'Clientes', at: /\/customer\// });
    await page.waitForURL(/\/tax\//);
    await shown(page).locator('[data-testid=tab-settings]').click();
    await page.waitForURL(/\/tax\/settings$/);

    await expect.poll(() => value(region())).toBe(saved);
    await capture(page, `tax-settings-after-discard-${label}`);
    await context.close();
  });

  test(`BASE-F79 a badge typed and discarded on the way out is gone when the person is opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page, person } = await onEmployees(browser, size);
    await saveSessionForTheSweep(context);
    const open = async () => {
      await shown(page).locator(`[data-testid=people-row][data-id="${person}"]`).click();
      await page.waitForURL(/\/employees\/[^/#]+$/);
    };
    const badge = () => shown(page).locator('[data-testid=person-badge-input]');
    await open();
    await badge().locator('input').fill('DESCARTADA-01');
    await expect.poll(() => value(badge())).toBe('DESCARTADA-01');

    await discardedOnTheWayOut(page, (to) => fromSideMenu(to, 'employees'));
    await page.waitForURL(/\/employees(#[\w-]+)?$/);
    await open();

    await expect.poll(() => value(badge())).toBe('');
    await capture(page, `person-badge-after-discard-${label}`);
    await context.close();
  });

  test(`BASE-F69 a device's name typed and discarded on the way out is back as saved when Settings is opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/settings');
    await saveSessionForTheSweep(context);
    const name = () => shown(page).locator('[data-testid=device-name]');
    await shown(page).locator('[data-testid=device-rename]').first().click();
    await name().locator('input').fill('Barra descartada');
    await expect.poll(() => value(name())).toBe('Barra descartada');

    await discardedOnTheWayOut(page, (to) => fromSideMenu(to, 'settings'));
    await page.waitForURL(/\/settings(#general)?$/);

    await expect(shown(page).locator('[data-testid=device-row]').first()).toBeVisible();
    await expect(name()).toHaveCount(0);
    await capture(page, `settings-devices-after-discard-${label}`);
    await context.close();
  });

  test(`BASE-F65 a PIN typed and discarded on the way out is gone when My profile is opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/profile');
    await saveSessionForTheSweep(context);
    const fresh = () => shown(page).locator('[data-testid=profile-pin-new]');
    await expect(fresh()).toBeVisible({ timeout: 30_000 });
    await fresh().locator('input').fill('9071');
    await expect.poll(() => value(fresh())).toBe('9071');

    await discardedOnTheWayOut(page, async (to) => {
      await openUserCard(to);
      await to.locator('ion-popover [data-testid="user-menu-profile"]').click();
    });
    await page.waitForURL(/\/profile$/);

    await expect.poll(() => value(fresh())).toBe('');
    await capture(page, `profile-pin-after-discard-${label}`);
    await context.close();
  });
}
