// flow: BASE-F80 (base/WORKBOOK.md)
// A seasonal waiter who comes back: an employee who entered the business and chose a PIN there is removed on erplora.com
// and, invited again, accepts. With the owner's shared device open on «Switch user», their face leaves it and comes
// back by itself, Employees shows them as active, and their PIN of always opens the device, without their account.
// The real Hub and the real SaaS of this run's stack, with fresh accounts and a business of its own.
import { expect, test } from '@playwright/test';

import { entersChoosingPin, pressPin } from './access-door';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { businessOnSaas, joinsAsEmployee, saasPost, type SaasBusiness, type SaasOwner, signUpOnSaas } from './saas-owner';
import { capturedAtEachSize } from './screen';
import { STACK } from './stack';

const SAAS_STEP = 30_000;
const OWNER_PIN = '4826';
const EMPLOYEE_PIN = '9071';
const EMPLOYEE_NAME = 'e2e-back-employee';

let owner: SaasOwner;
let employee: SaasOwner;
let business: SaasBusiness;
let origin: string;

test.beforeAll(async ({ browser }) => {
  owner = await signUpOnSaas(browser, 'back-owner');
  employee = await signUpOnSaas(browser, 'back-employee');
  business = await businessOnSaas(owner, { name: `Back ${Date.now().toString(36)}`, country: 'ES' });
  origin = STACK.hub(business.slug);
  await login(owner.page, origin, '/', owner.credentials);
  const pin = await api(owner.context, origin, 'POST', '/me/pin', { pin: OWNER_PIN });
  expect(pin.status, JSON.stringify(pin.data)).toBe(200);
});

test.afterAll(async () => {
  await owner?.context.close();
  await employee?.context.close();
});

test('BASE-F80: back in the business, their face is on the shared device again and their PIN opens it', async () => {
  const memberId = await joinsAsEmployee(owner, employee, business);
  await entersChoosingPin(await employee.context.newPage(), origin, EMPLOYEE_PIN);

  // The plan covers one device, so the owner's lost its session: they enter on it again and leave it on «Switch user».
  const till = owner.page;
  const faces = shown(till).getByTestId('pin-face');
  const face = faces.filter({ hasText: EMPLOYEE_NAME });
  await till.goto(`${origin}/`);
  await faces.filter({ hasText: 'e2e-back-owner' }).click();
  await pressPin(till, OWNER_PIN);
  await till.getByTestId('entry-hold-submit').click();
  await expect(till).toHaveURL(`${origin}/`);
  await till.goto(`${origin}/switch-user`);
  await expect(face).toBeVisible();

  const removed = await saasPost(owner.context, '/hubs/members/remove', { id: memberId });
  expect(removed.status(), await removed.text()).toBe(200);
  await expect(face).toHaveCount(0, { timeout: SAAS_STEP });

  await joinsAsEmployee(owner, employee, business);
  await expect(face).toBeVisible({ timeout: SAAS_STEP });
  await capturedAtEachSize(till, 'BASE-F80-switch-user', 'pin-face');

  await till.goto(`${origin}/employees`);
  const row = shown(till).getByTestId('people-row').filter({ hasText: EMPLOYEE_NAME });
  await expect(row.getByTestId('people-status')).toHaveText('Active');
  await capturedAtEachSize(till, 'BASE-F80-employees', 'people-row');

  await till.goto(`${origin}/switch-user`);
  await face.click();
  await pressPin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
  const me = await api<{ user: { label: string } }>(owner.context, origin, 'GET', '/me');
  expect(me.data.user.label).toContain(EMPLOYEE_NAME);
});
