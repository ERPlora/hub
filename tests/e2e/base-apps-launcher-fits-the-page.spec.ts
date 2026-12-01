// flow: BASE-F05 — «My apps» with many apps on fits the page it covers (hub#2630). In Chrome on an Android tablet or phone
// the address bar takes part of the screen, and the interface size of «My profile» zooms the page: a sheet capped by `vh`
// came out taller than the page, its title and its ✕ above the top edge. The sheet fits the page with its title and its
// ✕ on view and its apps scrolling inside, under the address bar, with the largest interface size and at the three
// sizes, with a screenshot at each.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { A, capture, signedInSpanish, turnOffTurnedOn, turnOnMissing, untilStill } from './helpers';
import { CHROME_LANDSCAPE, expectWindowOnScreen, underAddressBar, type WindowFit, windowFit } from './screen';
import { openApps } from './topbar';

/** Apps enough for the sheet to reach its cap on a phone and on a tablet with the largest interface size. */
const MANY = [
  'customer', 'inventory', 'sale', 'staff', 'service', 'appointment', 'attendance', 'schedule', 'task', 'tax', 'tip',
  'table', 'kitchen', 'reservation', 'cash_register', 'invoice', 'pricing', 'modifier', 'combo', 'printing', 'flow',
  'website',
];
const PARTS = { '✕': '[data-testid=apps-launcher-close]', title: 'ion-header' };
const ON_VIEW = Object.keys(PARTS);
/** The largest interface size of «My profile», a zoom on the page (`setThemeScale` of the shell). */
const LARGEST_INTERFACE = 120;
const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

let context: BrowserContext;
let page: Page;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  ({ context, page } = await signedInSpanish(browser, { width: CHROME_LANDSCAPE.width, height: CHROME_LANDSCAPE.withoutBar }, '/'));
  await turnOnMissing(context, A, MANY, turnedOn);
  await page.reload();
});

test.afterAll(async () => {
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** «My apps» open, and where its window and its parts sit once nothing moves. */
async function openedFit(): Promise<{ sheet: Locator; fit: WindowFit }> {
  const sheet = await openApps(page);
  await untilStill(page, 'the «My apps» sheet still moving');
  return { sheet, fit: await windowFit(sheet, PARTS) };
}

/** Closes the sheet by its ✕, also when a failed check left it above the page. */
async function closed(sheet: Locator): Promise<void> {
  await sheet.locator(PARTS['✕']).click({ force: true });
  await expect(sheet).toBeHidden();
}

/** The interface size of «My profile» as the shell paints it, for this page only: a zoom on <html>. */
async function interfaceSize(percent: number): Promise<void> {
  await page.evaluate((zoom) => {
    document.documentElement.style.zoom = `${zoom}%`;
  }, percent);
}

/** How much more the list of apps holds than the sheet shows: above 0, the apps scroll inside it. */
function hiddenApps(sheet: Locator): Promise<number> {
  return sheet.locator('.apps-launcher-body').evaluate((body) => body.scrollHeight - body.clientHeight);
}

test('BASE-F05: in Chrome on a tablet in landscape, under the address bar, «My apps» fits the page with its ✕ on view', async () => {
  await page.setViewportSize({ width: CHROME_LANDSCAPE.width, height: CHROME_LANDSCAPE.withoutBar });
  const bar = await underAddressBar(page);
  const { sheet, fit } = await openedFit();
  try {
    expect(fit.screen, 'the page is as tall as the screen under the address bar').toBe(CHROME_LANDSCAPE.page);
    expectWindowOnScreen(fit, ON_VIEW, 'under the address bar');
    await capture(page, 'BASE-F05-apps-launcher-fits-1280x665-chrome');
  } finally {
    await closed(sheet);
    await bar.evaluate((style) => (style as Element).remove());
  }
});

for (const device of [
  { name: 'tablet', width: CHROME_LANDSCAPE.width, height: CHROME_LANDSCAPE.page },
  { name: 'phone', width: 375, height: 667 },
]) {
  test(`BASE-F05: with the interface at ${LARGEST_INTERFACE} %, «My apps» fits a ${device.name} with its ✕ on view and its apps scrolling inside`, async () => {
    await page.setViewportSize({ width: device.width, height: device.height });
    await interfaceSize(LARGEST_INTERFACE);
    const { sheet, fit } = await openedFit();
    try {
      expect(await hiddenApps(sheet), 'more apps than the sheet shows: they scroll inside it').toBeGreaterThan(0);
      expectWindowOnScreen(fit, ON_VIEW, `at ${LARGEST_INTERFACE} % on a ${device.name}`);
      await capture(page, `BASE-F05-apps-launcher-fits-${device.width}x${device.height}-scale-${LARGEST_INTERFACE}`);
    } finally {
      await closed(sheet);
      await interfaceSize(100);
    }
  });
}

test('BASE-F05: at the three sizes «My apps» fits the page with its ✕ on view', async () => {
  for (const size of SIZES) {
    const label = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    const { sheet, fit } = await openedFit();
    try {
      expect(fit.screen, `the page fills the window at ${label}`).toBe(size.height);
      expectWindowOnScreen(fit, ON_VIEW, `at ${label}`);
      await capture(page, `BASE-F05-apps-launcher-fits-${label}`);
    } finally {
      await closed(sheet);
    }
  }
});
