// A fresh owner on the stack's SaaS, as a person signs up on erplora.com: an account made on its «Create account» (its
// address proven with the code it mails, read from the run's mail folder) and its business, created through the SaaS's
// API as the panel does, which the SaaS registers in this Hub and the worker makes. Every spec that needs an owner of
// its own takes them from here (saas-owner.test.ts keeps it so); the Hub's API stays `api`'s (hub-api.test.ts).
import { type Browser, type BrowserContext, expect, type Page } from '@playwright/test';

import { APP_SET_UP_MS } from './app-commands';
import { api } from './hub-api';
import { login } from './login';
import { psql } from './psql';
import { type Credentials, MAIL_CLOCK_SLACK, MAIL_DIR } from './saas-sign-in';
import { readMailCode } from './mail';
import { SAAS, STACK } from './stack';

/** The password of every account a spec signs up on the SaaS. */
const SAAS_PASSWORD = 'Masa-madre-y-centeno-26';
/** What each of the SaaS's steps waits: its pushes to this Hub happen after its COMMIT, and the worker makes the
 *  business's database after it. */
const SAAS_STEP = 30_000;

/** An account signed up on the SaaS, with its browser signed in there. */
export interface SaasOwner {
  context: BrowserContext;
  /** Left on the SaaS's `/launch`, which enters the account's new business by itself once it is ready. Log in to
   *  the hub with this page, never with a second one of `context`: the browser keeps one login `state`, so two trips
   *  at once leave one of them refused with a 403 at the hub's `/auth/callback`. */
  page: Page;
  credentials: Credentials;
}

/** A business the SaaS registered in this Hub (`PUT /internal/hubs/{id}`), with the SaaS's id. */
export interface SaasBusiness {
  id: string;
  slug: string;
}

/** A fresh account (`e2e-<prefix>-<time>@example.com`) signed up on the SaaS's «Create account», its address proven
 *  with the mailed code; signed in there. One free business per account (`FREE_HUBS_PER_ACCOUNT`): a spec signs up one
 *  per business it needs. */
export async function signUpOnSaas(browser: Browser, prefix: string): Promise<SaasOwner> {
  const credentials = { email: `e2e-${prefix}-${Date.now()}@example.com`, password: SAAS_PASSWORD };
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${SAAS}/launch?tab=signup`);
  const form = page.getByTestId('login-form');
  await expect(page.getByTestId('login-submit')).toHaveText('Create account');
  await form.getByTestId('login-email').locator('input').fill(credentials.email);
  await form.getByTestId('login-password').locator('input').fill(credentials.password);
  const since = Date.now() - MAIL_CLOCK_SLACK;
  await form.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/\/verify-email$/);
  const code = await readMailCode({ dir: MAIL_DIR, to: credentials.email, since, timeout: SAAS_STEP });
  await page.getByTestId('code').locator('input').fill(code);
  await page.getByTestId('verify-email-submit').click();
  await expect(page).toHaveURL(/\/launch$/);
  return { context, page, credentials };
}

/** A POST to the SaaS's API as `context`'s account, with the SaaS's CSRF token. */
export async function saasPost(context: BrowserContext, path: string, data: unknown) {
  const host = new URL(SAAS).hostname;
  const csrf = (await context.cookies(SAAS)).find((c) => c.name === 'csrftoken' && c.domain === host)?.value;
  if (!csrf) throw new Error(`POST ${path}: no csrftoken of the SaaS (sign in first)`);
  return context.request.post(`${SAAS}/api${path}`, { headers: { 'X-CSRFToken': csrf }, data });
}

/** `owner`'s new business, created on the SaaS as its panel does (`POST /api/hubs/businesses`), once this Hub
 *  registered it and its worker made its database (`ready`). */
export async function businessOnSaas(owner: SaasOwner, business: { name: string; country: string }): Promise<SaasBusiness> {
  const created = await saasPost(owner.context, '/hubs/businesses', business);
  expect(created.status(), await created.text()).toBe(201);
  const made = (await created.json()) as SaasBusiness;
  await expect
    .poll(() => psql(`SELECT status FROM base_hub WHERE id = '${made.id}'`), { timeout: SAAS_STEP, message: 'registered here' })
    .toBe('ready');
  return made;
}

/** The business's language, changed on erplora.com as its panel changes it (HUBS-F15). */
export async function changeBusinessLanguage(owner: SaasOwner, business: SaasBusiness, language: 'en' | 'es'): Promise<void> {
  const changed = await saasPost(owner.context, '/hubs/businesses/update', { id: business.id, language });
  expect(changed.status(), await changed.text()).toBe(200);
}

/** The person signed in on the business at `origin` with `context` chooses `language` as their own, as «My profile»
 *  does: the Hub speaks it from the next page on. With a session it follows that or the business's language, never
 *  the language cookie. */
export async function chooseOwnLanguage(context: BrowserContext, origin: string, language: 'en' | 'es'): Promise<void> {
  const chosen = await api(context, origin, 'POST', '/me/preferences', { language });
  expect(chosen.status, `/me/preferences ${JSON.stringify(chosen.data)}`).toBe(200);
}

/** A restaurant of its own, as a person starts one on erplora.com: a fresh owner signs up, creates the business named
 *  `name` (with the run's time, so each run has its own) and loads the restaurant template, signed in on it in Spanish.
 *  Its `ok` calls the business's API and expects a 2xx; `stateOf` says an app's state as Apps lists it. */
export async function restaurantOnSaas(browser: Browser, prefix: string, name: string) {
  const owner = await signUpOnSaas(browser, prefix);
  const business = await businessOnSaas(owner, { name: `${name} ${Date.now().toString(36)}`, country: 'ES' });
  const origin = STACK.hub(business.slug);
  async function ok<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const answer = await api<T>(owner.context, origin, method, path, body);
    expect(answer.status, `${path} ${JSON.stringify(answer.data)}`).toBeLessThan(300);
    return answer.data;
  }
  async function stateOf(app: string): Promise<string | undefined> {
    return (await ok<{ apps: { id: string; state: string }[] }>('GET', '/apps')).apps.find((row) => row.id === app)?.state;
  }
  await login(owner.page, origin, '/', owner.credentials);
  await chooseOwnLanguage(owner.context, origin, 'es');
  await ok('POST', '/settings/data/blueprints/import', { template: 'restaurant.es' });
  await expect.poll(() => stateOf('table'), { timeout: APP_SET_UP_MS }).toBe('on');
  return { owner, origin, slug: business.slug, ok, stateOf };
}

/** The id of the product of the restaurant's template whose name starts with `name`, through its business's `ok`. */
export async function templateProduct(ok: Awaited<ReturnType<typeof restaurantOnSaas>>['ok'], name: string): Promise<string> {
  const listed = await ok<{ rows: { id: string; name: string }[] }>('GET', '/inventory/products?limit=100&offset=0');
  const id = listed.rows.find((row) => row.name.startsWith(name))?.id ?? '';
  expect(id, listed.rows.map((row) => row.name).join(', ')).not.toBe('');
  return id;
}

/** The owner invites `person` to `business` as an employee, through the SaaS's API. Gives the invitation's id. */
export async function invitesAsEmployee(owner: SaasOwner, person: SaasOwner, business: SaasBusiness): Promise<string> {
  const invited = await saasPost(owner.context, '/hubs/members/invite', {
    hub_id: business.id,
    email: person.credentials.email,
    role: 'hub_employee',
    message: '',
  });
  expect(invited.status(), await invited.text()).toBe(200);
  return ((await invited.json()) as { id: string }).id;
}

/** `person` joins `business` as an employee: the owner invites them and they accept, through the SaaS's API. Gives the
 *  invitation's id. */
export async function joinsAsEmployee(owner: SaasOwner, person: SaasOwner, business: SaasBusiness): Promise<string> {
  const id = await invitesAsEmployee(owner, person, business);
  const accepted = await saasPost(person.context, '/hubs/invitations/accept', { id });
  expect(accepted.status(), await accepted.text()).toBe(200);
  return id;
}

/** A fresh owner (`<prefix>-owner`) signs up, creates a business, enters it and chooses `ownerPin`. */
export async function ownerByPin(browser: Browser, prefix: string, ownerPin: string) {
  const owner = await signUpOnSaas(browser, `${prefix}-owner`);
  const business = await businessOnSaas(owner, { name: `${prefix} ${Date.now().toString(36)}`, country: 'ES' });
  const origin = STACK.hub(business.slug);
  await login(owner.page, origin, '/', owner.credentials);
  const pin = await api(owner.context, origin, 'POST', '/me/pin', { pin: ownerPin });
  expect(pin.status, JSON.stringify(pin.data)).toBe(200);
  return { owner, business, origin };
}

/** A business that enters its shared devices by PIN (`ownerByPin`), and a person who will work for its owner signed
 *  up (`<prefix>-employee`). */
export async function businessByPin(browser: Browser, prefix: string, ownerPin: string) {
  const { owner, business, origin } = await ownerByPin(browser, prefix, ownerPin);
  const employee = await signUpOnSaas(browser, `${prefix}-employee`);
  return { owner, employee, business, origin };
}

/** The browsers of the accounts a spec signed up, closed; one it never got to sign up is skipped. */
export async function closeAccounts(...accounts: (SaasOwner | undefined)[]): Promise<void> {
  for (const account of accounts) await account?.context.close();
}

/** A business on the Free plan, which covers one device at a time: a fresh owner and a person who works for them sign
 *  up (`<prefix>-owner`, `<prefix>-employee`), the owner creates it and the person joins it as an employee. With the
 *  person's place in it on erplora.com (the invitation's id). */
export async function freeBusinessWithEmployee(browser: Browser, prefix: string) {
  const owner = await signUpOnSaas(browser, `${prefix}-owner`);
  const employee = await signUpOnSaas(browser, `${prefix}-employee`);
  const business = await businessOnSaas(owner, { name: `${prefix} ${Date.now().toString(36)}`, country: 'ES' });
  await expect
    .poll(() => psql(`SELECT state->'plan'->>'max_devices' FROM base_hub WHERE id = '${business.id}'`), { timeout: 2 * SAAS_STEP })
    .toBe('1');
  const place = await joinsAsEmployee(owner, employee, business);
  return { owner, employee, business, place };
}
