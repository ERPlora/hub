// flow: BASE-F57 BASE-F13
// On the Free plan (one device at a time), the employee of a fresh business is asked «Se cerrará la sesión de otro
// dispositivo» while the owner's browser is in, and the question waits. What erplora.com says of them meanwhile is
// what «Entrar aquí» enters with: given another role, they enter with that one; taken out of the business, they read
// «Esta cuenta ya no puede entrar en este negocio.» and stay out, and the owner's browser keeps its session. Two fresh
// accounts and their business, signed up on the SaaS's screens; the owner changes the role and takes the employee out
// through erplora.com's API, which sends the business's photo to this Hub. Captures of the refusal at the fleet's three
// sizes.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { login } from './login';
import { shown } from './page-on-view';
import { fleetShots } from './printing-helpers';
import { psql } from './psql';
import {
  businessOnSaas,
  changeBusinessLanguage,
  joinsAsEmployee,
  type SaasBusiness,
  type SaasOwner,
  saasPost,
  signUpOnSaas,
} from './saas-owner';
import { STACK } from './stack';
import { MY_APPS_DOOR } from './topbar';

test.describe.configure({ mode: 'serial' });

const KEY = 'BASE-HELD-ENTRY-CURRENT-MEMBER';
/** A trip through erplora.com and back, or a change the SaaS pushes here, on a loaded machine. */
const TRIP = { timeout: 60_000 };

let owner: SaasOwner;
let employee: SaasOwner;
let business: SaasBusiness;
/** The employee's place in the business on erplora.com. */
let place: string;
let origin: string;

async function signedIn(context: BrowserContext): Promise<boolean> {
  const me = await context.request.get(`${origin}/api/me`, { headers: { Accept: 'application/json' } });
  return ((await me.json()) as { user: unknown }).user !== null;
}

/** The employee's role in this Hub's copy of the business; '' without one. */
function employeeRoleHere(): string {
  return psql(
    'SELECT coalesce((SELECT m.role FROM base_membership m JOIN auth_user u ON u.id = m.user_id ' +
      `WHERE m.host = '${business.slug}' AND u.email = '${employee.credentials.email}'), '')`,
  );
}

/** The role the last photo of the business this Hub has gives the employee; '' once it no longer lists them. */
function employeeInThePhoto(): string {
  return psql(
    `SELECT coalesce((SELECT m->>'role' FROM base_hub h, jsonb_array_elements(h.state->'members') m ` +
      `WHERE h.id = '${business.id}' AND m->>'email' = '${employee.credentials.email}'), '')`,
  );
}

/** The employee's browser on the question, in Spanish: the owner's browser is the one device the plan covers. A
 *  browser that lost its session to another stays on Access, from where it enters with the account again. */
async function employeeAsked(): Promise<Page> {
  const page = await employee.context.newPage();
  await page.goto(`${origin}/`);
  const again = shown(page).getByTestId('access-account');
  const enterHere = page.getByTestId('entry-hold-submit');
  await expect(again.or(enterHere).first()).toBeVisible(TRIP);
  if (!(await enterHere.isVisible())) await again.click();
  await expect(page.getByTestId('entry-hold')).toContainText('Se cerrará la sesión de otro dispositivo', TRIP);
  return page;
}

/** The owner's browser in the business. One whose session the employee's browser took enters again from Access, taking
 *  the one device of the plan back with «Entrar aquí». */
async function ownerIn(): Promise<void> {
  const page = owner.page;
  await page.goto(`${origin}/`);
  const again = shown(page).getByTestId('access-account');
  const inside = page.locator(MY_APPS_DOOR).first();
  await expect(again.or(inside).first()).toBeVisible(TRIP);
  if (await inside.isVisible()) return;
  await again.click();
  await page.getByTestId('entry-hold-submit').click(TRIP);
  await expect(inside).toBeVisible(TRIP);
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  owner = await signUpOnSaas(browser, 'held-member-owner');
  employee = await signUpOnSaas(browser, 'held-member-employee');
  business = await businessOnSaas(owner, { name: `Held member ${Date.now().toString(36)}`, country: 'ES' });
  await expect
    .poll(() => psql(`SELECT state->'plan'->>'max_devices' FROM base_hub WHERE id = '${business.id}'`), TRIP)
    .toBe('1');
  await changeBusinessLanguage(owner, business, 'es');
  await expect.poll(() => psql(`SELECT language FROM base_hub WHERE id = '${business.id}'`), TRIP).toBe('es');
  place = await joinsAsEmployee(owner, employee, business);
  await expect.poll(employeeInThePhoto, TRIP).toBe('hub_employee');
  origin = STACK.hub(business.slug);
});

test.afterAll(async () => {
  await owner?.context.close();
  await employee?.context.close();
});

test('BASE-F57: given another role while the question waits, «Entrar aquí» enters with that one', async () => {
  test.setTimeout(300_000);
  await login(owner.page, origin, '/', owner.credentials);
  const page = await employeeAsked();
  const changed = await saasPost(owner.context, '/hubs/members/change_role', { id: place, role: 'hub_admin' });
  expect(changed.status(), await changed.text()).toBe(200);
  await expect.poll(employeeInThePhoto, TRIP).toBe('hub_admin');
  await page.getByTestId('entry-hold-submit').click();
  await expect(page).toHaveURL(`${origin}/`, TRIP);
  expect(await signedIn(employee.context)).toBe(true);
  expect(employeeRoleHere()).toBe('hub_admin');
  await page.close();
});

test('BASE-F57: taken out of the business while the question waits, «Entrar aquí» does not let them in', async () => {
  test.setTimeout(300_000);
  await ownerIn();
  const page = await employeeAsked();
  const removed = await saasPost(owner.context, '/hubs/members/remove', { id: place });
  expect(removed.status(), await removed.text()).toBe(200);
  await expect.poll(employeeInThePhoto, TRIP).toBe('');
  await page.getByTestId('entry-hold-submit').click();
  const refused = 'Esta cuenta ya no puede entrar en este negocio.';
  await expect(page.getByTestId('entry-hold')).toContainText(refused, TRIP);
  await fleetShots(page, `${KEY}-refused`, async (p) => {
    await expect(p.getByTestId('entry-hold')).toContainText(refused);
  });
  expect(await signedIn(employee.context), 'the employee stays out').toBe(false);
  expect(employeeRoleHere()).toBe('');
  expect(await signedIn(owner.context), 'the owner keeps their session').toBe(true);
});
