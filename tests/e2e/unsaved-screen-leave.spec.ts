// Leaving a screen with unsaved changes asks «Discard changes?» first (BASE-F05), in Chrome with Ionic's own router:
// on the settings of each app the QA saw leaving without asking, its first switch or field is changed without «Save»
// and the bar's Back is pressed (Android's Back presses that same Back on a screen). «Keep editing» stays with the
// change, which Back asks about again; «Discard changes» leaves. So do a card being edited (CUSTOMER-F04) and a secret
// typed in an automation's call. The side menu asks too, and with nothing changed Back leaves at once. The question is
// captured in the three sizes.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { shot } from './captures';
import { cleanUp, createCard, e2eName } from './customer-helpers';
import { deleteFlowsNamed, manualFlow } from './flow-helpers';
import { hostPage, login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';

/** The settings screens the QA left without being asked, by their app. */
const SCREENS = [
  { app: 'reservation', path: '/reservation/settings' },
  { app: 'table', path: '/table/settings' },
  { app: 'online_order', path: '/online_order/settings' },
  { app: 'tip', path: '/tip/settings' },
  { app: 'attendance', path: '/attendance/settings' },
  { app: 'cash_register', path: '/cash_register/settings' },
  { app: 'sale', path: '/sale/settings' },
  { app: 'inventory', path: '/inventory/settings' },
  { app: 'invoice', path: '/invoice/issuer' },
] as const;

const FLOW_TAG = 'e2e unsaved ';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A);
  await turnOnMissing(context, A, [...SCREENS.map((screen) => screen.app), 'customer', 'flow'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  cleanUp();
  deleteFlowsNamed(FLOW_TAG);
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

const question = (page: Page): Locator => page.locator('ion-modal.ep-confirm-dialog').last();

/** The screen's first switch, or else its first field, changed as a person would, without «Save». */
async function changeSomething(page: Page): Promise<void> {
  const screen = shown(page);
  await screen.locator('form, ion-toggle, ion-input').first().waitFor({ state: 'visible' });
  const toggle = screen.locator('ion-toggle:not([disabled])').first();
  if (await toggle.count()) {
    await toggle.click();
    return;
  }
  const field = screen.locator('ion-input:not([disabled]) input').first();
  await field.fill(`${await field.inputValue()}1`);
  await field.blur();
}

async function pressBack(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=topbar-back]').click();
}

async function answer(page: Page, choice: 'keep' | 'discard'): Promise<void> {
  const asked = question(page);
  await expect(asked).toBeVisible();
  await asked.locator(choice === 'keep' ? '.ep-form-modal__cancel' : '.ep-form-modal__submit').click();
  await expect(asked).toBeHidden();
}

/** Back with what `change` left unsaved: «Keep editing» stays on `path`, «Discard changes» leaves it. */
async function asksBeforeLeaving(page: Page, path: string): Promise<void> {
  await pressBack(page);
  await expect(question(page)).toContainText('Discard changes?');
  await answer(page, 'keep');
  expect(new URL(page.url()).pathname).toBe(path);
  await pressBack(page);
  await answer(page, 'discard');
  await expect.poll(() => new URL(page.url()).pathname).not.toBe(path);
}

test('CUSTOMER-F04: a card being edited asks before Back leaves what was typed', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Unsaved edit') });
  const path = `/customer/customers/${card.id}`;
  await page.goto(`${A}${path}`);
  await shown(page).locator('[data-testid=customer-detail-edit]').click();
  await shown(page).locator('[data-testid=customer-form-city] input').fill('Sevilla');
  await asksBeforeLeaving(page, path);
});

test('FLOW-F26: a secret typed in a call and not saved asks before Back leaves the automation', async ({ page, context }) => {
  await login(page, A, '/flow/automations');
  const step = { id: 's1', kind: 'http', method: 'GET', url: 'https://example.com/hook', headers: {}, body: '' };
  const id = await manualFlow(context, `${FLOW_TAG}${Date.now()}`, [step], []);
  const path = `/flow/automations/${id}`;
  await page.goto(`${A}${path}`);
  await shown(page).locator('[data-testid=flow-step-open-s1]').click();
  await shown(page).locator('[data-testid=flow-http-secrets-s1-name] input').fill('crm_token');
  await shown(page).locator('[data-testid=flow-http-secrets-s1-value] input').fill('sk_test_e2e');
  await asksBeforeLeaving(page, path);
});

for (const { app, path } of SCREENS) {
  test(`BASE-F05: ${path} asks before Back leaves it with a change not saved`, async ({ page }) => {
    await login(page, A, path);
    await changeSomething(page);
    await pressBack(page);
    await expect(question(page)).toContainText('Discard changes?');
    await expect(question(page)).toContainText('What you changed on this screen has not been saved.');
    await answer(page, 'keep');
    expect(new URL(page.url()).pathname, `${app}: «Keep editing» stays`).toBe(path);

    await pressBack(page);
    await answer(page, 'discard');
    await expect.poll(() => new URL(page.url()).pathname, { message: `${app}: «Discard changes» leaves` }).not.toBe(path);
  });
}

test('BASE-F05: the side menu asks too, and Back with nothing changed leaves at once', async ({ page }) => {
  await login(page, A, '/reservation/settings');
  await changeSomething(page);
  await shown(page).locator('[data-testid=nav-home]').or(page.locator('[data-testid=nav-home]')).first().click();
  await answer(page, 'keep');
  expect(new URL(page.url()).pathname).toBe('/reservation/settings');

  await page.goto(`${A}/reservation/settings`);
  await shown(page).locator('form').first().waitFor({ state: 'visible' });
  await pressBack(page);
  await expect.poll(() => new URL(page.url()).pathname).not.toBe('/reservation/settings');
  await expect(question(page)).toBeHidden();
});

test('BASE-F05: the question in the three sizes', async ({ page }) => {
  await login(page, A, '/reservation/settings');
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.goto(`${A}/reservation/settings`);
    await changeSomething(page);
    await pressBack(page);
    await expect(question(page)).toBeVisible();
    await page.screenshot({ path: shot(`unsaved-screen-question-${size.width}x${size.height}`) });
    await answer(page, 'keep');
  }
});
