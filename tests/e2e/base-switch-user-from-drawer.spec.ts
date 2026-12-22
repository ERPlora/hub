// flow: BASE-F60
// Below the pinned menu the person's card lives in a drawer, and «Switch user» has no side menu: the drawer goes away
// with it. The screen it opens answers all the same: a face opens its PIN pad and «Cancel» goes back. A business of its
// own, signed up on the SaaS's screens: a PIN in the hubs `a` or `b` would change every other spec's way in.
import { expect, type Page, test } from '@playwright/test';

import { openUserCard, pressPin } from './access-door';
import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { businessOnSaas, joinsAsEmployee, type SaasOwner, signUpOnSaas } from './saas-owner';
import { STACK } from './stack';

const OWNER_PIN = '4826';
const EMPLOYEE_PIN = '9071';
/** The sizes whose menu is a drawer. */
const DRAWER_SIZES = [
  { label: '375x667', width: 375, height: 667 },
  { label: '390x844', width: 390, height: 844 },
  { label: '820x1180', width: 820, height: 1180 },
];

test.describe.configure({ mode: 'serial' });

let owner: SaasOwner;
let employee: SaasOwner;
let origin: string;
let till: Page;

/** On the Profile, the drawer opened, the person's card tapped and «Switch user» picked: its faces on view. */
async function switchUserFromTheDrawer(): Promise<void> {
  await till.goto(`${origin}/profile`);
  await expect(shown(till).getByTestId('profile-first-name')).toBeVisible();
  await openUserCard(till);
  await till.locator('ion-popover [data-testid="user-menu-switch-user"]').click();
  await expect(till).toHaveURL(`${origin}/switch-user`);
  await expect(shown(till).getByTestId('pin-face')).toHaveCount(2);
}

test.beforeAll(async ({ browser }) => {
  owner = await signUpOnSaas(browser, 'switch-drawer-owner');
  employee = await signUpOnSaas(browser, 'switch-drawer-employee');
  const business = await businessOnSaas(owner, { name: `Switch drawer ${Date.now().toString(36)}`, country: 'ES' });
  await joinsAsEmployee(owner, employee, business);
  origin = STACK.hub(business.slug);
  await login(owner.page, origin, '/', owner.credentials);
  const pin = await api<{ set: boolean }>(owner.context, origin, 'POST', '/me/pin', { pin: OWNER_PIN });
  expect(pin.status, JSON.stringify(pin.data)).toBe(200);
  // The till is the employee's: they enter after the owner (one device at a time on the Free plan, asked first) and are
  // asked for a PIN of their own.
  till = employee.page;
  await till.goto(`${origin}/`);
  await till.getByTestId('entry-hold-submit').click({ timeout: 30_000 });
  await expect(till).toHaveURL(`${origin}/pin/setup?next=%2F`, { timeout: 30_000 });
  await pressPin(till, EMPLOYEE_PIN);
  await expect(shown(till).getByTestId('pin-setup-step')).toHaveText('Confirm your PIN');
  await pressPin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
});

test.afterAll(async () => {
  // The till's session, for a sweep of its screens (as base-access-pinpad-fit.spec.ts saves it).
  if (process.env.E2E_SAVE_STORAGE_STATE) await employee?.context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  await owner?.context.close();
  await employee?.context.close();
});

for (const { label, width, height } of DRAWER_SIZES) {
  test(`BASE-F60: at ${label}, «Switch user» picked in the drawer answers: a face, its PIN pad and «Cancel»`, async () => {
    await till.setViewportSize({ width, height });
    await switchUserFromTheDrawer();
    await shown(till).getByTestId('pin-face').filter({ hasText: 'e2e-switch-drawer-employee' }).click({ timeout: 10_000 });
    await expect(shown(till).getByTestId('pinpad-key-1')).toBeVisible();
    await capture(till, `hub-4013-pin-pad-${label}`);
    await pressPin(till, EMPLOYEE_PIN);
    await expect(till).toHaveURL(`${origin}/profile`);

    await switchUserFromTheDrawer();
    await capture(till, `hub-4013-faces-${label}`);
    await shown(till).getByTestId('switch-user-cancel').click({ timeout: 10_000 });
    await expect(till).toHaveURL(`${origin}/profile`);
    // The screen it goes back to answers too, and its drawer opens again.
    await openUserCard(till);
  });
}
