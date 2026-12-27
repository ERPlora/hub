// flow: FLOW-F04
// A double tap on «Usar esta» made two automations with the same name: each tap sent its own request, and the second
// came either before the button showed itself off or once the first had answered and before its editor opened. Now the
// tapped card makes one and opens its editor once; pressing «Usar esta» again later, on purpose, makes a second one.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { idFromUrl } from './flow-helpers';
import { hostPage } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { settled } from './still';

const DESKTOP = THREE_SIZES[2];
const CARD = 'bigSaleNote';
const EDITOR = /\/flow\/automations\/[0-9a-f-]{36}\?tab=permissions$/;

const made: string[] = [];

test.afterAll(() => {
  const ids = made.map((id) => `'${id}'`);
  if (ids.length) psql(`delete from flow_flowrun where flow_id in (${ids.join(', ')}); delete from flow_flow where id in (${ids.join(', ')})`);
});

/** Every «create an automation» the page sends from now on, and the ids of those that were made. */
function creations(page: Page): { sent: number; ids: string[] } {
  const seen = { sent: 0, ids: [] as string[] };
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/flow/flows') seen.sent += 1;
  });
  page.on('response', async (response) => {
    if (response.request().method() !== 'POST' || new URL(response.url()).pathname !== '/api/flow/flows') return;
    const body = (await response.json().catch(() => null)) as { id?: string } | null;
    if (body?.id) {
      seen.ids.push(body.id);
      made.push(body.id);
    }
  });
  return seen;
}

/** The owner of `a` on the gallery, in Spanish: opened again while the business answers it is busy, and loaded, with
 *  the list of automations above it in place (while it loads, it pushes the gallery down when it arrives). Its card first:
 *  before the screen is painted there is no «Cargando…» to wait for either. */
async function onTheGallery(browser: Browser) {
  const { context, page } = await hostPage(browser, A, { viewport: DESKTOP });
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await openWhenFree(page, `${A}/flow/automations`);
  await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
  await expect(shown(page).locator(`[data-testid=flow-card-open-${CARD}]`)).toBeVisible();
  await expect(shown(page).locator('[data-testid=flow-page-loading]')).toHaveCount(0);
  return { context, page };
}

const useButton = (page: Page) => shown(page).locator(`[data-testid=flow-card-use-${CARD}]`);

/** The card opened in the gallery, with «Usar esta» on view; the middle of that button. */
async function cardOpened(page: Page): Promise<{ x: number; y: number }> {
  const open = shown(page).locator(`[data-testid=flow-card-open-${CARD}]`);
  if ((await open.getAttribute('aria-expanded')) !== 'true') await open.click();
  await useButton(page).scrollIntoViewIfNeeded();
  await expect(useButton(page)).toBeEnabled();
  await settled(page);
  const box = (await useButton(page).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The editor of the one automation made, open once: Back from it is the gallery again, not a second editor. */
async function oneMadeAndOpenedOnce(page: Page, seen: { sent: number; ids: string[] }, before: number): Promise<string> {
  await page.waitForURL(EDITOR);
  await expect(shown(page).locator('[data-testid=flow-card-use-bigSaleNote]')).toHaveCount(0);
  await expect.poll(() => seen.ids.length).toBe(before + 1);
  expect(seen.sent).toBe(before + 1);
  const id = seen.ids.at(-1)!;
  expect(idFromUrl(page)).toBe(id);
  await page.goBack();
  await page.waitForURL(/\/flow\/automations(\?.*)?$/);
  await expect(useButton(page)).toBeVisible();
  expect(seen.sent).toBe(before + 1);
  return id;
}

test('FLOW-F04 a double click on «Usar esta» makes one automation and opens its editor once', async ({ browser }) => {
  const { context, page } = await onTheGallery(browser);
  try {
    const seen = creations(page);
    await cardOpened(page);
    await useButton(page).dblclick();
    await oneMadeAndOpenedOnce(page, seen, 0);

    // Later, on purpose, it makes a second one (the card already has one, so the button is the second one).
    const again = await cardOpened(page);
    await page.mouse.click(again.x, again.y);
    const second = await oneMadeAndOpenedOnce(page, seen, 1);
    expect(second).not.toBe(seen.ids[0]);
  } finally {
    await context.close();
  }
});

test('FLOW-F04 two taps on «Usar esta» a finger apart make one automation and open its editor once', async ({ browser }) => {
  const { context, page } = await onTheGallery(browser);
  try {
    const seen = creations(page);
    const at = await cardOpened(page);
    await page.mouse.click(at.x, at.y);
    // A finger's double tap: the second comes about 120 ms after the first, often once the first was answered.
    await page.waitForTimeout(120);
    await page.mouse.click(at.x, at.y);
    await oneMadeAndOpenedOnce(page, seen, 0);
  } finally {
    await context.close();
  }
});
