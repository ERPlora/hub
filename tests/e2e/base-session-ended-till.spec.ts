// flow: BASE-F58 (base/WORKBOOK.md) · HUBS-F27 of the SaaS (hubs/WORKBOOK.md)
// A shared till of a business that enters by PIN, open on the Sales app with the employee who entered there with their
// PIN, when the owner removes that employee from the business in erplora.com's panel: the till hears that its session
// ended (its live stream's reconnection gets the 401 and the SDK reloads the page, `@erplora/ui` `host-closed.ts`) and
// lands by itself on its Access page, which says «Your session has ended», and still says it after a reload.
// The real Hub and the real SaaS of this run's stack, fresh accounts signed up on the SaaS's screens and a business
// created through its API, as base-session-revoke.spec.ts does; the removal is made on the panel, as the owner makes it.
import { expect, type Page, test } from '@playwright/test';

import { choosePin, pressPin, userMenu } from './access-door';
import { turnOn } from './app-commands';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { businessOnSaas, joinsAsEmployee, type SaasBusiness, type SaasOwner, signUpOnSaas } from './saas-owner';
import { capturedAtEachSize } from './screen';
import { rowAction } from './service-helpers';
import { SAAS, STACK } from './stack';

const SAAS_STEP = 30_000;
const OWNER_PIN = '4826';
const EMPLOYEE_PIN = '9071';

let owner: SaasOwner;
let employee: SaasOwner;
let business: SaasBusiness;
let memberId: string;
let origin: string;
let till: Page;

/** The till's page on the Sales app once its live stream is open (from then on, a 401 means its session ended). */
async function onTheTill(path: string): Promise<void> {
  const streaming = till.waitForResponse((answer) => new URL(answer.url()).pathname === '/api/live' && answer.status() === 200);
  await till.goto(`${origin}${path}`);
  await streaming;
  await expect(shown(till).locator('.pos-catalog')).toBeVisible();
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  owner = await signUpOnSaas(browser, 'till-owner');
  employee = await signUpOnSaas(browser, 'till-employee');
  business = await businessOnSaas(owner, { name: `Till ${Date.now().toString(36)}`, country: 'ES' });
  memberId = await joinsAsEmployee(owner, employee, business);
  origin = STACK.hub(business.slug);
  // The owner turns on Sales and chooses a PIN: from then on the business enters its tills by PIN.
  await login(owner.page, origin, '/apps', owner.credentials);
  await turnOn(owner.context, origin, 'sale');
  const pin = await api(owner.context, origin, 'POST', '/me/pin', { pin: OWNER_PIN });
  expect(pin.status, JSON.stringify(pin.data)).toBe(200);
});

test.afterAll(async () => {
  await owner?.context.close();
  await employee?.context.close();
});

test('BASE-F58: removed from the business, the till they entered by PIN says on its PIN pad that the session ended', async () => {
  // The employee enters on a till with their account (the Free plan covers one device: they enter anyway) and chooses
  // their PIN there; then signs out and enters again with it, as a shift does.
  till = await employee.context.newPage();
  await till.goto(`${origin}/`);
  await expect(till.getByTestId('entry-hold')).toBeVisible({ timeout: SAAS_STEP });
  await till.getByTestId('entry-hold-submit').click();
  await expect(till).toHaveURL(`${origin}/pin/setup?next=%2F`, { timeout: SAAS_STEP });
  await choosePin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
  await userMenu(till, 'logout');
  await expect(till).toHaveURL(/\/login(\?|$)/);
  await shown(till).getByTestId('pin-face').filter({ hasText: 'e2e-till-employee' }).click();
  await pressPin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
  await onTheTill('/sale/pos');
  const session = (await employee.context.cookies(origin)).find((cookie) => cookie.name === 'sessionid')?.value;
  expect(session, 'the till’s session').toBeTruthy();

  const panel = owner.page;
  await panel.goto(`${SAAS}/dashboard/businesses/${business.id}/members`);
  await expect(shown(panel).getByTestId('members-row').first()).toBeVisible();
  await rowAction(panel, 'members', memberId, 'remove');
  await panel.getByTestId('remove-dialog-submit').click();
  await expect(panel.getByTestId('remove-dialog')).toBeHidden();

  // The till leaves by itself, never navigated by the test, for its PIN pad, which says why.
  await expect(till).toHaveURL(`${origin}/login?next=%2Fsale%2Fpos&notice=ended`, { timeout: SAAS_STEP });
  expect(psql(`SELECT count(*) FROM django_session WHERE session_key = '${session}'`)).toBe('0');
  const notice = shown(till).getByTestId('access-notice');
  await expect(notice).toContainText('Your session has ended');
  await expect(notice).toContainText('It expired or it was closed. Enter again.');
  await expect(shown(till).getByTestId('pin-face').filter({ hasText: 'e2e-till-employee' })).toHaveCount(0);
  await capturedAtEachSize(till, 'APP-BASE-3-BASE-F58-removed', 'access-notice');

  await till.reload();
  await expect(shown(till).getByTestId('access-notice')).toContainText('Your session has ended');
  await expect(till).toHaveURL(`${origin}/login?next=%2Fsale%2Fpos&notice=ended`);
});
