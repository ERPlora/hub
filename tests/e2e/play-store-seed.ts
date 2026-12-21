// Fills a business of the stack with the restaurant of play-store-business.ts, through each app's own API as its people
// would: its name, the owner's profile and a waiter who signs in (its team), the restaurant template, its issuer, the
// kitchen's stations, its drawer and its week, a cash session, customers, paid checks, tables still eating with their
// round in the kitchen and invoices to companies. A business that already has the first customer is left as it is, so
// the screenshots can be taken again on the same stack.
import { type Browser, type BrowserContext, expect } from '@playwright/test';

import { api } from './hub-api';
import { internalPut } from './internal-door';
import { login } from './login';
import { relayPass } from './outbox-relay';
import { type Line, type Showcase } from './play-store-business';
import { registrationOf } from './business';
import { EMPLOYEE } from './saas-sign-in';

type Ids = Map<string, string>;

async function call<T>(context: BrowserContext, origin: string, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const answer = await api<T>(context, origin, method, path, body);
  expect(answer.status, `${method} ${path}: ${JSON.stringify(answer.data)}`).toBeLessThan(300);
  return answer.data;
}

/** erplora.com registers the business under the showcase's name, as a restaurant that speaks its language. */
export async function registerShowcase(showcase: Showcase): Promise<void> {
  const registration = registrationOf(showcase.slug);
  const body = { ...registration, name: showcase.name, country: 'ES', timezone: 'Europe/Madrid', language: showcase.lang, vertical: 'restaurant' };
  const response = await internalPut(`/internal/hubs/${registration.id}`, JSON.stringify(body));
  expect(response.status, await response.text()).toBe(200);
}

/** The person of `context` names themself and speaks the showcase's language, as «My profile» saves them. */
async function ownProfile(context: BrowserContext, origin: string, person: Showcase['person'], lang: string): Promise<void> {
  await call(context, origin, 'POST', '/me/profile/update', person);
  await call(context, origin, 'POST', '/me/preferences', { language: lang });
}

/** The owner's profile, and the waiter's once they have signed in: the business has a team of two. */
export async function ownTeam(browser: Browser, owner: BrowserContext, origin: string, showcase: Showcase): Promise<void> {
  await ownProfile(owner, origin, showcase.person, showcase.lang);
  const context = await browser.newContext({ baseURL: origin });
  try {
    await login(await context.newPage(), origin, '/', EMPLOYEE);
    await ownProfile(context, origin, showcase.employee, showcase.lang);
  } finally {
    await context.close();
  }
}

async function alreadySeeded(context: BrowserContext, origin: string, showcase: Showcase): Promise<boolean> {
  const first = showcase.customers[0];
  const found = await call<{ rows: { name: string }[] }>(context, origin, 'GET', `/customer/customers?search=${encodeURIComponent(first)}`);
  return found.rows.some((row) => row.name === first);
}

async function productIds(context: BrowserContext, origin: string): Promise<Ids> {
  const listed = await call<{ rows: { id: string; sku: string }[] }>(context, origin, 'GET', '/inventory/products?limit=100');
  return new Map(listed.rows.map((row) => [row.sku, row.id]));
}

const linesOf = (ids: Ids, lines: readonly Line[]) =>
  lines.map(([sku, quantity]) => {
    const id = ids.get(sku);
    if (!id) throw new Error(`The template has no product ${sku}`);
    return { product_id: id, quantity: String(quantity) };
  });

/** The kitchen's stations, each with the categories it prepares, on the screen alone (the business has no printer),
 *  and a ticket turning amber after 20 minutes, red after 30, the time a main course takes. */
async function kitchenStations(context: BrowserContext, origin: string, showcase: Showcase): Promise<void> {
  await call(context, origin, 'POST', '/kitchen/settings', { warning_minutes: 20, critical_minutes: 30 });
  for (const [order, station] of showcase.stations.entries()) {
    await call(context, origin, 'POST', '/kitchen/stations', { name: station.name, color: station.color, destination: 'display', sort_order: order });
    for (const category of station.categories) {
      await call(context, origin, 'POST', '/kitchen/routing', { station: station.name, category });
    }
  }
}

/** The steps the Home asks of a new business: its drawer's settings saved and its usual week confirmed. */
async function businessSetUp(context: BrowserContext, origin: string): Promise<void> {
  await call(context, origin, 'POST', '/cash_register/settings', { enable_cash_register: true });
  await call(context, origin, 'POST', '/schedule/week/confirm', {});
  const current = await call<{ session: unknown }>(context, origin, 'GET', '/cash_register/sessions/current');
  if (!current.session) await call(context, origin, 'POST', '/cash_register/sessions/open', { opening_balance: 15_000 });
}

async function customers(context: BrowserContext, origin: string, showcase: Showcase): Promise<string[]> {
  const ids: string[] = [];
  for (const [index, name] of showcase.customers.entries()) {
    const stage = index < 2 ? 'vip' : 'active';
    const card = await call<{ id: string }>(context, origin, 'POST', '/customer/customers', { name, lifecycle_stage: stage });
    ids.push(card.id);
  }
  return ids;
}

async function paidChecks(context: BrowserContext, origin: string, showcase: Showcase, ids: Ids, cards: string[]): Promise<void> {
  for (const [index, check] of showcase.paid.entries()) {
    await call(context, origin, 'POST', '/sale/sales', {
      idempotency_key: `play-${showcase.slug}-${index}`,
      lines: linesOf(ids, check.lines),
      payments: [{ method: check.method }],
      ...(check.customer === undefined ? {} : { customer_id: cards[check.customer] }),
    });
  }
}

async function eatingTables(context: BrowserContext, origin: string, showcase: Showcase, ids: Ids): Promise<void> {
  for (const eating of showcase.eating) {
    const session = await call<{ order_id: string; label: string }>(context, origin, 'POST', '/table/sessions/open', {
      table: eating.table,
      guests_count: eating.guests,
    });
    for (const line of linesOf(ids, eating.lines)) {
      await call(context, origin, 'POST', '/sale/orders/add_line', { order_id: session.order_id, ...line });
    }
    await call(context, origin, 'POST', '/sale/orders/fire', { order_id: session.order_id, label: session.label });
  }
  relayPass(showcase.slug);
}

async function companyInvoices(context: BrowserContext, origin: string, showcase: Showcase): Promise<void> {
  for (const company of showcase.companies) {
    await call(context, origin, 'POST', '/invoice/invoices', {
      customer_name: company.name,
      customer_tax_id: company.tax_id,
      customer_address: company.address,
      lines: [{ description: company.concept, quantity: '1', unit_price: company.amount, tax_rate: '10' }],
    });
  }
}

/** The showcase's restaurant in the business at `origin`, unless it is already there. */
export async function seedShowcase(context: BrowserContext, origin: string, showcase: Showcase): Promise<void> {
  if (await alreadySeeded(context, origin, showcase)) return;
  const loaded = await call<{ status: string; report: unknown }>(context, origin, 'POST', '/settings/data/blueprints/import', {
    template: showcase.template,
  });
  expect(loaded.status, JSON.stringify(loaded.report)).toBe('complete');
  await call(context, origin, 'POST', '/invoice/issuer', { ...showcase.issuer, country: 'ES' });
  await kitchenStations(context, origin, showcase);
  await businessSetUp(context, origin);
  const ids = await productIds(context, origin);
  const cards = await customers(context, origin, showcase);
  await paidChecks(context, origin, showcase, ids, cards);
  await eatingTables(context, origin, showcase, ids);
  await companyInvoices(context, origin, showcase);
}
