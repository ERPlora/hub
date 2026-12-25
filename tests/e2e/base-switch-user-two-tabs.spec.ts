// flow: BASE-F53, BASE-F60
// «Open» on erplora.com, in a browser that is already in the business, lands on the Home without the PIN pad. And a
// till open in two tabs of the same browser: when «Switch user» changes who serves in one, the other loads again as
// that person and keeps following what is opened in it. A business of its own, with its owner and an employee: a PIN in
// the hubs `a` or `b` would change every other spec's way in.
import { expect, type Page, test } from '@playwright/test';

import { entersChoosingPin, pressPin, userMenu } from './access-door';
import { shown } from './page-on-view';
import { businessByPin, closeAccounts, joinsAsEmployee, type SaasOwner } from './saas-owner';

const OWNER_PIN = '4826';
const EMPLOYEE_PIN = '9071';

test.describe.configure({ mode: 'serial' });

let owner: SaasOwner;
let employee: SaasOwner;
let origin: string;

test.beforeAll(async ({ browser }) => {
  const made = await businessByPin(browser, 'two-tabs', OWNER_PIN);
  ({ owner, employee, origin } = made);
  await joinsAsEmployee(owner, employee, made.business);
});

test.afterAll(async () => {
  await closeAccounts(owner, employee);
});

/** Whoever is in, on the card of the side menu of `page`. */
const nameOn = (page: Page) => page.locator('ion-menu [data-testid="user-menu-trigger"] .sidebar-user-name');

test('BASE-F53: «Open» on erplora.com, already in the business in this browser, lands on the Home and not on the PIN pad', async () => {
  // Where erplora.com's «Open» goes.
  await owner.page.goto(`${origin}/auth/login?next=/`);
  await expect(owner.page).toHaveURL(`${origin}/`);
  await owner.page.setViewportSize({ width: 1440, height: 900 });
  await expect(nameOn(owner.page)).toContainText('e2e-two-tabs-owner');
});

test('BASE-F60: «Switch user» in a tab loads the other one again as whoever entered, and it keeps up to date', async () => {
  const till = employee.page;
  await entersChoosingPin(till, origin, EMPLOYEE_PIN);
  const other = await till.context().newPage();
  await other.setViewportSize({ width: 1440, height: 900 });
  await other.goto(`${origin}/profile`);
  await expect(nameOn(other)).toContainText('e2e-two-tabs-employee');

  await userMenu(till, 'switch-user');
  await shown(till).getByTestId('pin-face').filter({ hasText: 'e2e-two-tabs-owner' }).click();
  await pressPin(till, OWNER_PIN);
  await expect(nameOn(till)).toContainText('e2e-two-tabs-owner');

  await expect(nameOn(other)).toContainText('e2e-two-tabs-owner');
  await expect(other).toHaveURL(`${origin}/profile`);
  // Its faces come through the tab's live connection, which has to take the new screen's reads.
  await userMenu(other, 'switch-user');
  await expect(shown(other).getByTestId('pin-face')).toHaveCount(2);
});
