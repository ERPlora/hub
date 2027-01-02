// What the Online booking specs share: the cast (Appointments' salon, `openForACut`, with the booking page on), the
// clean-up of a spec's rows by the name they carry, and the settings of Appointments and of the page read before a spec
// and put back after it, with the business without the logo a spec uploaded.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { psql } from './psql';
import { A } from './stack';
import { openForACut, salonCleanUp } from './appointment-helpers';
import { hasBusinessLogo, removeBusinessLogo } from './business-logo';
import { cardDeletes } from './customer-helpers';
import { pickDay } from './date-time-fields';
import { shown } from './page-on-view';
import { noHorizontalScroll, ownerPage, post, rowAction } from './service-helpers';

/** Removes every row a spec named `tag…`: its bookings, the salon (`salonCleanUp`) and its customers. */
function cleanUp(tag: string): void {
  const customers = `select id from customer_customer where name like '${tag}%'`;
  psql(
    [
      `delete from online_booking_booking where appointment_id in (select id from appointment_appointment where customer_id in (${customers}))`,
      ...salonCleanUp(tag),
      ...cardDeletes(customers),
    ].join('; '),
  );
}

/** The diary's rules the page's settings also change: put back with Appointments' settings, not the page's. */
const RULES = ['min_booking_notice', 'max_advance_booking', 'slot_interval', 'auto_confirm_online', 'allow_customer_cancellation', 'cancellation_notice_hours'];
/** What the settings say but never take: the zone. */
const READ_ONLY = ['timezone'];

/** What the business had before a spec: the rules of Appointments and the page's own settings. */
interface Settings {
  rules: Record<string, unknown>;
  page: Record<string, unknown>;
  /** The business had a logo of its own before the spec. */
  logo: boolean;
}

async function readSettings(browser: Browser): Promise<Settings> {
  const { context } = await ownerPage(browser, '/online_booking/bookings');
  try {
    const rules = await api<Record<string, unknown>>(context, A, 'GET', '/appointment/settings');
    const page = await api<Record<string, unknown>>(context, A, 'GET', '/online_booking/settings');
    expect([rules.status, page.status]).toEqual([200, 200]);
    return {
      rules: Object.fromEntries(Object.entries(rules.data).filter(([key]) => key !== 'timezone')),
      page: Object.fromEntries(Object.entries(page.data).filter(([key]) => !READ_ONLY.includes(key) && !RULES.includes(key))),
      logo: await hasBusinessLogo(context),
    };
  } finally {
    await context.close();
  }
}

async function putBack(browser: Browser, saved: Settings | null): Promise<void> {
  if (!saved) return;
  const { context } = await ownerPage(browser, '/online_booking/bookings');
  try {
    await post(context, '/appointment/settings', saved.rules, 200);
    await post(context, '/online_booking/settings', saved.page, 200);
    if (!saved.logo) await removeBusinessLogo(context);
  } finally {
    await context.close();
  }
}

/** The spec's hooks: what it named `tag…` removed before and after it, and the business's settings put back after it.
 *  It answers with the mark of this run and how the spec names a row of it. */
export function keepTheBusiness(tag: string): { run: string; named: (label: string) => string } {
  const run = Date.now().toString(36);
  let saved: Settings | null = null;
  test.beforeAll(async ({ browser }) => {
    cleanUp(tag);
    saved = await readSettings(browser);
  });
  test.afterAll(async ({ browser }) => {
    cleanUp(tag);
    await putBack(browser, saved);
  });
  return { run, named: (label) => `${tag} ${label} ${run}` };
}

/** The owner on the agenda and a customer in a browser of her own, both at `viewport`: she has no session, and an
 *  address of her own so the page's limits per visitor do not add up. `leave` closes both. */
export async function ownerAndCustomer(browser: Browser, viewport: { width: number; height: number }) {
  const { context, page } = await ownerPage(browser, '/appointment/agenda', viewport);
  const byte = () => Math.floor(Math.random() * 250);
  const address = `10.${200 + (byte() % 50)}.${byte()}.${byte()}`;
  const hers = await browser.newContext({ viewport, locale: 'en-GB', extraHTTPHeaders: { 'X-Forwarded-For': address } });
  const leave = async () => {
    await hers.close();
    await context.close();
  };
  return { context, page, booking: await hers.newPage(), leave };
}

/** «Charge» on the appointment `number` of `day`, from the agenda: the till opens its check. The price of its line, in cents. */
export async function chargedAtTheTill(page: Page, number: string, day: string): Promise<string> {
  const id = psql(`select id from appointment_appointment where number = '${number}'`);
  await page.goto(`${A}/appointment/agenda`);
  await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), day);
  await rowAction(page, 'appointment-list', id, 'charge');
  await page.waitForURL(/\/sale\/pos\?order=/);
  return psql(`select unit_price from sale_orderline where order_id = '${new URL(page.url()).searchParams.get('order')}'`);
}

export type Cast = Awaited<ReturnType<typeof openForACut>>;

/** The salon (a service a professional performs, `day` open; every row named `tag …`) and the page on: bookings wait
 *  for the business to confirm them, and the customer may cancel up to 24 h before. */
export async function cast(context: BrowserContext, tag: string, day: string): Promise<Cast> {
  const salon = await openForACut(context, tag, day);
  await post(context, '/online_booking/settings', { is_enabled: true, auto_confirm_online: false, allow_customer_cancellation: true, cancellation_notice_hours: 24 }, 200);
  return salon;
}

/** The booking page of `a` opened and filled as a customer fills it: `who`'s cut on `day` at 10:00 with no preference of
 *  professional, her `name` and a mobile of the run. «Reservar» is the spec's. */
export async function fillTheBookingPage(page: Page, who: Cast, day: string, name: string): Promise<void> {
  await page.goto(`${A}/p/a/book`);
  await page.locator(`[data-testid=ob-preview-service-${who.service.id}]`).click();
  await pickDay(page, page.locator('[data-testid=ob-preview-day]'), day);
  await page.locator('[data-testid="ob-preview-time-10:00"]').click();
  await page.locator('[data-testid=ob-preview-name] input').fill(name);
  await page.locator('[data-testid=ob-preview-phone] input').fill(`6${String(Date.now()).slice(-8)}`);
}

/** `page` does not scroll sideways (`label`) with the personal `link` of the booking as wide as its token can make it.
 *  The token is random base64url: where it has a «-» the browser may break the link there, and without one it cannot, so
 *  measured as it comes a box that grows under the link fails one booking in two. The link is measured without its «-»
 *  and then shows its own text again. */
export async function fitsAnyToken(page: Page, link: Locator, label: string): Promise<void> {
  const text = (await link.textContent()) ?? '';
  expect(text.length, 'a personal link to measure').toBeGreaterThan(40);
  await link.evaluate((element, unbroken) => (element.textContent = unbroken), text.replaceAll('-', '0'));
  try {
    await noHorizontalScroll(page, label);
  } finally {
    await link.evaluate((element, own) => (element.textContent = own), text);
  }
}
