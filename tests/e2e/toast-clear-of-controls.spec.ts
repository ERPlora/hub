// flow: ONLINE_ORDER-F12, INVOICE-F36 — a toast takes no tap meant for a control of the screen or of its open sheet: at
// the bottom edge it sits above the screen's bottom bar and then above every control it would cover, at the top edge
// below every control, and only where the screen has no band clear of controls (a form that fills a phone) it keeps its
// place and lets taps through. Seen first at the foot of Online orders › Settings, where «Enlace copiado» sat on
// «Imprimir QR» and «Descargar QR»; then checked on every screen of the salon's and the restaurant's QA journeys, as it
// opens and scrolled to its foot, and in the sheet its «+» opens, at a desk, a tablet held sideways and upright, and a
// phone.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { journeyApps, registeredRoutes, screensAmong } from './journey-screens';
import { signedInSpanish } from './login';
import { LOADING, shown } from './page-on-view';
import { A } from './stack';
import { settled, untilStill } from './still';
import { type Cover, coverOf, type Edge } from './toast-cover';
import { dismissToasts, newestToast, shellUrl, toastWithId } from './toast-helpers';
import { withinTime } from './within-time';

const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '1280', width: 1280, height: 800 },
  { label: '820', width: 820, height: 1180 },
  { label: '375', width: 375, height: 667 },
] as const;
type Size = (typeof SIZES)[number];

/** The toast the sweep shows: a confirmation with no button, on screen until the sweep closes it. */
const NOTICE = { message: 'Enlace copiado', tone: 'success', duration: 60_000, id: 'clear-of-controls' };

const OPEN_SHEET = 'ion-modal:not(.overlay-hidden)';

/** How long a step that waits on the browser may take: a navigation, a measure in the page. */
const STEP_MS = 30_000;
const timed = <T>(what: string, step: Promise<T>): Promise<T> => withinTime(what, step, STEP_MS);

let context: BrowserContext;
let page: Page;
let shell: string;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(420_000);
  ({ context, page } = await signedInSpanish(browser, SIZES[0], '/'));
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  await turnOnMissing(context, A, journeyApps().filter((app) => app !== 'base'), turnedOn);
  shell = await shellUrl(page);
});

test.afterAll(async () => {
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

/** What is wrong with `cover`: a tap the toast takes, or a control it covers on a screen that had room clear of them. */
function faults(where: string, cover: Cover): string[] {
  const out = cover.stolen.map((control) => `${where}: the toast takes the tap meant for ${control}`);
  if (cover.covered.length && (!cover.seeThrough || cover.room)) {
    out.push(`${where}: the toast covers ${cover.covered.join(', ')} with room clear of every control on the screen`);
  }
  return out;
}

/** What is wrong with the sweep's toast at `edge` on the screen as it is now, shown as a screen shows one and closed
 *  after; a screenshot of it, with the toast on screen, when something is. */
async function faultsNow(where: string, edge: Edge = 'bottom'): Promise<string[]> {
  const shown = page.evaluate(async ({ url, notice }) => {
    const ui = (await import(url)) as { toast: (options: object) => string };
    ui.toast(notice);
  }, { url: shell, notice: { ...NOTICE, position: edge } });
  await timed('showing the toast', shown);
  await expect(toastWithId(page, NOTICE.id)).toBeVisible();
  await timed('the toast settling', untilStill(page));
  const found = faults(where, await timed('measuring what the toast covers', coverOf(page, edge)));
  if (found.length) await capture(page, `TOAST-CLEAR-${where.replace(/[^a-z0-9]+/gi, '-')}`);
  // Closed through the shell: with a sheet open, its focus trap keeps the keyboard off the toast.
  const closed = page.evaluate(async ({ url, id }) => {
    const ui = (await import(url)) as { dismissToast: (id: string) => boolean };
    ui.dismissToast(id);
  }, { url: shell, id: NOTICE.id });
  await timed('closing the toast', closed);
  await expect(toastWithId(page, NOTICE.id)).toHaveCount(0);
  return found;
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
  const found = await faultsNow(`${where}, as it opens`);
  found.push(...(await faultsNow(`${where}, as it opens, at the top edge`, 'top')));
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

for (const app of journeyApps()) {
  test(`a toast, at the bottom edge or the top, takes no tap meant for a control on the screens of ${app}, nor in the sheet their «+» opens`, async () => {
    test.setTimeout(1_200_000);
    const screens = screensAmong(await registeredRoutes(page), [app]);
    expect(screens.length, `screens of ${app}`).toBeGreaterThan(0);
    const found: string[] = [];
    for (const address of screens) {
      await opened(address);
      for (const size of SIZES) found.push(...(await faultsOf(address, size)));
    }
    expect(found, 'taps the toast takes, or controls it covers with room on the screen').toEqual([]);
  });
}
