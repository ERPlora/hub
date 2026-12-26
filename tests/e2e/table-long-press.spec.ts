// flow: TABLE-F11 — a table held with the finger opens its window with its actions, on the plan and on the phone's cards,
// also where the browser sends no `contextmenu` (Safari on an iPhone or an iPad), and once where it does (Android). A tap
// and a slide keep doing their own thing. The finger is Chrome's own touch, through its protocol.
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { login } from './login';
import { shown } from './page-on-view';
import { post } from './service-helpers';
import { A } from './stack';
import { type ZoneWithTable, zoneWithTable } from './table-zone';

const RUN = Date.now().toString(36).toUpperCase();
const SIZES = [
  { label: 'the plan of a tablet', width: 820, height: 1180 },
  { label: 'the cards of a phone', width: 375, height: 667 },
];
const BROWSERS = [
  { label: 'a browser with no contextmenu', silent: true },
  { label: 'a browser that sends it', silent: false },
];

async function seatedOnTouch(browser: Browser, size: { width: number; height: number }, silent: boolean) {
  const context = await browser.newContext({ baseURL: A, viewport: { width: size.width, height: size.height }, hasTouch: true, isMobile: true, locale: 'en-US' });
  if (silent) await context.addInitScript(() => window.addEventListener('contextmenu', (event) => event.stopImmediatePropagation(), true));
  const page = await context.newPage();
  await login(page, A, '/table/floor-plan');
  const room = await zoneWithTable(context, `E2E Press ${RUN} ${size.width} ${silent}`, '1');
  const seated = await post<{ id: string }>(context, '/table/sessions/open', { table_id: room.tableId, guests_count: 2 });
  await page.goto(`${A}/table/floor-plan`);
  await shown(page).locator(`[data-testid=table-floor-zone-tab-${room.zoneId}]`).tap();
  const tile = shown(page).locator(`[data-testid=table-floor-tile-${room.tableId}]`);
  await expect(tile).toContainText('Occupied');
  return { context, page, tile, room, check: seated.id };
}

/** The finger down on the middle of `target` for `ms`, slid `slide` px up on the way, and lifted. */
async function press(page: Page, target: Locator, ms: number, slide = 0): Promise<void> {
  const box = (await target.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const finger = await page.context().newCDPSession(page);
  await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let moved = 10; moved <= slide; moved += 10) {
    await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - moved }] });
  }
  await page.waitForTimeout(ms);
  await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await finger.detach();
}

async function leave(room: ZoneWithTable, close: () => Promise<unknown>): Promise<void> {
  await close();
  await room.gone();
}

for (const size of SIZES) {
  for (const { label, silent } of BROWSERS) {
    test(`Holding an occupied table opens its actions and nothing more: ${size.label}, ${label}`, async ({ browser }) => {
      const { context, page, tile, room, check } = await seatedOnTouch(browser, size, silent);
      try {
        const sheet = page.locator('ion-modal[data-testid=table-sheet]');
        await press(page, tile, 200, 60);
        await page.waitForTimeout(700); // past the half second a hold takes
        await expect(sheet).toBeHidden();

        await press(page, tile, 900);
        await expect(sheet.locator('[data-testid=table-sheet-action-transfer]')).toBeVisible();
        await page.waitForTimeout(500); // where the lifted finger's click would have gone to the till
        expect(new URL(page.url()).pathname).toBe('/table/floor-plan');
        await expect(sheet).toHaveCount(1);
        await sheet.locator('[data-testid=table-sheet-close]').tap();
        await expect(sheet).toBeHidden();

        await tile.tap();
        await expect(page).toHaveURL(/\/sale\/pos/);
      } finally {
        await leave(room, () => post(context, '/table/sessions/close', { id: check }, 200));
        await context.close();
      }
    });
  }
}
