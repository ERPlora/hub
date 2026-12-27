// flow: SALE-F34, APPOINTMENT-F16, APPOINTMENT-F14 — a notice that stays on screen until it is closed (`duration: 0`)
// is still there when the person opens another screen from inside the Hub, and it places itself again over that screen,
// as it opens and once it has stopped scrolling: it takes no tap meant for a control there. Seen on a tablet held
// sideways: the notice of a series with dates left unbooked, shown on the Agenda's series, kept the place it had there
// on Ventas › Ajustes, and a tap on «Guardar» under it saved nothing. Checked there, and on every screen of the apps the
// salon's and the restaurant's QA journeys cite, each opened from the one before with a notice at each edge on screen.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { api } from './hub-api';
import { journeyApps, registeredRoutes, screensAmong } from './journey-screens';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { LOADING, shown } from './page-on-view';
import { openInside } from './router';
import { A } from './stack';
import { settled, untilStill } from './still';
import { coverOf, declared, faults } from './toast-cover';
import { shellUrl, toastSaying, toastWithId } from './toast-helpers';

const SIZES = [
  { label: '1280', width: 1280, height: 800 },
  { label: '1440', width: 1440, height: 900 },
  { label: '820', width: 820, height: 1180 },
  { label: '375', width: 375, height: 667 },
] as const;
type Size = (typeof SIZES)[number];

/** What a series with dates left unbooked says, until it is closed (the Agenda's `say-outcome.ts`), and a notice that
 *  stays at the top edge. */
const KEPT = {
  message:
    '1 sin tocar porque ya está cobrada · 1 sin tocar porque tiene la cuenta abierta en el TPV · 1 no se ha podido reservar: lunes, 11 de enero de 2027: Esa franja está bloqueada en la agenda.',
  tone: 'warning',
  duration: 0,
  id: 'kept-across-screens',
};
const KEPT_TOP = { message: 'Ronda 2 enviada a cocina', tone: 'success', duration: 0, id: 'kept-across-screens-top', position: 'top' };

/** How long after the screen stops a person's tap comes: the shell places its notices again once a scroll has been
 *  still for 150 ms. */
const TAP_AFTER_MS = 500;

let context: BrowserContext;
let page: Page;
let shell: string;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  ({ context, page } = await signedInSpanish(browser, SIZES[0], '/'));
  await saveSessionForTheSweep(context);
  await turnOnMissing(context, A, journeyApps().filter((app) => app !== 'base'), turnedOn);
  shell = await shellUrl(page);
});

test.afterAll(async () => {
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** Once the screen has stopped moving, loading and scrolling, as a person sees it before tapping. */
async function stopped(): Promise<void> {
  await expect(page.locator(LOADING), 'still loading').toHaveCount(0, { timeout: 20_000 });
  await settled(page);
  await page.waitForTimeout(TAP_AFTER_MS);
  await untilStill(page);
}

/** `address` at `size` in a page of its own, closing the one before: a page that opens screen after screen piles up
 *  memory. */
async function freshAt(address: string, size: Size): Promise<void> {
  await page.close();
  page = await context.newPage();
  await page.setViewportSize({ width: size.width, height: size.height });
  await openWhenFree(page, `${A}${address}`);
  await expect(shown(page)).not.toHaveClass(/ion-page-invisible/, { timeout: 20_000 });
  await stopped();
}

/** The notices that stay, shown through the shell's own `toast()` as a screen shows them. */
async function keptShown(withTop: boolean): Promise<void> {
  const notices = withTop ? [KEPT_TOP, KEPT] : [KEPT];
  await page.evaluate(
    async ({ url, notices }) => {
      const ui = (await import(url)) as { toast: (options: object) => string };
      for (const notice of notices) ui.toast(notice);
    },
    { url: shell, notices },
  );
  for (const notice of notices) await expect(toastWithId(page, notice.id)).toBeVisible();
  await untilStill(page);
}

/** `address` opened from inside the Hub, as a link of its menu opens it, with the notices still on screen. */
async function openedInside(address: string): Promise<void> {
  await openInside(page, address);
  await expect.poll(() => page.evaluate(() => location.pathname), { timeout: 20_000 }).toBe(address);
  await stopped();
}

/** The page on view scrolled to its foot, where a screen keeps its last buttons. */
async function atTheFoot(): Promise<void> {
  await shown(page)
    .locator('ion-content')
    .evaluateAll((all: (HTMLElement & { scrollToBottom?: (ms: number) => Promise<void> })[]) => all[0]?.scrollToBottom?.(0));
  await stopped();
}

/** What is wrong with the notices on the screen as it is now, at both edges. */
async function faultsNow(where: string): Promise<string[]> {
  const found: string[] = [];
  for (const edge of ['bottom', 'top'] as const) {
    const cover = await coverOf(page, edge);
    declared(`${where}, at the ${edge} edge`, cover);
    found.push(...faults(`${where}, at the ${edge} edge`, cover));
  }
  if (found.length) await capture(page, `TOAST-KEPT-${where.replace(/[^a-z0-9]+/gi, '-')}`);
  return found;
}

test('SALE-F34: with the notice of a series left on screen from the Agenda, a tap on «Guardar» of Ventas › Ajustes saves', async () => {
  test.setTimeout(300_000);
  const read = async () => (await api<{ enable_receipt_share: boolean }>(context, A, 'GET', '/sale/settings')).data.enable_receipt_share;
  const before = await read();
  try {
    for (const size of SIZES) {
      await test.step(size.label, async () => {
        await freshAt('/appointment/agenda?view=series', size);
        await keptShown(false);
        await openedInside('/sale/settings');
        const share = shown(page).locator('[data-testid=sale-settings-field-enable_receipt_share]');
        await share.scrollIntoViewIfNeeded();
        await stopped();
        const was = await share.evaluate((toggle) => (toggle as HTMLIonToggleElement).checked);
        await share.click();
        await expect(share).toHaveJSProperty('checked', !was);
        await atTheFoot();
        const save = (await shown(page).locator('[data-testid=sale-settings-save]').boundingBox())!;
        await page.mouse.click(save.x + save.width / 2, save.y + save.height / 2);
        await expect(toastSaying(page, 'Ajustes guardados.'), `«Guardar» saved at ${size.label}`).toBeVisible();
        await expect.poll(read).toBe(!was);
        await capture(page, `sale-settings-kept-notice-${size.label}`);
      });
    }
  } finally {
    expect((await api(context, A, 'POST', '/sale/settings', { enable_receipt_share: before })).status).toBe(200);
  }
});

for (const app of journeyApps()) {
  test(`a notice that stays at each edge, left on screen while the screens of ${app} are opened one after another, takes no tap meant for a control of any of them, as it opens and at its foot`, async () => {
    test.setTimeout(900_000);
    const screens = screensAmong(await registeredRoutes(page), [app]);
    expect(screens.length, `screens of ${app}`).toBeGreaterThan(0);
    const found: string[] = [];
    for (const size of SIZES) {
      await freshAt('/', size);
      await keptShown(true);
      let from = '/';
      for (const address of screens) {
        await openedInside(address);
        const where = `${address} at ${size.label}, opened from ${from}`;
        found.push(...(await faultsNow(`${where}, as it opens`)));
        await atTheFoot();
        found.push(...(await faultsNow(`${where}, at its foot`)));
        from = address;
      }
    }
    expect(found, 'taps a notice that stays takes on the screens opened after it, or controls it covers with room on them').toEqual([]);
  });
}
