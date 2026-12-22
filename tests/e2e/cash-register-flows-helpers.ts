// What cash-register-flows.spec.ts sets up around its tests: the run's product and payment methods, the shifts it
// opens and closes through Cash register's own API, the Sales charges it makes, the screens it waits for, and the
// cleanup after the file of everything it made and the settings it changed.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { hostPage } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { forgetSessions } from './cash-session-helpers';
import { createProduct, type Product } from './inventory-helpers';
import { cleanDocumentsOf, stamp } from './sale-helpers';

const RUN = stamp();
const SKU = `E2E-CRF-${RUN}`;
export const LABEL = `e2e crf ${RUN}`;
export let shirt: Product;
export let methods: Record<string, string>;
/** The sessions this file opened: the only ones its cleanup deletes. */
export const mine = new Set<string>();
/** The printers this file made. */
export const printers = new Set<string>();

interface Current {
  required: boolean;
  session: { id: string; number: string; expected_balance: number | null } | null;
  unassigned_count: number;
}
interface Detail {
  id: string;
  number: string;
  status: string;
  auto_closed: boolean;
  expected_balance: number | null;
  summary: { expected_cash: number | null };
}

const settingsBefore: Record<string, unknown> = {};

/** Once per spec file and worker: the run's product and payment methods, and a shift left open closed; after the file,
 *  the settings back as they were and what it made deleted. */
export function cashRegisterAroundTheFile(): void {
  test.beforeAll(async ({ browser }) => {
    const { context } = await hostPage(browser, A, { next: '/cash_register/sessions' });
    shirt = await createProduct(context, { name: `E2E Shirt ${RUN}`, sku: SKU, price: 1210, tax_category_key: 'product.generic' });
    const list = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
    methods = Object.fromEntries(list.data.rows.map((row) => [row.type, row.id]));
    const settings = await api<Record<string, unknown>>(context, A, 'GET', '/cash_register/settings');
    for (const key of ['enable_cash_register', 'require_blind_count', 'auto_close_enabled', 'auto_close_time']) settingsBefore[key] = settings.data[key];
    await closeLeftOpen(context);
    await context.close();
  });

  test.afterAll(async ({ browser }) => {
    const { context } = await hostPage(browser, A, { next: '/cash_register/sessions' });
    await api(context, A, 'POST', '/cash_register/settings', settingsBefore);
    await context.close();
    const ids = [...mine].map((id) => `'${id}'`).join(',');
    if (ids) psql(`delete from printing_printjob where source_app = 'cash_register' and reference in (select number from cash_register_session where id in (${ids}))`);
    forgetSessions(mine);
    psql(`delete from printing_printjob where reference like '${LABEL}%'`);
    const made = [...printers].map((id) => `'${id}'`).join(',');
    if (made) {
      psql(`update printing_settings set receipt_printer_id = null where receipt_printer_id in (${made})`);
      psql(`delete from printing_printjob where printer_id in (${made})`);
      psql(`delete from printing_printer where id in (${made})`);
    }
    // Its sales first: they find the kitchen's sheets of its checks through the tickets, which go after.
    cleanSalesAndProduct();
    psql(`delete from kitchen_logentry where ticket_id in (select id from kitchen_ticket where label like '${LABEL}%')`);
    psql(`delete from kitchen_ticketitem where ticket_id in (select id from kitchen_ticket where label like '${LABEL}%')`);
    psql(`delete from kitchen_ticket where label like '${LABEL}%'`);
  });
}

/** Deletes this run's sales (they sold its SKU), its checks (by their title) and its product. The fiscal
 *  documents Invoicing issued for those sales go first, with Invoicing's own cleanup. */
function cleanSalesAndProduct(): void {
  // Every column named `id`: a bare `id` in a subquery would bind to the outer table's own (and match all).
  const orders = `select distinct order_id as id from sale_orderline where sku = '${SKU}' union select id from sale_order where label like '${LABEL}%'`;
  cleanDocumentsOf(orders);
  psql(
    [
      `create temp table crf_sales as select distinct sale_id as id from sale_saleline where sku = '${SKU}'`,
      `create temp table crf_orders as ${orders}`,
      // The kitchen's sheets of its checks (job key `kitchen-<ticket>-…`, the ticket found by its lines or its
      // title): one left waiting without a printer is the next one a device takes in another spec.
      `delete from printing_printjob where job_key like any (array(
        select 'kitchen-' || ticket_id || '-%' from kitchen_ticketitem
          where sale_line_id in (select id from sale_orderline where order_id in (select id from crf_orders))
        union all select 'kitchen-' || id || '-%' from kitchen_ticket where label like '${LABEL}%'))`,
      'delete from sale_refundline where refund_id in (select id from sale_refund where sale_id in (select id from crf_sales))',
      'delete from sale_refundpayment where refund_id in (select id from sale_refund where sale_id in (select id from crf_sales))',
      'delete from sale_refund where sale_id in (select id from crf_sales)',
      'delete from sale_orderline where order_id in (select id from crf_orders) or sale_id in (select id from crf_sales)',
      'delete from sale_salepayment where sale_id in (select id from crf_sales)',
      'delete from sale_saleline where sale_id in (select id from crf_sales)',
      'delete from sale_sale where id in (select id from crf_sales)',
      'delete from sale_order where id in (select id from crf_orders)',
      `delete from inventory_stockmovement where product_id in (select id from inventory_product where sku = '${SKU}')`,
      `delete from inventory_productcategory where product_id in (select id from inventory_product where sku = '${SKU}')`,
      `delete from inventory_product where sku = '${SKU}'`,
    ].join('; '),
  );
}

// ── Setup through the apps' APIs ─────────────────────────────────────────────────────────────────

export async function current(context: BrowserContext): Promise<Current> {
  return (await api<Current>(context, A, 'GET', '/cash_register/sessions/current')).data;
}

export async function detailOf(context: BrowserContext, id: string): Promise<Detail> {
  return (await api<Detail>(context, A, 'GET', `/cash_register/sessions/detail?session_id=${id}`)).data;
}

/** One drawer open per business: a shift an earlier run left open is closed, at its expected. */
export async function closeLeftOpen(context: BrowserContext): Promise<void> {
  const left = (await current(context)).session;
  if (left) await closeByApi(context, left.id, Math.max(left.expected_balance ?? 0, 0));
}

export async function openByApi(context: BrowserContext, float: number): Promise<string> {
  const opened = await api<{ id: string }>(context, A, 'POST', '/cash_register/sessions/open', { opening_balance: float });
  expect(opened.status, JSON.stringify(opened.data)).toBe(201);
  mine.add(opened.data.id);
  return opened.data.id;
}

export async function closeByApi(context: BrowserContext, id: string, counted: number): Promise<void> {
  const closed = await api(context, A, 'POST', '/cash_register/sessions/close', { session_id: id, closing_balance: counted, closing_notes: 'e2e' });
  expect(closed.status, JSON.stringify(closed.data)).toBe(200);
}

/** A shirt charged through Sales, in `method` (cash by default). */
export async function charge(context: BrowserContext, method = 'cash'): Promise<{ id: string; number: string; invoice_number: string; payments: { id: string }[] }> {
  const res = await api<{ id: string; number: string; invoice_number: string; payments: { id: string }[] }>(context, A, 'POST', '/sale/sales', {
    idempotency_key: `e2e-crf-${stamp()}`,
    lines: [{ product: shirt.sku, quantity: '1' }],
    payments: [{ method }],
  });
  expect(res.status, JSON.stringify(res.data)).toBe(201);
  return res.data;
}

// ── The screen ───────────────────────────────────────────────────────────────────────────────────

export async function sessionsReady(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=cash-register-sessions-row], [data-testid=cash-register-sessions-empty]').first().waitFor({ state: 'visible' });
}

export const rowOf = (page: Page, id: string): Locator => shown(page).locator(`[data-testid=cash-register-sessions-row][data-id="${id}"]`);

export async function detailReady(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=cash-register-summary]').waitFor({ state: 'visible' });
}
