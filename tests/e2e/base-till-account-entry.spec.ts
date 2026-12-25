// flow: BASE-F61, BASE-F52, BASE-F60 (base/WORKBOOK.md) · ACCOUNTS-F28 of the SaaS (accounts/WORKBOOK.md)
// On a shared till of a business that enters by PIN, nobody gets into someone else's erplora.com account. The owner set
// the till up with their account and chose a PIN; once they sign out, «Enter with your account» on the till's Access
// asks erplora.com for the credentials instead of opening the business as the owner, and after each entry with an
// account erplora.com keeps no session in that browser: an employee who enters there, and the owner who takes over from
// them with «Switch user», leave nobody's account behind.
// The real Hub and the real SaaS of this run's stack, with fresh accounts and a business created through the SaaS's API
// (`businessByPin`); everything happens in the owner's browser, the till.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { choosePin, pressPin, userMenu } from './access-door';
import { api } from './hub-api';
import { loginTimeout } from './login-trip';
import { shown } from './page-on-view';
import { businessByPin, joinsAsEmployee, type SaasOwner } from './saas-owner';
import { type Credentials, signInOnView } from './saas-sign-in';
import { SAAS } from './stack';

const OWNER_PIN = '4826';
const EMPLOYEE_PIN = '9071';
/** allauth's headless session of erplora.com: 200 with someone signed in in this browser, 401 with nobody. */
const SAAS_SESSION = `${SAAS}/_allauth/browser/v1/auth/session`;

test.describe.configure({ mode: 'serial' });

let owner: SaasOwner;
let employee: SaasOwner;
let origin: string;
let till: Page;

test.beforeAll(async ({ browser }) => {
  const business = await businessByPin(browser, 'till-account', OWNER_PIN);
  ({ owner, employee, origin } = business);
  await joinsAsEmployee(owner, employee, business.business);
  till = owner.page;
});

test.afterAll(async () => {
  await owner?.context.close();
  await employee?.context.close();
});

/** Whose erplora.com session this browser has: the status of allauth's session answer (401: nobody's). */
async function saasSession(context: BrowserContext): Promise<number> {
  return (await context.request.get(SAAS_SESSION)).status();
}

/** The name the business gives whoever is in on the till (`base.session.me`). */
async function whoIsIn(): Promise<string | null> {
  const me = await api<{ user: { label: string } | null }>(till.context(), origin, 'GET', '/me');
  return me.data.user?.label ?? null;
}

/** «Sign out» on the till, then «Account» › «Enter with your account» on its Access: erplora.com's sign-in form. */
async function signOutAndEnterWithAnAccount(): Promise<void> {
  await userMenu(till, 'logout');
  await expect(till).toHaveURL(/\/login(\?|$)/);
  await expect(shown(till).getByTestId('access-tabs')).toBeVisible();
  await shown(till).getByTestId('access-tab-account').click();
  await shown(till).getByTestId('access-account').click();
  await expect(till.getByTestId('login-form')).toBeVisible({ timeout: loginTimeout() });
  expect(new URL(till.url()).origin).toBe(SAAS);
}

/** The sign-in form of erplora.com filled with `credentials` (and its mailed code): back in the business. */
async function signIn(credentials: Credentials): Promise<void> {
  await signInOnView(till, origin, credentials);
  await expect(till).toHaveURL(new RegExp(`^${origin}/`), { timeout: loginTimeout() });
}

test('BASE-F61: after «Sign out», «Enter with your account» asks erplora.com for the credentials, never opens the owner’s business', async () => {
  // The owner entered with their account before anybody had a PIN: erplora.com's session is still theirs.
  expect(await saasSession(owner.context)).toBe(200);
  await signOutAndEnterWithAnAccount();
  expect(await saasSession(owner.context), 'nobody signed in to erplora.com at the till').toBe(401);
  await expect(till.getByTestId('login-form')).toBeVisible();
});

test('BASE-F52: whoever signs in there enters the business, and erplora.com keeps no session in the till', async () => {
  await signIn(owner.credentials);
  expect(await whoIsIn()).not.toBeNull();
  expect(await saasSession(owner.context)).toBe(401);
});

test('BASE-F60: an employee enters there with their account and the owner takes over by PIN: nobody’s account behind', async () => {
  await signOutAndEnterWithAnAccount();
  await signIn(employee.credentials);
  // The business already enters its tills by PIN and the employee has none: they choose it first (BASE-F54).
  await expect(till).toHaveURL(new RegExp(`^${origin}/pin/setup`));
  await choosePin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
  const theEmployee = await whoIsIn();
  expect(await saasSession(owner.context), 'the employee’s erplora.com session, not kept').toBe(401);

  await userMenu(till, 'switch-user');
  await expect(till).toHaveURL(`${origin}/switch-user`);
  const owners = shown(till).getByTestId('pin-face').filter({ hasNotText: theEmployee ?? '' });
  await expect(owners).toHaveCount(1);
  await owners.click();
  await pressPin(till, OWNER_PIN);
  await expect(till.getByTestId('toast').filter({ hasText: 'Now serving' }).first()).toBeVisible();
  expect(await whoIsIn()).not.toBe(theEmployee);
  expect(await saasSession(owner.context), 'nobody’s erplora.com session behind the PIN').toBe(401);
});
