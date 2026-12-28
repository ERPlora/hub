// flow: BASE-F53 (base/WORKBOOK.md) · HUBS-F11, HUBS-F25 of the SaaS (hubs/WORKBOOK.md)
// A till where the owner is in the business and a new employee signs in on erplora.com in the same browser: «Accept and
// enter» and «Open» enter as the employee, never as the owner who was in; with the employee already in, «Open» goes on
// without the PIN; and a link of the business's own pages keeps whoever is in.
// The real Hub and the real SaaS of this run's stack, with fresh accounts and a business of its own; everything happens
// in the owner's browser, the till.
import { expect, type Page, test } from '@playwright/test';

import { choosePin, pressPin, userMenu } from './access-door';
import { api } from './hub-api';
import { loginTimeout } from './login-trip';
import { shown } from './page-on-view';
import { businessByPin, closeAccounts, invitesAsEmployee, type SaasOwner } from './saas-owner';
import { signInOnView } from './saas-sign-in';
import { SAAS } from './stack';

const OWNER_PIN = '4826';
const EMPLOYEE_PIN = '9071';
const OWNER_NAME = 'e2e-open-other-owner';
const EMPLOYEE_NAME = 'e2e-open-other-employee';

test.describe.configure({ mode: 'serial' });

let owner: SaasOwner;
let employee: SaasOwner;
let origin: string;
let till: Page;

test.beforeAll(async ({ browser }) => {
  const made = await businessByPin(browser, 'open-other', OWNER_PIN);
  ({ owner, employee, origin } = made);
  await invitesAsEmployee(owner, employee, made.business);
  till = owner.page;
});

test.afterAll(async () => {
  await closeAccounts(owner, employee);
});

/** The name the business gives whoever is in on the till. */
async function whoIsIn(): Promise<string> {
  const me = await api<{ user: { label: string } | null }>(till.context(), origin, 'GET', '/me');
  return me.data.user?.label ?? '';
}

/** The entry of erplora.com on the till, and its button `testId` pressed. */
async function pressOnErploraCom(testId: string): Promise<void> {
  await till.goto(`${SAAS}/launch`);
  await till.getByTestId(testId).click();
}

test('HUBS-F25: «Accept and enter» with the owner in the business enters as the employee', async () => {
  expect(await whoIsIn()).toContain(OWNER_NAME);
  // The owner signed out of erplora.com and still in the business; the employee signs in on erplora.com.
  await till.context().clearCookies({ domain: new URL(SAAS).hostname });
  expect(await whoIsIn()).toContain(OWNER_NAME);
  await till.goto(`${SAAS}/launch`);
  await signInOnView(till, origin, employee.credentials);

  await till.getByTestId('launch-accept').click();
  await expect(till).toHaveURL(`${origin}/pin/setup?next=%2F`, { timeout: loginTimeout() });
  expect(await whoIsIn()).toContain(EMPLOYEE_NAME);
  await choosePin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
});

test('BASE-F53: «Open» with the same person in lands on the Home without the PIN', async () => {
  await pressOnErploraCom('launch-open');
  await expect(till).toHaveURL(`${origin}/`, { timeout: loginTimeout() });
  expect(await whoIsIn()).toContain(EMPLOYEE_NAME);
});

test('HUBS-F11: «Open» with another person in enters as whoever is signed in on erplora.com', async () => {
  await userMenu(till, 'switch-user');
  await shown(till).getByTestId('pin-face').filter({ hasText: OWNER_NAME }).click();
  await pressPin(till, OWNER_PIN);
  await expect(till.locator('ion-menu [data-testid="user-menu-trigger"] .sidebar-user-name')).toContainText(OWNER_NAME);

  // From the business itself, its way in keeps whoever is in.
  await till.evaluate(() => location.assign('/auth/login?next=/profile'));
  await expect(till).toHaveURL(`${origin}/profile`);
  expect(await whoIsIn()).toContain(OWNER_NAME);

  await pressOnErploraCom('launch-open');
  await expect(till).toHaveURL(`${origin}/`, { timeout: loginTimeout() });
  expect(await whoIsIn()).toContain(EMPLOYEE_NAME);
});
