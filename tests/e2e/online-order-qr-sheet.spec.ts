// The tables' QR codes of Online orders, end to end in a browser: the owner opens «QR codes», gives the tables without a
// QR their first one at once, opens the sheet in the platform's window of QR cards (the page the server makes, one card
// per table), prints it on A4 and sends it to the run's receipt printer, one card per table, regenerates the QR of one
// table after confirming that the printed one stops working, and opens that table alone with «View QR»: its card alone
// in the middle of the window, printed on A4, sent to the run's receipt printer and downloaded as a PDF; then downloads
// the QR codes as one PDF made by the server, of the run's zone and of one ticked table. The print dialog of the window's page is stood in for by a counter; the run's zone, tables,
// printer and its jobs are deleted after it.
// flow: ONLINE_ORDER-F01
// flow: ONLINE_ORDER-F02
// flow: BASE-F141

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { expectApart } from './gaps';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { qrWindow } from './online-order-helpers';
import { stamp } from './sale-helpers';
import { filterBy, rowAction } from './service-helpers';
import { dismissToasts, toasts } from './toast-helpers';

const RUN = stamp();
const ZONE = `e2e QR ${RUN}`;
const TILL = `e2e QR Till ${RUN}`;
const LIST = 'online-order-qr';
const SIZES = [
  { label: 'desktop', width: 1440, height: 900 },
  { label: 'tablet-landscape', width: 1280, height: 800 },
  { label: 'phone', width: 375, height: 667 },
] as const;

interface CodeRow {
  table_id: string;
  number: string;
  code: string | null;
  url: string | null;
}

let context: BrowserContext;
let page: Page;
const turnedOn: string[] = [];
let zoneId = '';
let tillId = '';
const tables: { id: string; number: string }[] = [];

async function codes(): Promise<CodeRow[]> {
  const answer = await api<{ rows: CodeRow[] }>(context, A, 'GET', '/online_order/qr_codes?limit=100');
  expect(answer.status, JSON.stringify(answer.data)).toBe(200);
  return answer.data.rows.filter((row) => tables.some((table) => table.id === row.table_id));
}

const row = (id: string) => shown(page).locator(`[data-testid=${LIST}-row][data-id="${id}"]`);
/** The PDF of the common QR piece, and the tables a request of it asked for from the tables' cards (none: every one). */
const PDF = '/api/qr_cards/pdf';
function askedTables(url: string): string[] {
  const query = new URL(url).searchParams;
  expect(query.get('source')).toBe('online_order.qr_code.cards');
  return (JSON.parse(query.get('params') ?? '{}') as { table_ids?: string[] }).table_ids ?? [];
}
/** How many papers wait in the queue of the run's receipt printer. */
async function queuedOnTheTill(): Promise<number> {
  const answer = await api<{ rows: unknown[] }>(context, A, 'GET', `/printing/jobs?printer_id=${tillId}&limit=100`);
  expect(answer.status, JSON.stringify(answer.data)).toBe(200);
  return answer.data.rows.length;
}

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({ viewport: SIZES[0] });
  page = await context.newPage();
  await login(page, A, '/');
  await saveSessionForTheSweep(context);
  await turnOnMissing(context, A, ['online_order', 'printing'], turnedOn);
  const till = await api<{ id: string }>(context, A, 'POST', '/printing/printers', {
    name: TILL,
    kind: 'network',
    address: '192.168.1.50',
    usage: 'receipt',
  });
  expect(till.status, JSON.stringify(till.data)).toBe(201);
  tillId = till.data.id;
  const zone = await api<{ id: string }>(context, A, 'POST', '/table/zones', { name: ZONE });
  expect(zone.status, JSON.stringify(zone.data)).toBe(201);
  zoneId = zone.data.id;
  for (const number of ['901', '902']) {
    const made = await api<{ id: string }>(context, A, 'POST', '/table/tables', { zone_id: zoneId, number });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    tables.push({ id: made.data.id, number });
  }
});

test.afterAll(async () => {
  try {
    const ids = tables.map((table) => `'${table.id}'`).join(', ');
    if (ids) psql(`delete from online_order_tablecode where table_id in (${ids})`);
    for (const table of tables) await api(context, A, 'POST', '/table/tables/delete', { id: table.id });
    if (zoneId) await api(context, A, 'POST', '/table/zones/delete', { id: zoneId });
    if (tillId) {
      psql(`delete from printing_printjob where printer_id = '${tillId}'`);
      psql(`update printing_settings set receipt_printer_id = null where receipt_printer_id = '${tillId}'`);
      psql(`delete from printing_printer where id = '${tillId}'`);
    }
  } finally {
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  }
});

test('ONLINE_ORDER-F01, F02: the missing QR codes at once, the sheet printed, one QR regenerated and printed alone', async () => {
  await page.goto(`${A}/online_order/qr-codes`);
  const [first, second] = tables;
  await expect(row(first.id)).toContainText('No QR yet');
  await expect(row(second.id)).toContainText(ZONE);
  await expect(shown(page).locator(`[data-testid=${LIST}-missing]`)).toContainText('no QR yet');
  await expectApart(shown(page).locator(`[data-testid=${LIST}-missing]`), 'the tables with no QR');

  // ONLINE_ORDER-F01: the tables without a code get their first one, without asking.
  await shown(page).locator(`[data-testid=${LIST}-generate-missing]`).click();
  await expect(toasts(page).last()).toContainText('have their QR');
  await expect.poll(async () => (await codes()).every((one) => one.code)).toBe(true);
  const before = await codes();
  await expect(row(first.id)).toContainText(before.find((one) => one.table_id === first.id)!.url!);

  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(row(first.id)).toBeVisible();
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-QR-CODES-${size.label}`);
  }
  await page.setViewportSize(SIZES[0]);

  // ONLINE_ORDER-F02: the sheet in the cards' window, one card per table with its QR, its number and its zone.
  const qr = qrWindow(page);
  await shown(page).locator(`[data-testid=${LIST}-print]`).click();
  await expect(qr.sheet).toBeVisible();
  await expect(qr.modal).toHaveAttribute('aria-label', 'QR codes of the tables');
  const sheet = await qr.cards();
  for (const table of tables) {
    expect(sheet, `table ${table.number} on the sheet`).toContainEqual({ words: `Scan to order Table ${table.number} ${ZONE}`, drawn: true });
  }
  await expect(qr.print).toHaveJSProperty('disabled', false);
  const prints = await qr.countPrints();
  await qr.print.click();
  await expect.poll(prints).toBe(1);
  // The sheet on the receipt printer: one card per table.
  const queuedBefore = await queuedOnTheTill();
  await qr.ticket.click();
  await expect(toasts(page).last()).toContainText(TILL);
  await expect.poll(queuedOnTheTill).toBe(queuedBefore + sheet.length);
  await qr.close.click();
  await expect(qr.modal).toBeHidden();

  // ONLINE_ORDER-F01: regenerating asks first, says the printed QR stops working, and gives a new code.
  await rowAction(page, LIST, first.id, 'regenerate');
  const confirm = page.locator('.ep-confirm-dialog').last();
  await expect(confirm).toContainText(`Regenerate the QR of table ${first.number} (${ZONE})?`);
  await expect(confirm).toContainText('stops working at once');
  await untilStill(page);
  await capture(page, 'ONLINE-ORDER-QR-CODES-regenerate-confirm');
  await confirm.getByRole('button', { name: 'Regenerate QR' }).click();
  await expect(toasts(page).last()).toContainText(`Table ${first.number} (${ZONE}) has a new QR`);
  const old = before.find((one) => one.table_id === first.id)!;
  await expect.poll(async () => (await codes()).find((one) => one.table_id === first.id)!.code).not.toBe(old.code);
  await expect(row(first.id)).not.toContainText(old.url!);
  expect((await codes()).find((one) => one.table_id === second.id)!.code).toBe(before.find((one) => one.table_id === second.id)!.code);

  // ONLINE_ORDER-F02: that table's new QR, alone in the middle of its window, printed on A4, sent to the receipt printer
  // and downloaded as a PDF.
  await dismissToasts(page);
  await rowAction(page, LIST, first.id, 'view');
  await expect(qr.sheet).toBeVisible();
  await expect(qr.modal).toHaveAttribute('aria-label', `QR of table ${first.number}`);
  expect(await qr.cards()).toEqual([{ words: `Scan to order Table ${first.number} ${ZONE}`, drawn: true }]);
  await expect.poll(async () => (await qr.boxes()).frame?.width ?? 0).toBeGreaterThan(0);
  const { frame, paper } = await qr.boxes();
  expect(frame!.width, 'the card alone, not an A4').toBeLessThan(320);
  expect(Math.abs(frame!.x + frame!.width / 2 - (paper!.x + paper!.width / 2)), 'in the middle').toBeLessThan(4);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(qr.sheet).toBeVisible();
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-QR-CODES-window-${size.label}`);
  }
  await page.setViewportSize(SIZES[0]);
  const printsOfOne = await qr.countPrints();
  await qr.print.click();
  await expect.poll(printsOfOne).toBe(1);
  await qr.ticket.click();
  await expect(toasts(page).last()).toContainText(TILL);
  const [request, file] = await Promise.all([
    page.waitForRequest((sent) => sent.url().includes(PDF)),
    page.waitForEvent('download'),
    qr.download.click(),
  ]);
  expect(askedTables(request.url())).toEqual([first.id]);
  expect(file.suggestedFilename()).toBe('Table QR codes.pdf');
  await qr.close.click();
  await expect(qr.modal).toBeHidden();
});

test('ONLINE_ORDER-F02: the QR codes of the tables as one PDF, as the list stands', async () => {
  await page.setViewportSize(SIZES[0]);
  await page.goto(`${A}/online_order/qr-codes`);
  const [first, second] = tables;
  await expect(row(first.id)).toBeVisible();
  const button = shown(page).locator(`[data-testid=${LIST}-pdf]`);
  await expect(button).toHaveAttribute('title', 'Download the QR codes as PDF');
  await expect(shown(page).getByRole('button', { name: 'Download the QR codes as PDF' })).toBeVisible();

  /** Presses the button and returns the tables the PDF asked for and the file the browser saved. */
  async function download(): Promise<{ asked: string[]; name: string; head: string }> {
    const [request, file] = await Promise.all([
      page.waitForRequest((sent) => sent.url().includes(PDF)),
      page.waitForEvent('download'),
      button.click(),
    ]);
    const bytes = await (await file.createReadStream()).toArray();
    return {
      asked: askedTables(request.url()).sort(),
      name: file.suggestedFilename(),
      head: Buffer.concat(bytes).subarray(0, 5).toString('latin1'),
    };
  }

  await filterBy(page, LIST, 'zone_name', ZONE);
  await expect(shown(page).locator(`[data-testid=${LIST}-row]`)).toHaveCount(2);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(row(first.id)).toBeVisible();
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-QR-CODES-zone-${size.label}`);
  }
  await page.setViewportSize(SIZES[0]);
  expect(await download()).toEqual({ asked: [first.id, second.id].sort(), name: 'Table QR codes.pdf', head: '%PDF-' });

  await row(second.id).locator('ion-checkbox').click();
  await expect(row(second.id).locator('ion-checkbox')).toHaveJSProperty('checked', true);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(row(second.id)).toBeVisible();
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-QR-CODES-ticked-${size.label}`);
  }
  await page.setViewportSize(SIZES[0]);
  await afterADoubleTap(page);
  expect((await download()).asked).toEqual([second.id]);
});
