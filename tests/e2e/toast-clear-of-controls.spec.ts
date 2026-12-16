// flow: ONLINE_ORDER-F12, INVOICE-F36, ONLINE_ORDER-F10 — a notice of the shell takes no tap meant for a control of the
// screen or of its open sheet: a toast at the bottom edge sits above the screen's bottom bar and then above the controls
// it would cover, at the top edge below them, and the card of a new notice below the controls under the bar, each a short
// stretch from its edge at most and never in the other half of the window; where that stretch has no band clear of
// controls (a form that fills a phone, a full list) it keeps its place and lets taps through, but on its own buttons
// («Deshacer», «Ver los pedidos», close). Seen first at the foot of Online orders › Settings, where «Enlace copiado» sat
// on «Imprimir QR» and «Descargar QR», then in Online orders › Orders, where the card of a new order sat on the first
// row's «Aceptar»; checked with thirty products in the business on every screen of the salon's and the restaurant's
// QA journeys, as it opens (with a toast at each edge at once) and scrolled to its foot, and in the sheet its «+» opens,
// at a desk, a tablet held sideways and upright, and a phone; and on Inventory › Products and the point of sale full, a
// tap on «Deshacer» undoes.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { arrivalGone, arrivalShown, type ShellModules } from './arrival-helpers';
import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { cleanInventory, createProduct, stamp } from './inventory-helpers';
import { journeyApps, registeredRoutes, screensAmong } from './journey-screens';
import { signedInSpanish } from './login';
import { LOADING, shown } from './page-on-view';
import { A } from './stack';
import { settled, untilStill } from './still';
import { arrivalCoverOf, type Cover, coverOf, type Pair, pairOf } from './toast-cover';
import { dismissToasts, newestToast, shellUrl, toastWithId, vueUrl } from './toast-helpers';
import { withinTime } from './within-time';

const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '1280', width: 1280, height: 800 },
  { label: '820', width: 820, height: 1180 },
  { label: '375', width: 375, height: 667 },
] as const;
type Size = (typeof SIZES)[number];

/** The toasts the sweep shows, on screen until the sweep closes them: at the bottom one with «Deshacer», at the top one
 *  with no button, as the point of sale says a round went to the kitchen. */
const NOTICE = { message: 'Fila quitada', tone: 'success', duration: 60_000, id: 'clear-of-controls' };
const TOP_NOTICE = { message: 'Ronda 2 enviada a cocina', tone: 'success', duration: 60_000, id: 'clear-of-controls-top', position: 'top' };

/** As many products as a small business has, so that its lists and its point of sale fill the screen. */
const PRODUCTS = 30;

const OPEN_SHEET = 'ion-modal:not(.overlay-hidden)';

/** How long a step that waits on the browser may take: a navigation, a measure in the page. */
const STEP_MS = 30_000;
const timed = <T>(what: string, step: Promise<T>): Promise<T> => withinTime(what, step, STEP_MS);

let context: BrowserContext;
let page: Page;
let modules: ShellModules;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(420_000);
  ({ context, page } = await signedInSpanish(browser, SIZES[0], '/'));
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  await turnOnMissing(context, A, journeyApps().filter((app) => app !== 'base'), turnedOn);
  cleanInventory();
  const run = stamp();
  for (let n = 1; n <= PRODUCTS; n++) await createProduct(context, { name: `E2E Aviso ${n}`, sku: `E2E-AVISO-${run}-${n}` });
  modules = { shell: await shellUrl(page), vue: await vueUrl(page) };
});

test.afterAll(async () => {
  cleanInventory();
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** Opens `address` in a page of its own, closing the one before: a page that loads screen after screen piles up memory. */
async function opened(address: string): Promise<void> {
  await timed(`closing the page before ${address}`, page.close());
  page = await timed(`a new page for ${address}`, context.newPage());
  await timed(`opening ${address}`, openWhenFree(page, `${A}${address}`));
  await expect(shown(page)).not.toHaveClass(/ion-page-invisible/, { timeout: 20_000 });
}

async function sized(size: Size): Promise<void> {
  await timed(`resizing to ${size.label}`, page.setViewportSize({ width: size.width, height: size.height }));
  await expect(page.locator(LOADING), `still loading at ${size.label}`).toHaveCount(0, { timeout: 20_000 });
  await timed(`settling at ${size.label}`, settled(page));
}

/** The first box scrolled to its foot, where a screen keeps its last buttons; a sheet without one is left as it is. */
async function toTheFoot(content: Locator): Promise<void> {
  const foot = content.evaluateAll((all: (HTMLElement & { scrollToBottom?: (ms: number) => Promise<void> })[]) => all[0]?.scrollToBottom?.(0));
  await timed('scrolling to the foot', foot);
  await timed('settling at the foot', settled(page));
}

/** The words a fault says of the notice measured, and of its buttons. */
const TOAST = { notice: 'the toast', buttons: '«Deshacer»' };
const CARD = { notice: 'the card of a new notice', buttons: 'a button of the card' };
type Notice = typeof TOAST;

/** What is wrong with `cover`: a tap the notice takes, a tap a button of it takes on a screen that had room for it, or
 *  a control it covers on a screen that had room clear of them. */
function faults(where: string, cover: Cover, words: Notice = TOAST): string[] {
  const out = cover.stolen.map((control) => `${where}: ${words.notice} takes the tap meant for ${control}`);
  if (!cover.seeThrough) out.push(...cover.takenByButton.map((control) => `${where}: ${words.buttons} takes the tap meant for ${control}`));
  if (cover.covered.length && (!cover.seeThrough || cover.room)) {
    out.push(`${where}: ${words.notice} covers ${cover.covered.join(', ')} with room clear of every control on the screen`);
  }
  return out;
}

/** Where a button of the notice lies on a control of a screen with no room for it: declared, it keeps its own tap, and
 *  kept in the report as an annotation. */
function declared(where: string, cover: Cover, words: Notice = TOAST): void {
  if (!cover.seeThrough) return;
  for (const control of cover.takenByButton) {
    test.info().annotations.push({ type: `${words.buttons} over a control, no room`, description: `${where}: ${control}` });
  }
}

/** What is wrong with a toast at each edge at once. */
function pairFaults(where: string, pair: Pair): string[] {
  const out: string[] = [];
  if (pair.overlap) out.push(`${where}: the toast at the bottom lies on the toast at the top`);
  if (!pair.halves) out.push(`${where}: a toast left its half of the window`);
  if (!pair.undoReached) out.push(`${where}: a tap on «Deshacer» does not reach it`);
  return out;
}

/** Shows the sweep's toast with «Deshacer» at the bottom, and with `withTop` the one at the top at once, as a screen
 *  shows them; «Deshacer» marks the page (`window.undone`). */
async function showNotices(withTop: boolean): Promise<void> {
  const shown = page.evaluate(async ({ url, notice, top }) => {
    const ui = (await import(url)) as { toast: (options: object) => string };
    if (top) ui.toast(top);
    ui.toast({ ...notice, action: { label: 'Deshacer', run: () => Object.assign(window, { undone: true }) } });
  }, { url: modules.shell, notice: NOTICE, top: withTop ? TOP_NOTICE : undefined });
  await timed('showing the toasts', shown);
  await expect(toastWithId(page, NOTICE.id)).toBeVisible();
  if (withTop) await expect(toastWithId(page, TOP_NOTICE.id)).toBeVisible();
  await timed('the toasts settling', untilStill(page));
}

/** Closes the sweep's toasts through the shell: with a sheet open, its focus trap keeps the keyboard off them. */
async function noticesClosed(): Promise<void> {
  const closed = page.evaluate(async ({ url, ids }) => {
    const ui = (await import(url)) as { dismissToast: (id: string) => boolean };
    for (const id of ids) ui.dismissToast(id);
  }, { url: modules.shell, ids: [NOTICE.id, TOP_NOTICE.id] });
  await timed('closing the toasts', closed);
  await expect(toastWithId(page, NOTICE.id)).toHaveCount(0);
  await expect(toastWithId(page, TOP_NOTICE.id)).toHaveCount(0);
}

/** What is wrong with the card of a new notice on the screen as it is now, gone after; none when the screen holds new
 *  cards back. A screenshot of it on screen when something is. */
async function cardFaultsNow(where: string): Promise<string[]> {
  if (!(await timed('showing the card of a new notice', arrivalShown(page, modules)))) return [];
  await timed('the card settling', untilStill(page));
  const cover = await timed('measuring what the card covers', arrivalCoverOf(page));
  declared(`${where}, the card`, cover, CARD);
  const found = faults(`${where}, the card`, cover, CARD);
  if (found.length) await capture(page, `ARRIVAL-CLEAR-${where.replace(/[^a-z0-9]+/gi, '-')}`);
  await timed('the card going', arrivalGone(page));
  return found;
}

/** What is wrong with the sweep's toasts on the screen as it is now (with `withTop`, one at each edge at once), closed
 *  after, and then with the card of a new notice; a screenshot of them on screen when something is. */
async function faultsNow(where: string, withTop = false): Promise<string[]> {
  await showNotices(withTop);
  const cover = await timed('measuring what the toast covers', coverOf(page, 'bottom'));
  declared(where, cover);
  const found = faults(where, cover);
  if (withTop) {
    found.push(...faults(`${where}, at the top edge`, await timed('measuring the toast at the top', coverOf(page, 'top'))));
    found.push(...pairFaults(where, await timed('measuring both toasts', pairOf(page))));
  }
  if (found.length) await capture(page, `TOAST-CLEAR-${where.replace(/[^a-z0-9]+/gi, '-')}`);
  await noticesClosed();
  return [...found, ...(await cardFaultsNow(where))];
}

/** The sheet the screen's «+» opens, if it opens one: a «+» that goes to a page of its own is a screen of the walk, and
 *  the screen is opened again. */
async function sheetOfAdd(address: string): Promise<Locator | undefined> {
  const add = shown(page).locator('[data-testid$="-add"]:visible');
  if ((await add.count()) === 0) return undefined;
  const before = page.url();
  await add.first().click({ timeout: 10_000 });
  const sheet = page.locator(OPEN_SHEET).last();
  await expect.poll(async () => (await sheet.count()) > 0 || page.url() !== before, { timeout: 5_000 }).toBe(true);
  if (page.url() !== before) {
    await opened(address);
    return undefined;
  }
  await timed('the sheet settling', untilStill(page));
  return sheet;
}

async function sheetClosed(address: string): Promise<void> {
  await page.keyboard.press('Escape');
  if (await page.locator(OPEN_SHEET).count().then((n) => n > 0)) await opened(address);
}

/** The faults of `address` at `size`: as it opens, scrolled to its foot, and in the sheet its «+» opens. */
async function faultsOf(address: string, size: Size): Promise<string[]> {
  const where = `${address} at ${size.label}`;
  await sized(size);
  const found = await faultsNow(`${where}, as it opens`, true);
  await toTheFoot(shown(page).locator('ion-content'));
  found.push(...(await faultsNow(`${where}, at its foot`)));
  const sheet = await sheetOfAdd(address);
  if (sheet) {
    found.push(...(await faultsNow(`${where}, its «+» sheet`)));
    await toTheFoot(sheet.locator('ion-content'));
    found.push(...(await faultsNow(`${where}, its «+» sheet at its foot`)));
    await sheetClosed(address);
  }
  return found;
}

test('ONLINE_ORDER-F12: right after «Copiar enlace», «Enlace copiado» leaves «Imprimir QR» and «Descargar QR» clear, and a tap on «Descargar QR» downloads the QR', async () => {
  test.setTimeout(240_000);
  await opened('/online_order/settings');
  for (const size of SIZES) {
    await test.step(size.label, async () => {
      await sized(size);
      const download = shown(page).locator('[data-testid=online-order-pickup-download]');
      await download.scrollIntoViewIfNeeded();
      await settled(page);
      await shown(page).locator('[data-testid=online-order-pickup-copy]').click();
      await expect(newestToast(page)).toContainText('Enlace copiado');
      await untilStill(page);
      const pill = (await newestToast(page).locator('.ep-toast__body').boundingBox())!;
      for (const testid of ['online-order-pickup-print', 'online-order-pickup-download']) {
        const button = (await shown(page).locator(`[data-testid=${testid}]`).boundingBox())!;
        const apart = pill.y + pill.height <= button.y || button.y + button.height <= pill.y || pill.x + pill.width <= button.x || button.x + button.width <= pill.x;
        expect(apart, `«Enlace copiado» clear of ${testid} at ${size.label}`).toBe(true);
      }
      await capture(page, `TOAST-CLEAR-online-order-qr-${size.label}`);
      const box = (await download.boundingBox())!;
      const saved = page.waitForEvent('download', { timeout: 10_000 });
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      expect((await saved).suggestedFilename()).toBe('qr-encargos.png');
      await dismissToasts(page);
    });
  }
});

// With thirty products, Inventory › Products and the point of sale fill the screen with rows and tiles: the toast at the
// bottom went up to the bar at the top, onto the toast at the top edge, and a tap on its «Deshacer» fell on the other one.
test('with thirty products, on Inventory › Products and the point of sale, the toast with «Deshacer» keeps to the bottom, apart from the one at the top, and a tap on «Deshacer» undoes', async () => {
  test.setTimeout(300_000);
  const found: string[] = [];
  for (const address of ['/inventory/products', '/sale/pos']) {
    await opened(address);
    for (const size of SIZES) {
      const where = `${address} at ${size.label}`;
      await sized(size);
      await showNotices(true);
      const pair = await timed('measuring both toasts', pairOf(page));
      found.push(...pairFaults(where, pair));
      await capture(page, `TOAST-CLEAR-full-${address.replace(/[^a-z0-9]+/gi, '-')}-${size.label}`);
      const undo = (await toastWithId(page, NOTICE.id).locator('.ep-toast__action').boundingBox())!;
      await page.mouse.click(undo.x + undo.width / 2, undo.y + undo.height / 2);
      if (!(await page.evaluate(() => (window as { undone?: boolean }).undone === true))) found.push(`${where}: «Deshacer» did not undo`);
      await page.evaluate(() => Object.assign(window, { undone: false }));
      await noticesClosed();
    }
  }
  expect(found, 'toasts out of place, or «Deshacer» out of reach').toEqual([]);
});

for (const app of journeyApps()) {
  test(`a toast, at the bottom edge or the top, or the card of a new notice takes no tap meant for a control on the screens of ${app}, nor in the sheet their «+» opens`, async () => {
    test.setTimeout(1_200_000);
    const screens = screensAmong(await registeredRoutes(page), [app]);
    expect(screens.length, `screens of ${app}`).toBeGreaterThan(0);
    const found: string[] = [];
    for (const address of screens) {
      await opened(address);
      for (const size of SIZES) found.push(...(await faultsOf(address, size)));
    }
    expect(found, 'taps a notice takes, or controls it covers with room on the screen').toEqual([]);
  });
}
