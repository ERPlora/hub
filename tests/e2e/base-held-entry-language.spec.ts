// flow: BASE-F57 BASE-F51
// The question of an entry held back on the Free plan (one device at a time) speaks the language the person works in
// on the business, as the entry that does not ask: the one chosen in «My profile», else the business's, never the
// language of their erplora.com account. Two fresh accounts in English, signed up on the SaaS's screens, and their
// business: with its language changed to Spanish on erplora.com, the employee (no language of their own) is asked in
// Spanish while the owner's device is in; with Spanish chosen in the owner's «My profile» and the business back in
// English, the owner is asked in Spanish while the employee's device is in. Captures of both questions at the fleet's
// three sizes.
import { expect, type Page, test } from '@playwright/test';

import { login } from './login';
import { shown } from './page-on-view';
import { fleetShots } from './printing-helpers';
import { psql } from './psql';
import {
  businessOnSaas,
  changeBusinessLanguage,
  chooseOwnLanguage,
  joinsAsEmployee,
  type SaasBusiness,
  type SaasOwner,
  signUpOnSaas,
} from './saas-owner';
import { STACK } from './stack';

test.describe.configure({ mode: 'serial' });

const KEY = 'BASE-HELD-ENTRY-LANGUAGE';
/** A trip through erplora.com and back, or a change the SaaS pushes here, on a loaded machine. */
const TRIP = { timeout: 60_000 };

let owner: SaasOwner;
let employee: SaasOwner;
let business: SaasBusiness;
let origin: string;

/** The business's language changed on erplora.com, once this Hub has it. */
async function businessSpeaks(language: 'en' | 'es'): Promise<void> {
  await changeBusinessLanguage(owner, business, language);
  await expect.poll(() => psql(`SELECT language FROM base_hub WHERE id = '${business.id}'`), TRIP).toBe(language);
}

/** The question of the entry held on `page`, in Spanish, captured at the fleet's three sizes. */
async function askedInSpanish(page: Page, key: string): Promise<void> {
  const question = page.getByTestId('entry-hold');
  await expect(question).toContainText('Se cerrará la sesión de otro dispositivo', TRIP);
  await expect(question).toContainText('Tu plan cubre un dispositivo a la vez.');
  await expect(page.getByTestId('entry-hold-submit')).toHaveText('Entrar aquí');
  await expect(page.getByTestId('entry-hold-cancel')).toHaveText('Cancelar');
  await fleetShots(page, `${KEY}-${key}`, async (p) => {
    await expect(p.getByTestId('entry-hold-submit')).toBeVisible();
  });
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  owner = await signUpOnSaas(browser, 'held-language-owner');
  employee = await signUpOnSaas(browser, 'held-language-employee');
  business = await businessOnSaas(owner, { name: `Held language ${Date.now().toString(36)}`, country: 'ES' });
  await expect
    .poll(() => psql(`SELECT state->'plan'->>'max_devices' FROM base_hub WHERE id = '${business.id}'`), TRIP)
    .toBe('1');
  await joinsAsEmployee(owner, employee, business);
  origin = STACK.hub(business.slug);
});

test.afterAll(async () => {
  await owner?.context.close();
  await employee?.context.close();
});

test('BASE-F57: the employee, with no language of their own, is asked in the business’s', async () => {
  test.setTimeout(300_000);
  await login(owner.page, origin, '/', owner.credentials);
  await chooseOwnLanguage(owner.context, origin, 'es');
  await businessSpeaks('es');
  const page = await employee.context.newPage();
  await page.goto(`${origin}/`);
  await askedInSpanish(page, 'employee');
  await page.getByTestId('entry-hold-submit').click();
  await expect(page).toHaveURL(`${origin}/`, TRIP);
});

test('BASE-F57: the owner, with Spanish in «My profile», is asked in it while the business speaks English', async () => {
  test.setTimeout(300_000);
  await businessSpeaks('en');
  await owner.page.goto(`${origin}/`);
  await shown(owner.page).getByTestId('access-account').click(TRIP);
  await askedInSpanish(owner.page, 'owner');
  await owner.page.getByTestId('entry-hold-cancel').click();
  await expect(owner.page.getByTestId('entry-hold')).toBeHidden();
});
