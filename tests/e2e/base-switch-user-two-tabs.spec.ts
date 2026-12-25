// flow: BASE-F53, BASE-F60
// «Open» on erplora.com, in a browser that is already in the business, lands on the Home without the PIN pad. And a
// till open in two tabs of the same browser: when «Switch user» changes who serves in one, the other loads again as
// that person and keeps following what is opened in it; with something unsaved in it, which was of whoever left, it
// loads again without the browser's question. A business of its own, with its owner and an employee: a PIN in the hubs
// `a` or `b` would change every other spec's way in.
import { type Dialog, expect, type Page, test } from '@playwright/test';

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

/** «Switch user» on `till`, to the person `name` with their `pin`. */
async function switchTo(till: Page, name: string, pin: string): Promise<void> {
  await userMenu(till, 'switch-user');
  await shown(till).getByTestId('pin-face').filter({ hasText: name }).click();
  await pressPin(till, pin);
  await expect(nameOn(till)).toContainText(name);
}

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

  await switchTo(till, 'e2e-two-tabs-owner', OWNER_PIN);

  await expect(nameOn(other)).toContainText('e2e-two-tabs-owner');
  await expect(other).toHaveURL(`${origin}/profile`);
  // Its faces come through the tab's live connection, which has to take the new screen's reads.
  await userMenu(other, 'switch-user');
  await expect(shown(other).getByTestId('pin-face')).toHaveCount(2);
});

test('BASE-F60: a tab with something unsaved loads again as whoever entered in the other, without the browser asking', async () => {
  const till = employee.page;
  await switchTo(till, 'e2e-two-tabs-employee', EMPLOYEE_PIN);

  const unsaved = await till.context().newPage();
  await unsaved.setViewportSize({ width: 1440, height: 900 });
  await unsaved.goto(`${origin}/profile`);
  await expect(nameOn(unsaved)).toContainText('e2e-two-tabs-employee');
  await shown(unsaved).locator('[data-testid=profile-pin-new] input').pressSequentially('1357');
  const asked: string[] = [];
  // Whoever is at the tab would answer «stay»: the page must not ask it at all.
  unsaved.on('dialog', (dialog: Dialog) => {
    asked.push(dialog.type());
    void dialog.dismiss();
  });

  await switchTo(till, 'e2e-two-tabs-owner', OWNER_PIN);

  await expect(nameOn(unsaved)).toContainText('e2e-two-tabs-owner');
  expect(asked).toEqual([]);
  await unsaved.close();
});
