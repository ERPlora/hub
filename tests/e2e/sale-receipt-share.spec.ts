// flow: SALE-F44 — with Sales' «Share the receipt» on, a sale's document window shares the receipt as a PDF. In a browser
// that shares files, the device's share menu gets the PDF named by the receipt's number (Playwright cannot drive the
// system's menu: a stand-in in its place takes what the page hands it); in one that does not, the PDF downloads. The
// button is its icon alone, named «Share», beside the printer, at the three sizes; on a device that leaves the receipt
// to the main till (Printing's PRINTING-F26), it is still there, above the note that says so. Inside the installed app
// the PDF goes to the app's own share menu (`share_file`, played here by a stand-in bridge), and an app from before
// that menu saves it in Downloads.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanInventory, createProduct } from './inventory-helpers';
import { cleanInvoices, deliver, ensureIssuer, snapshotSeries } from './invoice-helpers';
import { login, saveSessionForTheSweep } from './login';
import { FLEET_SIZES, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { chargeByApi, cleanSales, drawerOff, restoreDrawer, type SaleOut } from './sale-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const stamp = (): string => Date.now().toString(36).toUpperCase();
/** The business's receipt printer, at the main till, while the last test runs. */
const TILL = `e2e Share till ${stamp()}`;
/** Printing's «Devices without their own printer can print the bill and the receipt» before the run. */
let receiptsAnywhere: boolean | undefined;

/** What the stand-in share menu took: each file's name, type and first bytes. */
type Shared = { name: string; type: string; head: string };

/** The device's share menu, played by the page itself: it takes any file and keeps what it got in `window.__shared`. */
async function standInForTheShareMenu(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const shared: { name: string; type: string; head: string }[] = [];
    Object.assign(window, { __shared: shared });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (data: { files?: File[] }) => Array.isArray(data?.files) });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: { files: File[] }) => {
        for (const file of data.files) shared.push({ name: file.name, type: file.type, head: await file.slice(0, 5).text() });
      },
    });
  });
}

/** What the installed app was handed: the command, the file's name and its first bytes. */
type AskedTheApp = { command: string; name: string; head: string };

/** Every page of `context` inside the installed app, whose bridge answers `share_file` with `answer` (a refusal when it
 *  is a string) and `save_download` with where it saved the file, and keeps in `window.__askedTheApp` what each got. */
async function insideTheApp(context: BrowserContext, answer: { outcome: string } | string): Promise<void> {
  await context.addInitScript((answered) => {
    const asked: { command: string; name: string; head: string }[] = [];
    const invoke = async (command: string, args?: { name?: string; dataBase64?: string }) => {
      if (command !== 'share_file' && command !== 'save_download') return null;
      asked.push({ command, name: args?.name ?? '', head: atob(args?.dataBase64 ?? '').slice(0, 5) });
      if (command === 'save_download') return { path: `Download/${args?.name}` };
      if (typeof answered === 'string') throw answered;
      return answered;
    };
    Object.assign(window, { __askedTheApp: asked, __TAURI__: { core: { invoke } } });
  }, answer);
}

const askedTheApp = (page: Page): Promise<AskedTheApp[]> =>
  page.evaluate(() => (window as unknown as { __askedTheApp: AskedTheApp[] }).__askedTheApp);

/** A browser with no share menu (Chrome on a computer without one). */
async function noShareMenu(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    delete (Navigator.prototype as { share?: unknown }).share;
    delete (Navigator.prototype as { canShare?: unknown }).canShare;
  });
}

/** A sale charged in cash on the run's own product, with «Share the receipt» on, and its ticket issued by Invoicing:
 *  the sale and the ticket's number, the name of its PDF. */
async function aChargedSale(context: BrowserContext): Promise<{ sale: SaleOut; ticket: string }> {
  await drawerOff(context);
  await ensureIssuer(context);
  const sku = `E2E-SHARE-${stamp()}`;
  await createProduct(context, { name: `E2E Share Shirt ${sku}`, sku, price: 1210, tax_category_key: 'product.generic' });
  const settings = await api(context, A, 'POST', '/sale/settings', { enable_receipt_share: true });
  expect(settings.status).toBe(200);
  const sale = await chargeByApi(context, { lines: [{ product: sku }], payments: [{ method: 'cash', tendered: 2000 }] });
  const ticket = (await deliver(context, 'sale.sale.completed', sale.id)).number;
  return { sale, ticket };
}

/** Sales with `sale`'s document window open at its own address; the receipt painted in it. */
async function itsWindow(page: Page, sale: SaleOut) {
  await page.goto(`${A}/sale/sales?search=${encodeURIComponent(sale.number)}&open=${sale.id}&modal=record`);
  const window = page.locator('[data-testid=sale-document-modal]');
  await expect(window.locator('[data-testid=sale-receipt]')).toBeVisible();
  return window;
}

test.beforeAll(() => {
  // The tickets take numbers of Invoicing's: the cleanup gives them back.
  snapshotSeries();
});

test.afterAll(() => {
  try {
    cleanInvoices();
  } finally {
    cleanSales();
    cleanInventory();
    restoreDrawer();
      psql('update sale_settings set enable_receipt_share = false');
    psql(`update printing_settings set any_device_prints_receipts = ${receiptsAnywhere ?? true}`);
    psql(`delete from printing_printer where name = '${TILL}'`);
  }
});

test('SALE-F44: the share menu gets the receipt as a PDF named by its number, from its icon beside the printer', async ({ page, context }) => {
  await standInForTheShareMenu(context);
  await login(page, A, '/sale/sales');
  await saveSessionForTheSweep(context);
  const { sale, ticket } = await aChargedSale(context);
  const window = await itsWindow(page, sale);
  const share = window.locator('[data-testid=sale-document-share]');

  await expect(share).toHaveAccessibleName('Share');
  await expect(share).toHaveAttribute('title', 'Share');
  await expect(share).toHaveText('');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(share).toBeInViewport();
    await expect(window.locator('[data-testid=sale-document-print]')).toBeInViewport();
    await capture(page, `SALE-SHARE-${size.label}`);
  }

  await share.click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: Shared[] }).__shared)).toEqual([
    { name: `${ticket}.pdf`, type: 'application/pdf', head: '%PDF-' },
  ]);
  await expect(share).toBeEnabled();
});

test('SALE-F44: where the browser has no share menu, the receipt downloads as its PDF', async ({ page, context }) => {
  await noShareMenu(context);
  await login(page, A, '/sale/sales');
  const { sale, ticket } = await aChargedSale(context);
  const window = await itsWindow(page, sale);

  const download = page.waitForEvent('download');
  await window.locator('[data-testid=sale-document-share]').click();

  expect((await download).suggestedFilename()).toBe(`${ticket}.pdf`);
});

test('SALE-F44: on a device that leaves the receipt to the main till, Share is still there, above the note', async ({ page, context }) => {
  await login(page, A, '/sale/sales');
  const printer = await api(context, A, 'POST', '/printing/printers', { name: TILL, kind: 'network', address: '10.0.0.93', usage: 'receipt' });
  expect(printer.status, JSON.stringify(printer.data)).toBe(201);
  receiptsAnywhere = (await api<{ any_device_prints_receipts: boolean }>(context, A, 'GET', '/printing/settings')).data.any_device_prints_receipts;
  expect((await api(context, A, 'POST', '/printing/settings', { any_device_prints_receipts: false })).status).toBe(200);
  const { sale } = await aChargedSale(context);
  const window = await itsWindow(page, sale);
  const share = window.locator('[data-testid=sale-document-share]');
  const note = window.locator('[data-testid=sale-document-print-elsewhere]');

  await expect(note).toBeVisible();
  await expect(window.locator('[data-testid=sale-document-print]')).toHaveCount(0);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(share).toBeInViewport();
    await expect(note).toBeInViewport();
    const [button, below] = await Promise.all([share.boundingBox(), note.boundingBox()]);
    expect(below!.y - (button!.y + button!.height), 'the note keeps its distance under the button').toBeGreaterThanOrEqual(8);
    await capture(page, `SALE-SHARE-MAIN-TILL-${size.label}`);
  }
});

test('SALE-F44: inside the app, its share menu gets the receipt as a PDF named by its number, and nothing is saved', async ({ page, context }) => {
  await insideTheApp(context, { outcome: 'shared' });
  await login(page, A, '/sale/sales');
  const { sale, ticket } = await aChargedSale(context);
  const window = await itsWindow(page, sale);
  const share = window.locator('[data-testid=sale-document-share]');

  await share.click();

  await expect.poll(() => askedTheApp(page)).toEqual([{ command: 'share_file', name: `${ticket}.pdf`, head: '%PDF-' }]);
  await expect(share).toBeEnabled();
  await expect(toastSaying(page, /Saved to|could not/i)).toHaveCount(0);
});

test('SALE-F44: an app from before its share menu saves the receipt in Downloads and says where', async ({ page, context }) => {
  // What Tauri answers for a command the app does not have.
  await insideTheApp(context, 'Command share_file not found');
  await login(page, A, '/sale/sales');
  const { sale, ticket } = await aChargedSale(context);
  const window = await itsWindow(page, sale);

  await window.locator('[data-testid=sale-document-share]').click();

  await expect(toastSaying(page, `Saved to Download/${ticket}.pdf`)).toBeVisible();
  expect(await askedTheApp(page)).toEqual([
    { command: 'share_file', name: `${ticket}.pdf`, head: '%PDF-' },
    { command: 'save_download', name: `${ticket}.pdf`, head: '%PDF-' },
  ]);
});

test('SALE-F44: inside the app, a share menu that does not open says so, in Spanish, at the three sizes', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, locale: 'es-ES' });
  await insideTheApp(context, 'share_failed: no activity handles ACTION_SEND');
  const page = await context.newPage();
  await login(page, A, '/sale/sales');
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  const { sale, ticket } = await aChargedSale(context);

  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    const share = (await itsWindow(page, sale)).locator('[data-testid=sale-document-share]');
    await share.click();
    await expect(toastSaying(page, 'No se ha podido compartir el tique: el menú de compartir del dispositivo no se abrió')).toBeVisible();
    await expect(share).toBeEnabled();
    expect(await askedTheApp(page)).toEqual([{ command: 'share_file', name: `${ticket}.pdf`, head: '%PDF-' }]);
    await capture(page, `SALE-SHARE-APP-NOT-OPENED-${size.width}x${size.height}`);
  }
  await context.close();
});
