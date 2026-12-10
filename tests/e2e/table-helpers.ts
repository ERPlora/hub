// What the two specs of Tables share (table-flows.spec.ts and table-flows.sessions-reservations.spec.ts): the names of
// the run, the room's screens and the hooks around each file. What a run creates is named «E2E Tbf <stamp>…» and each
// file's `afterAll` deletes it, with its checks, sales, cards and reservations; the room's settings go back as they were.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { cleanSales, stamp } from './sale-helpers';
import { oneHeaderOnScreen } from './screen';
import { ownerPage, post, settled } from './service-helpers';
import { bookingDays } from './table-clock';

export const RUN = stamp();
export const TAG = `E2E Tbf ${RUN}`;
export const ZONE = `${TAG} Patio`;
export const SKU = `E2E-TBF-${RUN}`;
/** The maximum every slot of the run carries: how `cleanUp` knows them (slots have no name). */
const SENTINEL = 79;

/** The three sizes of every flow's screenshots (390×844, 834×1112, 1440×900). */
const SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
];

interface Check {
  id: string;
  order_id: string | null;
  customer_name: string | null;
}
interface TableRow {
  id: string;
  number: string;
  zone_id: string;
  status: string;
  position_y: number;
  checks: Check[];
  hold: { label: string; erased: boolean } | null;
}

let zoneId = '';
/** The run's coffee, made once per spec file by `beforeAll`. */
export let coffee: Product;
const settingsBefore: Record<string, unknown> = {};

/** The run's zone, the one `floor` opens: Zones makes it in table-flows.spec.ts, the API in the other spec. */
export function setZoneId(id: string): void {
  zoneId = id;
}

/** `APP-TABLE-<flow>-<size>` for each of `flows`, in the three sizes, each once `ready` says it painted. */
export async function flowShots(page: Page, flows: string[], ready: () => Promise<void>): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await ready();
    await settled(page);
    await oneHeaderOnScreen(page);
    for (const flow of flows) await capture(page, `APP-TABLE-${flow}-${size.label}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

function cleanUp(): void {
  const zones = "select id from table_zone where name like 'E2E Tbf %'";
  const tables = `select id from table_table where zone_id in (${zones})`;
  const reservations = "select id from reservation_reservation where guest_name like 'E2E Tbf %' or customer_id in (select id from customer_customer where name like 'E2E Tbf %' or (erased_at is not null and id in (select customer_id from reservation_reservation where table_id in (" + tables + "))))";
  const cards = `select id from customer_customer where name like 'E2E Tbf %' or id in (select customer_id from reservation_reservation where table_id in (${tables}))`;
  psql(
    [
      `create temp table e2e_tbf_sessions as select session_id as id from table_sessionmove where table_id in (${tables}) union select id from table_tablesession where table_id in (${tables}) or order_id in (select order_id from sale_orderline where sku like 'E2E-TBF-%')`,
      'create temp table e2e_tbf_orders as select order_id from table_tablesession where id in (select id from e2e_tbf_sessions) and order_id is not null',
      `create temp table e2e_tbf_cards as ${cards}`,
      `create temp table e2e_tbf_reservations as ${reservations} or table_id in (${tables})`,
      'delete from customer_orderlink where order_id in (select order_id from e2e_tbf_orders)',
      'delete from table_sessionmove where session_id in (select id from e2e_tbf_sessions)',
      `delete from table_hold where table_id in (${tables}) or source_ref in (select id::text from e2e_tbf_reservations)`,
      'update table_tablesession set transferred_from_id = null, merged_into_id = null, split_from_id = null where id in (select id from e2e_tbf_sessions)',
      'delete from table_tablesession where id in (select id from e2e_tbf_sessions)',
      'delete from reservation_reservation where id in (select id from e2e_tbf_reservations)',
      "delete from sale_orderline where order_id in (select order_id from e2e_tbf_orders) and sku not like 'E2E-%'",
      'delete from sale_order where id in (select order_id from e2e_tbf_orders) and id not in (select order_id from sale_orderline) and id not in (select order_id from sale_sale where order_id is not null)',
      `delete from table_table where id in (${tables})`,
      `delete from table_zone where id in (${zones})`,
      ...['customer_activity', 'customer_consent', 'customer_customer_groups', 'customer_customer_tags', 'customer_customfieldvalue', 'customer_orderlink', 'customer_purchase'].map(
        (table) => `delete from ${table} where customer_id in (select id from e2e_tbf_cards)`,
      ),
      'delete from customer_customer where id in (select id from e2e_tbf_cards)',
      `delete from reservation_timeslot where max_reservations = ${SENTINEL}`,
      "delete from schedule_overrideinterval where override_id in (select id from schedule_override where reason like 'E2E Tbf %')",
      "delete from schedule_override where reason like 'E2E Tbf %'",
    ].join('; '),
  );
}

export const tile = (page: Page, id: string): Locator => shown(page).locator(`[data-testid=table-floor-tile-${id}]`);
export const sheet = (page: Page): Locator => page.locator('ion-modal[data-testid=table-sheet]');
export const guests = (page: Page): Locator => page.locator('[data-testid=table-guests]');

export async function tableNo(context: BrowserContext, number: string): Promise<TableRow> {
  const res = await api<TableRow>(context, A, 'GET', `/table/tables/detail?table=${number}&zone=${encodeURIComponent(ZONE)}`);
  expect(res.status, `table ${number}`).toBe(200);
  return res.data;
}

/** The plan in Service (or Edit plan), on the run's zone. */
export async function floor(page: Page, mode: 'service' | 'edit' = 'service'): Promise<void> {
  if (!page.url().endsWith('/table/floor-plan')) await page.goto(`${A}/table/floor-plan`);
  await shown(page).locator(`[data-testid=table-floor-mode-${mode}]`).click();
  await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
}

/** Seats `count` at the free table `id` from the plan (Service). */
export async function seat(page: Page, id: string, count: number): Promise<void> {
  await tile(page, id).click();
  await expect(sheet(page)).toBeVisible();
  await page.locator(`[data-testid=table-guests-quick-${count}]`).click();
  await expect(sheet(page)).toBeHidden();
  await expect(tile(page, id)).toContainText('Occupied');
}

/** Once per spec file (Playwright runs these hooks by file): what a previous run left goes, the run's coffee is made,
 *  the room's settings are kept and the book opens; after the file, the settings go back and what it made goes. */
export function tableFlowsAroundTheFile(): void {
  test.beforeAll(async ({ browser }) => {
    cleanUp();
    const { context } = await ownerPage(browser, '/table/floor-plan');
    try {
      coffee = await createProduct(context, { name: `${TAG} coffee`, sku: SKU, price: 150, tax_category_key: 'restaurant.drink' });
      const settings = await api<Record<string, unknown>>(context, A, 'GET', '/table/settings');
      for (const key of ['prompt_guests_on_seat', 'timer_warning_minutes', 'timer_critical_minutes']) settingsBefore[key] = settings.data[key];
      // The book open all day today and tomorrow, where a run that waits for midnight books (a slot each day and a
      // change of Schedules open 24 h).
      const [today, tomorrow] = bookingDays(new Date());
      for (const day of [today, tomorrow]) {
        await post(context, '/reservation/time_slots', { day_of_week: day.weekday, start_time: '00:00', end_time: '23:59', max_reservations: SENTINEL });
      }
      await post(context, '/schedule/overrides', {
        start_date: today.date,
        end_date: tomorrow.date,
        reason: `${TAG} open`,
        is_closed: false,
        intervals: [{ open_time: '00:00', close_time: '00:00' }],
      });
    } finally {
      await context.close();
    }
  });

  test.afterAll(async ({ browser }) => {
    const { context } = await ownerPage(browser, '/table/settings');
    try {
      if (Object.keys(settingsBefore).length) await post(context, '/table/settings', settingsBefore, 200);
    } finally {
      await context.close();
    }
    cleanSales();
    cleanUp();
    cleanInventory();
  });
}
