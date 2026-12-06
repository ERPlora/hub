// What verifactu-records.spec.ts sets up around its tests: the run's product and tickets, their records as VeriFactu
// answers them, where a row of Records places its status and «Corrected», and the cleanup after the file of everything
// it made (VeriFactu's rows first: a record keeps its invoice).
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { A, api, login, psql, shown } from './helpers';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { cleanInvoices, ensureIssuer, issuedIds, snapshotSeries } from './invoice-helpers';
import { cleanSales, stamp } from './sale-helpers';

const RUN = stamp();
const STARTED = new Date().toISOString();
/** Whether the hub had VeriFactu's configuration row before the run (a run that made it removes it). */
let hadConfig = true;
export let product: Product;

export interface RecordOut {
  id: string;
  invoice_number: string;
  record_type: string;
  invoice_type: string;
  status: string;
  qr_url: string;
}

/** Once per spec file: the run's product and Invoicing's issuer before the tests; after them, what the run made. */
export function verifactuRecordsAroundTheFile(): void {
  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({ baseURL: A });
    const page = await context.newPage();
    await login(page, A, '/verifactu/records');
    snapshotSeries();
    await ensureIssuer(context);
    hadConfig = psql('select count(*) from verifactu_config') !== '0';
    product = await createProduct(context, { name: `E2E VeriFactu ${RUN}`, sku: `E2E-VF-${RUN}`, price: 1210, tax_category_key: 'product.generic' });
    await context.close();
  });

  test.afterAll(() => {
    try {
      cleanVerifactu();
    } finally {
      try {
        cleanInvoices();
      } finally {
        cleanSales();
        cleanInventory();
      }
    }
  });
}

/** VeriFactu's rows of the run's invoices go first (a record keeps its invoice), then the chain heads point back
 *  at what is left, and the audit events and the configuration the run made go too. */
function cleanVerifactu(): void {
  const invoices = `select id from invoice_invoice where id in (${[...issuedIds].map((id) => `'${id}'`).join(',') || `'00000000-0000-0000-0000-000000000000'`}) or source_sale_id in (select sale_id from sale_saleline where sku like 'E2E-VF-%')`;
  psql(
    [
      `create temp table e2e_vf as select id from verifactu_record where invoice_id in (${invoices})`,
      'update verifactu_chain set last_record_id = null where last_record_id in (select id from e2e_vf)',
      'update verifactu_record set previous_record_id = null where previous_record_id in (select id from e2e_vf)',
      `delete from verifactu_event where record_id in (select id from e2e_vf) or created_at >= '${STARTED}'`,
      'delete from verifactu_record where id in (select id from e2e_vf) and (cancels_id is not null or corrects_id is not null)',
      'delete from verifactu_record where id in (select id from e2e_vf)',
      'delete from verifactu_chain c where not exists (select 1 from verifactu_record r where r.issuer_nif = c.issuer_nif and r.environment = c.environment)',
      'delete from verifactu_sendcontrol s where not exists (select 1 from verifactu_record r where r.issuer_nif = s.issuer_nif and r.environment = s.environment)',
      `update verifactu_chain c set last_record_id = r.id, sequence = r.sequence, last_number = r.invoice_number, last_issue_date = r.issue_date, last_fingerprint = r.fingerprint, last_issuer_nif = r.issuer_nif
        from (select distinct on (issuer_nif, environment) * from verifactu_record order by issuer_nif, environment, sequence desc) r
        where r.issuer_nif = c.issuer_nif and r.environment = c.environment and c.last_record_id is null`,
      ...(hadConfig ? [] : ['delete from verifactu_config']),
    ].join('; '),
  );
}

/** A ticket issued by hand through Invoicing's API (setup; the check is VeriFactu's). */
export async function ticket(context: BrowserContext): Promise<{ id: string; number: string }> {
  const res = await api<{ id: string; number: string; verifactu_status: string | null }>(context, A, 'POST', '/invoice/invoices', {
    series_code: 'TICKET',
    lines: [{ description: `e2e VeriFactu ${RUN}`, quantity: '1', unit_price: 1000, tax_rate: '21' }],
  });
  expect(res.status, 'Invoicing issues the ticket').toBe(201);
  expect(res.data.verifactu_status, 'its record is sealed in the same commit').toBe('sealed');
  issuedIds.add(res.data.id);
  return res.data;
}

/** The record Invoicing's emission sealed: its real notice (read from the outbox), handed to VeriFactu as the relay
 * will, answers that same record and adds nothing. */
export async function recordOf(context: BrowserContext, invoiceId: string): Promise<RecordOut> {
  const payload = psql(
    `select payload from live_outboxevent where name = 'invoice.invoice.issued' and payload->>'invoice_id' = '${invoiceId}' order by created_at desc, id desc limit 1`,
  );
  expect(payload, `invoice.invoice.issued of ${invoiceId} in the outbox`).not.toBe('');
  const res = await api<{ record: RecordOut; already: boolean }>(context, A, 'POST', '/verifactu/records', JSON.parse(payload));
  expect(res.status, 'VeriFactu answers its record').toBe(201);
  expect(res.data.already, 'the emission already sealed it').toBe(true);
  return res.data.record;
}

/** The fleet's three widths (`ui-clip-sweep.sh`): a desk, a tablet and a low phone; and a wide desk, where the table's
 *  Status column has room for the status and «Corrected» side by side. */
export const CELL_VIEWPORTS = [
  { label: '1440', width: 1440, height: 900 },
  { label: '820', width: 820, height: 1180 },
  { label: '375', width: 375, height: 667 },
  { label: '1920', width: 1920, height: 1080 },
];

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where a row's (or card's) status pill and its «Corrected» sit: the pill inside the link and the link's own box. */
export async function correctionCell(row: Locator): Promise<{ status: Box; pill: Box; link: Box; underline: boolean; card: boolean }> {
  return row.evaluate((element) => {
    const box = (found: Element | null | undefined) => {
      if (!found) throw new Error('the status and «Corrected» are painted');
      const { x, y, width, height } = found.getBoundingClientRect();
      return { x, y, width, height };
    };
    const link = element.querySelector('[data-testid=verifactu-records-correction-corrected]');
    return {
      status: box(element.querySelector('[data-testid=verifactu-records-status]')),
      pill: box(link?.querySelector('.status-pill')),
      link: box(link),
      underline: link ? getComputedStyle(link).textDecorationLine !== 'none' : false,
      card: !!element.querySelector('.data-table__card-status [data-testid=verifactu-records-status]'),
    };
  });
}

/** The first box between `element` and its row that hides what overflows it (a focus ring past its edge would be cut),
 *  as `tag.class`; `null` when none does. */
export function clippingAncestor(element: Element): string | null {
  for (let box = element.parentElement; box && !box.matches('[data-testid=verifactu-records-row]'); box = box.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(box);
    if ([overflowX, overflowY].some((overflow) => overflow !== 'visible')) return `${box.tagName.toLowerCase()}.${box.className}`;
  }
  return null;
}

/** hub#865 - The status and «Corrected» as far apart as their box spaces its things (a table cell 4px, a card's statuses
 *  6px), side by side and centred on one line (a card, a wide cell) or one under the other from the same left edge (a
 *  narrow cell); the link as tall as its pill, never a line of text around it that drops the pill below the status. */
export function expectCorrectionBeside(
  { status, pill, link, underline, card }: { status: Box; pill: Box; link: Box; underline: boolean; card: boolean },
  at: string,
): 'side by side' | 'stacked' {
  const boxes = `${at}: ${JSON.stringify({ status, pill, link, card })}`;
  expect(underline, `«Corrected» is a pill, not underlined text (${at})`).toBe(false);
  const sideBySide = status.y < pill.y + pill.height && pill.y < status.y + status.height;
  if (sideBySide) {
    const gap = pill.x - (status.x + status.width);
    const apart = card ? 6 : 4;
    expect(Math.abs(gap - apart), `side by side, ${apart}px apart (${boxes})`).toBeLessThanOrEqual(1);
    expect(Math.abs(status.y + status.height / 2 - (pill.y + pill.height / 2)), `centred on one line (${boxes})`).toBeLessThanOrEqual(1);
  } else {
    const gap = pill.y - (status.y + status.height);
    expect(Math.abs(gap - 4), `one under the other, 4px apart (${boxes})`).toBeLessThanOrEqual(1);
    expect(Math.abs(pill.x - status.x), `from the same left edge (${boxes})`).toBeLessThanOrEqual(0.5);
  }
  expect(Math.abs(link.height - pill.height), `the link is as tall as its pill (${boxes})`).toBeLessThanOrEqual(0.5);
  expect(Math.abs(link.y - pill.y), `the link is as tall as its pill (${boxes})`).toBeLessThanOrEqual(0.5);
  return sideBySide ? 'side by side' : 'stacked';
}

export async function openRecord(page: Page, record: RecordOut): Promise<void> {
  await page.goto(`${A}/verifactu/records/${record.id}`);
  await expect(shown(page).locator('[data-testid=verifactu-record-title]')).toHaveText(`Record ${record.invoice_number}`);
}
