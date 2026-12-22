// flow: BASE-F55 BASE-F60 BASE-F64 BASE-F84
// Whoever signs up on erplora.com is not asked for a name, so the Hub knows them by what goes before the «@» of their
// address. Once the business links their Staff record, the till calls them by its name, the owner like everybody else,
// also after choosing a language: on Access after signing out, on «An approval is needed» and what it says once
// approved, on «Switch user» and on the user card. A business of its own: a PIN in the hubs `a` or `b` would change every
// other spec's way in.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { entersChoosingPin, pressPin, userMenu } from './access-door';
import { turnOn } from './app-commands';
import { approvalDialog } from './approval-helpers';
import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { businessOnSaas, chooseOwnLanguage, joinsAsEmployee, type SaasOwner, signUpOnSaas } from './saas-owner';
import { rowAction } from './service-helpers';
import { STACK } from './stack';
import { cutTexts } from './text-cut';
import { toastSaying } from './toast-helpers';

const OWNER_PIN = '4826';
const EMPLOYEE_PIN = '9071';
const OWNER_NAME = 'Zeta Propietaria';
const EMPLOYEE_NAME = 'Bruno Camarero';
const SKU = 'E2E-FACES';

test.describe.configure({ mode: 'serial' });

let owner: SaasOwner;
let employee: SaasOwner;
let origin: string;
let till: Page;

async function posts<T>(person: SaasOwner, path: string, body: unknown): Promise<T> {
  const answer = await api<T>(person.context, origin, 'POST', path, body);
  expect(answer.status, `${path} ${JSON.stringify(answer.data)}`).toBeLessThan(300);
  return answer.data;
}

/** The owner links `person`'s account to a Staff record called `first` `last`. */
async function linksRecord(person: SaasOwner, first: string, last: string): Promise<void> {
  const known = person.credentials.email.split('@')[0];
  const accounts = await api<{ rows: { user_id: string; name: string }[] }>(owner.context, origin, 'GET', '/staff/accounts');
  const account = accounts.data.rows.find((row) => row.name === known);
  expect(account, `${known} in ${JSON.stringify(accounts.data)}`).toBeDefined();
  await posts(owner, '/staff/members', { first_name: first, last_name: last, user_id: account?.user_id });
}

/** The faces of `door` are those of `names`, each read whole, at every size. */
async function facesAre(door: Locator, names: string[], key: string): Promise<void> {
  for (const { width, height } of FLEET_SIZES) {
    await till.setViewportSize({ width, height });
    await expect(door.getByTestId('pin-face')).toHaveCount(names.length);
    for (const name of names) await expect(door.getByTestId('pin-face').filter({ hasText: name })).toBeVisible();
    expect(await cutTexts(till, '[data-testid="pin-face"]', '.pin-door__faces'), `names cut at ${width}`).toEqual([]);
    await capture(till, `hub-2623-${key}-${width}x${height}`);
  }
}

test.beforeAll(async ({ browser }) => {
  owner = await signUpOnSaas(browser, 'faces-owner');
  employee = await signUpOnSaas(browser, 'faces-employee');
  const business = await businessOnSaas(owner, { name: `Faces ${Date.now().toString(36)}`, country: 'ES' });
  await joinsAsEmployee(owner, employee, business);
  origin = STACK.hub(business.slug);
  // Both enter once, so the business knows their accounts; the owner then takes their own device, the till, back.
  till = owner.page;
  await login(till, origin, '/', owner.credentials);
  await posts(owner, '/me/pin', { pin: OWNER_PIN });
  await entersChoosingPin(employee.page, origin, EMPLOYEE_PIN);
  await till.goto(`${origin}/`);
  await expect(till).toHaveURL(/\/login(\?|$)/);
  await shown(till).getByTestId('pin-face').filter({ hasText: 'e2e-faces-owner' }).click();
  await pressPin(till, OWNER_PIN);
  await till.getByTestId('entry-hold-submit').click();
  await expect(till).toHaveURL(`${origin}/`);
  await chooseOwnLanguage(owner.context, origin, 'es');
  await turnOn(owner.context, origin, 'staff', 'inventory', 'sale');
  await linksRecord(owner, 'Zeta', 'Propietaria');
  await linksRecord(employee, 'Bruno', 'Camarero');
  await posts(owner, '/inventory/products', { name: 'E2E Faces', sku: SKU, price: 450, tax_category_key: 'product.generic' });
});

test.afterAll(async () => {
  // The till's session, for a sweep of its screens.
  if (process.env.E2E_SAVE_STORAGE_STATE) await till?.context().storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  await owner?.context.close();
  await employee?.context.close();
});

test('BASE-F55: after signing out, Access shows everybody by the name of their Staff record', async () => {
  await till.goto(`${origin}/`);
  await userMenu(till, 'logout');
  await expect(till).toHaveURL(/\/login(\?|$)/);
  await facesAre(shown(till), [OWNER_NAME, EMPLOYEE_NAME], 'access');
  await shown(till).getByTestId('pin-face').filter({ hasText: EMPLOYEE_NAME }).click();
  await pressPin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
  await chooseOwnLanguage(till.context(), origin, 'es');
});

test('BASE-F84: whoever approves shows by the name of their Staff record, and the approval says it', async () => {
  // The till is the owner's device, with the employee in: the sale is theirs.
  const sale = await posts<{ id: string }>(owner, '/sale/sales', {
    idempotency_key: `e2e-faces-${Date.now()}`,
    lines: [{ product: SKU }],
    payments: [{ method: 'card' }],
  });
  await till.goto(`${origin}/sale/sales`);
  await rowAction(till, 'sales-table', sale.id, 'void');
  const window = till.locator('ion-modal[data-testid=sale-void]');
  await window.locator('[data-testid=sale-void-reason] textarea').fill('e2e faces');
  await window.locator('[data-testid=sale-void-submit]').click();
  const dialog = approvalDialog(till);
  // One person may approve: their pad is already open, under their name.
  await expect(dialog.getByTestId('pinpad')).toBeVisible();
  for (const { width, height } of FLEET_SIZES) {
    await till.setViewportSize({ width, height });
    await expect(dialog).toContainText(OWNER_NAME);
    await capture(till, `hub-2623-approval-${width}x${height}`);
  }
  for (const digit of OWNER_PIN) await dialog.getByTestId(`pinpad-key-${digit}`).click();
  await expect(toastSaying(till, `Aprobado por ${OWNER_NAME}`)).toBeVisible();
});

test('BASE-F60: on «Switch user» everybody shows by the name of their Staff record, and so does the user card', async () => {
  await userMenu(till, 'switch-user');
  await expect(till).toHaveURL(`${origin}/switch-user`);
  await facesAre(shown(till), [OWNER_NAME, EMPLOYEE_NAME], 'switch-user');
  await shown(till).getByTestId('pin-face').filter({ hasText: OWNER_NAME }).click();
  await pressPin(till, OWNER_PIN);
  await expect(toastSaying(till, `Ahora atiende ${OWNER_NAME}`)).toBeVisible();
  await till.setViewportSize({ width: 1440, height: 900 });
  await expect(till.locator('ion-menu .sidebar-user-name')).toHaveText(OWNER_NAME);
});
