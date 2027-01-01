// Shared steps of the Invoicing browser specs (apps/invoice/WORKBOOK.md): the issuer set up through the
// app's API (setup, never the check itself), the delivery of a Sales event to Invoicing as the outbox relay
// does it (the event's real payload, read from the outbox, posted to the operation the reaction runs), and the cleanup
// every invoice spec runs in its `afterAll` BEFORE Sales' (a document keeps its sale). What a run creates is found by
// its sales (`E2E-INV-…` products), its names (`e2e …`), its series (`E2E…` codes) or the ids it recorded.
import { readFileSync } from 'node:fs';

import { type Browser, type BrowserContext, type Download, expect, type Locator, type Page } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

/** The three sizes of a flow's evidence (the migration's: 390×844, 834×1112, 1440×900). */
export const FLOW_VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
] as const;

/** The page in the three sizes, as `APP-INVOICE-<flow>-<size>` in `.artifacts`, each once `ready` says it painted;
 *  the size the spec had comes back after. */
export async function flowShots(page: Page, flow: string, ready: (page: Page) => Promise<void>): Promise<void> {
  const restore = page.viewportSize() ?? { width: 1280, height: 860 };
  for (const viewport of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(page);
    await capture(page, `APP-INVOICE-${flow}-${viewport.label}`);
  }
  await page.setViewportSize(restore);
}

/** The dialog `testid` that is open now: Ionic keeps each page of the stack mounted, with its own (hidden)
 *  copy of the same dialog. */
export const openDialog = (page: Page, testid: string): Locator => page.locator(`ion-modal[data-testid=${testid}]:not(.overlay-hidden)`);

/** Picks `option` in the menu `menu` of the sheet that `opener` opens: a popover, or a sheet from the bottom on a phone. */
export async function pickInMenu(page: Page, opener: Locator, menu: string, option: string): Promise<void> {
  await opener.click();
  const item = page.locator(`[data-testid=${menu}-${option}]`).last();
  await expect(item).toBeVisible();
  await item.click();
  await expect(item).toBeHidden();
}

/** «Convert into invoice» on the open quote's sheet: the sheet of its invoice opens with the card's tax ID, `fill` does
 *  what the test needs on it, and once issued the invoice's page opens; its id, recorded for the cleanup, comes back. */
export async function convertQuote(page: Page, taxId: string, fill: (sheet: Locator) => Promise<void> = async () => {}): Promise<string> {
  await shown(page).locator('[data-testid=quote-sheet-convert]').click();
  await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}\/invoice$/);
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=invoice-recipient-tax-id] input')).toHaveValue(taxId);
  await fill(sheet);
  return issueSheet(page);
}

/** The sheet of a new manual invoice, opened from the «+» of Invoices on a desktop-sized window (INVOICE-F03, F38). */
export async function openManualInvoice(page: Page): Promise<Locator> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/invoices');
  await shown(page).locator('[data-testid=invoice-list-add]').click();
  await page.waitForURL(/\/invoice\/invoices\/new$/);
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=invoice-sheet-paper]')).toBeVisible();
  return sheet;
}

/** Deletes the quotes `made` selects (`select id from invoice_quote where …`) with what points at them: their emails, their
 *  links with their invoices, what each invoice took of their rows and their rows. Before `cleanInvoices()`, which deletes
 *  the invoices. */
export function deleteQuotes(made: string): void {
  psql(
    [
      `delete from invoice_invoiceemail where quote_id in (${made})`,
      `delete from invoice_quote_invoices where quote_id in (${made})`,
      `delete from invoice_quotelineinvoicing where line_id in (select id from invoice_quoteline where quote_id in (${made}))`,
      `delete from invoice_quoteline where quote_id in (${made})`,
      `delete from invoice_quote where id in (${made})`,
    ].join('; '),
  );
}

/** Ids of the documents a spec issued (to clean up whatever their names say). */
export const issuedIds = new Set<string>();

/** On the sheet of a manual invoice, a company as the customer and one item of 100 at 21 %. */
export async function fillCompanyInvoice(sheet: Locator, customer: string, concept: string): Promise<void> {
  await sheet.locator('[data-testid=invoice-recipient-name] input').fill(customer);
  await sheet.locator('[data-testid=invoice-recipient-tax-id] input').fill('B12345674');
  await sheet.locator('[data-testid=invoice-recipient-address] input').fill('Calle Luna 3');
  await sheet.locator('[data-testid=sheet-row-1-description]').fill(concept);
  await sheet.locator('[data-testid=sheet-row-1-price]').fill('100');
  await sheet.locator('[data-testid=sheet-row-1-rate]').fill('21');
}

/** «Issue invoice» on the open sheet: the issued invoice's page opens, and its id comes back, kept for the cleanup. */
export async function issueSheet(page: Page): Promise<string> {
  await shown(page).locator('[data-testid=invoice-sheet-issue]').click();
  await page.waitForURL(/\/invoice\/invoices\/[0-9a-f-]{36}$/);
  const id = page.url().split('/').at(-1) ?? '';
  issuedIds.add(id);
  return id;
}

/** The issuer this run had to set up (it is removed after); `false` while it found one. */
let setUpIssuer = false;
/** Each series' counter before the spec (`id:current_number`), to give back the numbers it used. */
let seriesBefore: string[] | null = null;
/** Whether VeriFactu's configuration row existed before the spec (issuing seals a record, which makes it). */
let hadVerifactuConfig = true;

/** Notes every series' counter, so `cleanInvoices()` gives the numbering back as it found it. Call it in
 *  `beforeAll`, before anything is issued. */
export function snapshotSeries(): void {
  hadVerifactuConfig = psql('select count(*) from verifactu_config') !== '0';
  seriesBefore = psql(`select string_agg(id::text || ':' || current_number::text, ',') from invoice_invoiceseries`)
    .split(',')
    .filter(Boolean);
}

/** The sheet of a new quote at `size`, the page on view, with the session kept for the sweep. */
export async function newQuoteSheet(page: Page, size: { width: number; height: number }): Promise<Locator> {
  await page.setViewportSize({ width: size.width, height: size.height });
  await login(page, A, '/invoice/quotes/new');
  await saveSessionForTheSweep(page.context());
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=sheet-heading]')).toHaveText('Quote');
  return sheet;
}

/** A context signed in at Invoicing, with the numbering noted for `cleanInvoices()` and an issuer set up: what a spec
 *  that issues invoices does first, in `beforeAll`. */
export async function readyToInvoice(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/invoice/invoices');
  snapshotSeries();
  await ensureIssuer(context);
  return context;
}

export interface IssuerOut {
  configured: boolean;
  legal_name: string;
  tax_id: string;
  address: string;
  postal_code: string;
  city: string;
  province: string;
  country: string;
  source: string;
  intra_eu_operator: boolean;
  vat_number: string;
}

/** The hub's issuer now (server-side evidence, and what a spec that edits it gives back after). */
export async function issuerNow(context: BrowserContext): Promise<IssuerOut> {
  const res = await api<IssuerOut>(context, A, 'GET', '/invoice/issuer');
  expect(res.status).toBe(200);
  return res.data;
}

/** After a spec saved the issuer through its page: the hub's own goes back as it was, or, when the hub
 *  had none, `cleanInvoices()` removes the one the run saved. */
export async function restoreIssuer(context: BrowserContext, original: IssuerOut): Promise<void> {
  if (!original.configured) {
    setUpIssuer = true;
    return;
  }
  const { legal_name, tax_id, address, postal_code, city, province, country, intra_eu_operator } = original;
  const res = await api(context, A, 'POST', '/invoice/issuer', { legal_name, tax_id, address, postal_code, city, province, country, intra_eu_operator });
  expect(res.status, 'the issuer back as it was').toBe(200);
}

/** Hub `a`'s issuer moved to the table `parked`, for a run that needs a business that cannot issue invoices yet.
 *  `unparkIssuer` puts it back. */
export function parkIssuer(parked: string): void {
  psql([`drop table if exists ${parked}`, `create table ${parked} as select * from invoice_issuer`, 'delete from invoice_issuer'].join('; '));
}

/** The issuer `parkIssuer` moved to the table `parked`, back in its place as it was. */
export function unparkIssuer(parked: string): void {
  psql(['delete from invoice_issuer', `insert into invoice_issuer select * from ${parked}`, `drop table ${parked}`].join('; '));
}

/** The issuer, set up as the owner would when the hub has none (Invoicing → Issuer). */
export async function ensureIssuer(context: BrowserContext): Promise<IssuerOut> {
  const current = await issuerNow(context);
  if (current.configured) return current;
  const saved = await api<IssuerOut>(context, A, 'POST', '/invoice/issuer', {
    legal_name: 'e2e Peluquería Ana SL',
    tax_id: 'B12345674',
    address: 'Calle Mayor 1',
    postal_code: '28001',
    city: 'Madrid',
    province: 'Madrid',
    country: 'ES',
  });
  expect(saved.status).toBe(200);
  setUpIssuer = true;
  return saved.data;
}

export interface InvoiceLink {
  id: string;
  number: string;
  status: string;
}

export interface InvoiceOut extends InvoiceLink {
  invoice_type: string;
  total_amount: number;
  customer_name: string;
  customer_tax_id: string;
  rectifies: InvoiceLink | null;
  substitutes: InvoiceLink | null;
  substituted_by: InvoiceLink | null;
  rectifications: InvoiceLink[];
}

/** An invoice issued by hand through the app's API, as the window would, and noted for `cleanInvoices()`. */
export async function issueByHand(context: BrowserContext, data: Record<string, unknown>): Promise<{ id: string; number: string }> {
  const issued = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/invoices', data);
  expect(issued.status, JSON.stringify(issued.data)).toBe(201);
  issuedIds.add(issued.data.id);
  return issued.data;
}

/** A plain picture of `size`, a PNG. */
export async function testImage(page: Page, size: { width: number; height: number }): Promise<Buffer> {
  const data = await page.evaluate(({ width, height }) => {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const paint = canvas.getContext('2d')!;
    paint.fillStyle = '#aa3300';
    paint.fillRect(0, 0, width, height);
    paint.fillStyle = '#ffffff';
    paint.fillRect(width * 0.1, height * 0.1, width * 0.8, height * 0.8);
    return canvas.toDataURL('image/png').split(',')[1];
  }, size);
  return Buffer.from(data, 'base64');
}

/** A plain picture of `size` as the logo of the template `id` (INVOICE-F39), as its window uploads it. */
export async function uploadTemplateLogo(page: Page, id: string, size: { width: number; height: number }): Promise<void> {
  const saved = await api(page.context(), A, 'POST', '/invoice/templates/logo', {
    template_id: id, filename: 'logo.png', content_type: 'image/png', data_base64: (await testImage(page, size)).toString('base64'),
  });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

/** The A4 of the issued invoice on screen (or of the quote, `quote-sheet-document`), the page the server sent into its
 *  frame: what its PDF prints. */
export function a4(page: Page, frame = 'invoice-document'): Locator {
  return shown(page).frameLocator(`[data-testid=${frame}-frame]`).locator('.sheet');
}

/** From now on, counts the device's prints of the open invoice's A4 (`a4`) and of the screen around it (`screen`)
 *  instead of opening a dialog; call it once the A4 is in (its frame is framed again when its VeriFactu record
 *  arrives). */
export async function countPrints(page: Page): Promise<() => Promise<{ a4: number; screen: number }>> {
  await shown(page)
    .locator('[data-testid=invoice-document-frame]')
    .evaluate((frame: HTMLIFrameElement) => {
      const counts = { a4: 0, screen: 0 };
      (window as unknown as { prints: typeof counts }).prints = counts;
      if (frame.contentWindow) frame.contentWindow.print = () => (counts.a4 += 1);
      window.print = () => (counts.screen += 1);
    });
  return () => page.evaluate(() => ({ ...(window as unknown as { prints: { a4: number; screen: number } }).prints }));
}

/** The margin of the sheet the device prints the open invoice's A4 on: the A4's own `@page` rule. */
export async function a4PageMargin(page: Page): Promise<string | null> {
  return shown(page)
    .locator('[data-testid=invoice-document-frame]')
    .evaluate((frame: HTMLIFrameElement) => {
      const rules = [...(frame.contentDocument?.styleSheets ?? [])].flatMap((sheet) => [...sheet.cssRules]);
      // A rule of the frame's own window: `instanceof` this window's `CSSPageRule` would never hold.
      const pages = rules.filter((rule): rule is CSSPageRule => rule.constructor.name === 'CSSPageRule' && (rule as CSSPageRule).selectorText === '');
      return pages.at(-1)?.style.margin ?? null;
    });
}

export interface ReadPdf {
  name: string;
  /** The words of every page, one space between them. */
  words: string;
  title: string;
  language: string;
  pages: number;
}

/** A downloaded PDF as a reader of its own opens it: the name it was saved under, its words, its title and language. */
export async function readPdf(download: Promise<Download>): Promise<ReadPdf> {
  const file = await download;
  const document = await getDocument({ data: new Uint8Array(readFileSync((await file.path()) as string)) }).promise;
  const texts: string[] = [];
  for (let n = 1; n <= document.numPages; n += 1) {
    const { items } = await (await document.getPage(n)).getTextContent();
    texts.push(...items.map((item) => ('str' in item ? item.str : '')));
  }
  const info = (await document.getMetadata()).info as { Title?: string; Language?: string };
  return {
    name: file.suggestedFilename(),
    words: texts.join(' ').replace(/\s+/g, ' '),
    title: info.Title ?? '',
    language: info.Language ?? '',
    pages: document.numPages,
  };
}

/** Opens the page of an issued invoice and waits until its A4 shows it. */
export async function openInvoice(page: Page, invoice: { id: string; number: string }): Promise<void> {
  await page.goto(`${A}/invoice/invoices/${invoice.id}`);
  await expect(a4(page)).toContainText(invoice.number);
}

interface IssueOut {
  issued: boolean;
  already: boolean;
  invoice: InvoiceOut | null;
}

/** The operation each Sales event is delivered to (apps/invoice/events.py `REACTIONS`), by its route. */
const REACTION_ROUTES: Record<string, string> = {
  'sale.sale.completed': '/invoice/invoices/from_sale',
  'sale.sale.refunded': '/invoice/invoices/rectify_from_refund',
  'sale.sale.voided': '/invoice/invoices/rectify_from_void',
};

/** Hands the newest `name` event of `saleId` to Invoicing, as the relay does: its real payload, read from
 *  the outbox, to the operation that reacts to it. Returns the document it issued. */
export async function deliver(context: BrowserContext, name: keyof typeof REACTION_ROUTES & string, saleId: string): Promise<InvoiceOut> {
  const payload = psql(
    `select payload from live_outboxevent where name = '${name}' and payload->>'sale_id' = '${saleId}' order by created_at desc, id desc limit 1`,
  );
  expect(payload, `${name} of ${saleId} in the outbox`).not.toBe('');
  const res = await api<IssueOut>(context, A, 'POST', REACTION_ROUTES[name], JSON.parse(payload));
  expect(res.status, `${name} → ${REACTION_ROUTES[name]}`).toBe(200);
  expect(res.data.invoice, `${name} issued a document`).not.toBeNull();
  issuedIds.add(res.data.invoice!.id);
  return res.data.invoice!;
}

/** A manual invoice issued through the API (INVOICE-F03), dated today unless `issueDate` says an earlier day, recorded for `cleanInvoices()`. */
export async function issueManualInvoice(context: BrowserContext, customerName = 'e2e Talleres Pérez SL', issueDate?: string): Promise<InvoiceOut> {
  const created = await api<InvoiceOut>(context, A, 'POST', '/invoice/invoices', {
    customer_name: customerName,
    customer_tax_id: '12345678Z',
    customer_address: 'Calle Sol 5, Madrid',
    lines: [{ description: 'e2e Course', quantity: '1', unit_price: 1000, tax_rate: '21' }],
    ...(issueDate ? { issue_date: issueDate } : {}),
  });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  issuedIds.add(created.data.id);
  return created.data;
}

/** A document read back (server-side evidence). */
export async function invoiceOf(context: BrowserContext, id: string): Promise<InvoiceOut> {
  const res = await api<InvoiceOut>(context, A, 'GET', `/invoice/invoices/detail?invoice_id=${id}`);
  expect(res.status).toBe(200);
  return res.data;
}

const LINKED_TO_THEM =
  'insert into e2e_inv select id from invoice_invoice where rectifies_id in (select id from e2e_inv) or substitutes_id in (select id from e2e_inv) on conflict do nothing';
const UNREFERENCED =
  'delete from invoice_invoice where id in (select id from e2e_inv) and id not in (select rectifies_id from invoice_invoice where rectifies_id is not null) and id not in (select substitutes_id from invoice_invoice where substitutes_id is not null)';

/** The code of a series of the run's own: `cleanInvoices()` deletes it with what it numbered. */
export const runSeriesCode = (run: string): string => `E2E-${run}`.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);

/** Deletes the documents a run issued (and every document that rectifies or replaces one of them), the
 *  run's series and the issuer the run set up, and gives each series' counter back where the snapshot
 *  found it when nothing newer was numbered in it meanwhile (a factory series the run opened goes too).
 *  Run it BEFORE `cleanSales()`. */
export function cleanInvoices(): void {
  const recorded = [...issuedIds].map((id) => `'${id}'`).join(',') || `'00000000-0000-0000-0000-000000000000'`;
  const before = (seriesBefore ?? []).map((entry) => {
    const [id, number] = entry.split(':');
    return `('${id}'::uuid, ${Number(number)})`;
  });
  psql(
    [
      'create temp table e2e_inv (id uuid primary key)',
      'create temp table e2e_before (id uuid primary key, n integer)',
      ...(before.length ? [`insert into e2e_before values ${before.join(',')}`] : []),
      `insert into e2e_inv select id from invoice_invoice where id in (${recorded}) or customer_name like 'e2e%' or notes like 'e2e %' or series_code like 'E2E%' or source_sale_id in (select sale_id from sale_saleline where sku like 'E2E-INV-%') on conflict do nothing`,
      // What rectifies or replaces them (a rectifying invoice of the F3 of a ticket is two steps away).
      ...Array.from({ length: 3 }, () => LINKED_TO_THEM),
      // VeriFactu's records of those documents go first (a record keeps its invoice: PROTECT); its chain heads
      // then point back at what is left, as VeriFactu's own spec leaves them.
      'create temp table e2e_vf as select id from verifactu_record where invoice_id in (select id from e2e_inv)',
      'update verifactu_chain set last_record_id = null where last_record_id in (select id from e2e_vf)',
      'update verifactu_record set previous_record_id = null where previous_record_id in (select id from e2e_vf)',
      'delete from verifactu_event where record_id in (select id from e2e_vf)',
      'delete from verifactu_record where id in (select id from e2e_vf) and (cancels_id is not null or corrects_id is not null)',
      'delete from verifactu_record where id in (select id from e2e_vf)',
      'delete from verifactu_chain c where not exists (select 1 from verifactu_record r where r.issuer_nif = c.issuer_nif and r.environment = c.environment)',
      'delete from verifactu_sendcontrol s where not exists (select 1 from verifactu_record r where r.issuer_nif = s.issuer_nif and r.environment = s.environment)',
      `update verifactu_chain c set last_record_id = r.id, sequence = r.sequence, last_number = r.invoice_number, last_issue_date = r.issue_date, last_fingerprint = r.fingerprint, last_issuer_nif = r.issuer_nif
        from (select distinct on (issuer_nif, environment) * from verifactu_record order by issuer_nif, environment, sequence desc) r
        where r.issuer_nif = c.issuer_nif and r.environment = c.environment and c.last_record_id is null`,
      ...(hadVerifactuConfig ? [] : ['delete from verifactu_config where not exists (select 1 from verifactu_record)']),
      'delete from invoice_invoiceline where invoice_id in (select id from e2e_inv)',
      'delete from invoice_invoiceemail where invoice_id in (select id from e2e_inv)',
      // A document goes once nothing points at it (a rectifying one is always linked): from the last link back.
      ...Array.from({ length: 4 }, () => UNREFERENCED),
      `delete from invoice_invoiceseries where code like 'E2E%'`,
      'update invoice_invoiceseries s set current_number = b.n from e2e_before b where s.id = b.id and s.current_number > b.n and not exists (select 1 from invoice_invoice i where i.series_id = s.id and i.sequence > b.n)',
      ...(seriesBefore !== null
        ? [`delete from invoice_invoiceseries s where s.id not in (select id from e2e_before) and s.code in ('FACT', 'TICKET', 'RECT') and not exists (select 1 from invoice_invoice i where i.series_id = s.id)`]
        : []),
      ...(setUpIssuer ? [`delete from invoice_issuer where legal_name like 'e2e %'`] : []),
    ].join('; '),
  );
  issuedIds.clear();
  setUpIssuer = false;
  seriesBefore = null;
  hadVerifactuConfig = true;
}

/** After a spec: the issuer it found (if it read one) put back as the owner, and the invoices of the run taken away. */
export async function issuerBackAndInvoicesGone(browser: Browser, issuer: IssuerOut | undefined): Promise<void> {
  if (issuer) {
    const context = await browser.newContext({ baseURL: A });
    await login(await context.newPage(), A, '/invoice/invoices');
    await restoreIssuer(context, issuer);
    await context.close();
  }
  cleanInvoices();
}
