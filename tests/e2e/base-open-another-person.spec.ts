// flow: BASE-F53 (base/WORKBOOK.md) · HUBS-F11, HUBS-F25 of the SaaS (hubs/WORKBOOK.md)
// A till where the owner is in the business and a new employee signs in on erplora.com in the same browser: «Accept and
// enter» and «Open» lead to Access, where the employee identifies themselves, and the owner stays in until then; with the
// employee already in, «Open» goes on without the PIN; and a link of the business's own pages keeps whoever is in.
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

/** «Open» on erplora.com's entry, on the till. */
async function openFromErploraCom(): Promise<void> {
  await till.goto(`${SAAS}/launch`);
  await till.getByTestId('launch-open').click();
}

/** Access on the till, with the owner still in the business. */
async function accessWithTheOwnerIn(): Promise<void> {
  await expect(till).toHaveURL(`${origin}/login?next=%2F`, { timeout: loginTimeout() });
  await expect(shown(till).getByTestId('access-tabs')).toBeVisible();
  expect(await whoIsIn()).toContain(OWNER_NAME);
}

test('HUBS-F25: «Accept and enter» with the owner in the business asks the employee to identify themselves', async () => {
  expect(await whoIsIn()).toContain(OWNER_NAME);
  // The owner signed out of erplora.com and still in the business; the employee signs in on erplora.com.
  await till.context().clearCookies({ domain: new URL(SAAS).hostname });
  expect(await whoIsIn()).toContain(OWNER_NAME);
  await till.goto(`${SAAS}/launch`);
  await signInOnView(till, origin, employee.credentials);

  await till.getByTestId('launch-accept').click();
  await accessWithTheOwnerIn();
  await shown(till).getByTestId('access-tab-account').click();
  await shown(till).getByTestId('access-account').click();
  await expect(till.getByTestId('login-form')).toBeVisible({ timeout: loginTimeout() });
  await signInOnView(till, origin, employee.credentials);
  await expect(till).toHaveURL(`${origin}/pin/setup?next=%2F`, { timeout: loginTimeout() });
  expect(await whoIsIn()).toContain(EMPLOYEE_NAME);
  await choosePin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
});

test('BASE-F53: «Open» with the same person in lands on the Home without the PIN', async () => {
  // Entering on a till left no session on erplora.com: the employee signs in there again.
  await till.goto(`${SAAS}/launch`);
  await signInOnView(till, origin, employee.credentials);
  await openFromErploraCom();
  await expect(till).toHaveURL(`${origin}/`, { timeout: loginTimeout() });
  expect(await whoIsIn()).toContain(EMPLOYEE_NAME);
});

test('HUBS-F11: «Open» with the owner in asks the employee for their PIN', async () => {
  await userMenu(till, 'switch-user');
  await shown(till).getByTestId('pin-face').filter({ hasText: OWNER_NAME }).click();
  await pressPin(till, OWNER_PIN);
  await expect(till.locator('ion-menu [data-testid="user-menu-trigger"] .sidebar-user-name')).toContainText(OWNER_NAME);

  // From the business itself, its way in keeps whoever is in.
  await till.evaluate(() => location.assign('/auth/login?next=/profile'));
  await expect(till).toHaveURL(`${origin}/profile`);
  expect(await whoIsIn()).toContain(OWNER_NAME);

  await openFromErploraCom();
  await accessWithTheOwnerIn();
  await shown(till).getByTestId('pin-face').filter({ hasText: EMPLOYEE_NAME }).click();
  await pressPin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
  expect(await whoIsIn()).toContain(EMPLOYEE_NAME);
});
