// flow: SALE-F01, SALE-F16, SALE-F21 — the till's sheets on a low screen: the charge sheet, «Who is serving» and the
// bill for the table. In Chrome on an Android tablet in landscape the address bar takes part of the screen, and the
// interface size of «My profile» zooms the page: a sheet capped by `vh` came out taller than the page, with its ✕ and
// its buttons cut off (hub#2630). Each sheet fits the page the person really has, with its ✕ and its main button on
// view, under the address bar, with the largest interface size and at the fleet's sizes, with a screenshot at each.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { A, capture, shown, untilStill } from './helpers';
import type { Product } from './inventory-helpers';
import { cleanTill, dishForTheTill, stamp, tillIn, TILL_LANGUAGES } from './sale-helpers';
import { CHROME_LANDSCAPE, expectWindowFitsAt, expectWindowOnScreen, FIT_SIZES, underAddressBar, type WindowFit, windowFit } from './screen';

const RUN = stamp();
/** The largest interface size of «My profile», a zoom on the page (`setThemeScale` of the shell). */
const LARGEST_INTERFACE = 120;

interface Sheet {
  name: string;
  /** The `ion-modal` of the sheet. */
  modal: (page: Page) => Locator;
  /** Opens it on the till, with the dish in the check. */
  open: (page: Page) => Promise<void>;
  /** The parts that are always on view, by name, and their selector inside the sheet. */
  parts: Record<string, string>;
  /** What shows once its content has loaded: it is measured whole, never while it still loads. */
  loaded: string;
  close: string;
}

const SHEETS: readonly Sheet[] = [
  {
    name: 'charge',
    modal: (page) => page.locator('ion-modal[data-testid=sale-checkout-modal]'),
    open: (page) => shown(page).locator('[data-testid=pos-charge]').click(),
    parts: { '✕': '[data-testid=sale-checkout-close]', 'charge button': '[data-testid=sale-checkout-confirm]' },
    loaded: '[data-testid=sale-checkout-keypad-1]',
    close: '[data-testid=sale-checkout-close]',
  },
  {
    name: 'staff',
    modal: (page) => page.locator('ion-modal[data-testid=pos-staff]'),
    open: (page) => shown(page).locator('[data-testid=pos-staff-chip]').click(),
    parts: { '✕': '[data-testid=pos-staff-close]', '«Me»': '[data-testid=pos-staff-me]' },
    loaded: '[data-testid=pos-staff-empty], .pos-staff__list',
    close: '[data-testid=pos-staff-close]',
  },
  {
    name: 'prebill',
    modal: (page) => page.locator('ion-modal[data-testid=pos-prebill]'),
    open: (page) => shown(page).locator('[data-testid=pos-prebill]').click(),
    parts: { '✕': '[data-testid=pos-prebill-close]', 'print button': '[data-testid=pos-prebill-print]' },
    loaded: '[data-testid=pos-prebill-paper]',
    close: '[data-testid=pos-prebill-close]',
  },
];

let dish: Product;

test.beforeAll(async ({ browser }) => {
  dish = await dishForTheTill(browser, 'SHEETFIT', RUN);
});

test.afterAll(() => cleanTill());

/** The interface size of «My profile» as the shell paints it: a zoom on <html>. */
async function interfaceSize(page: Page, percent: number): Promise<void> {
  await page.evaluate((zoom) => {
    document.documentElement.style.zoom = `${zoom}%`;
  }, percent);
}

/** Where `sheet` sits on the page once its content has loaded and nothing moves. */
async function fitOf(page: Page, sheet: Sheet): Promise<WindowFit> {
  const modal = sheet.modal(page);
  for (const selector of [...Object.values(sheet.parts), sheet.loaded]) await expect(modal.locator(selector).first()).toBeVisible();
  await untilStill(page, `the ${sheet.name} sheet still moving`);
  return windowFit(modal, sheet.parts);
}

async function closed(page: Page, sheet: Sheet): Promise<void> {
  await page.setViewportSize({ width: CHROME_LANDSCAPE.width, height: CHROME_LANDSCAPE.withoutBar });
  await sheet.modal(page).locator(sheet.close).click();
  await expect(sheet.modal(page)).toBeHidden();
}

for (const till of TILL_LANGUAGES) {
  test(`SALE-F01, F16, F21 (${till.name}): the till's sheets fit a low screen with their ✕ and their buttons on view`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ baseURL: A, locale: till.locale, viewport: { width: CHROME_LANDSCAPE.width, height: CHROME_LANDSCAPE.withoutBar } });
    const page = await context.newPage();
    await tillIn(page, context, till.lang);
    await shown(page).locator(`[data-testid=pos-product-${dish.id}]`).click();

    for (const sheet of SHEETS) {
      const onView = Object.keys(sheet.parts);
      const name = `SALE-SHEET-FIT-${sheet.name}-${till.lang}`;
      const measure = () => fitOf(page, sheet);
      await page.setViewportSize({ width: CHROME_LANDSCAPE.width, height: CHROME_LANDSCAPE.withoutBar });
      await sheet.open(page);

      const bar = await underAddressBar(page);
      const underBar = await measure();
      expect(underBar.screen, 'the page is as tall as the screen under the address bar').toBe(CHROME_LANDSCAPE.page);
      expectWindowOnScreen(underBar, onView, `(${sheet.name}) under the address bar`);
      await capture(page, `${name}-1280x665-chrome`);
      await bar.evaluate((style) => (style as Element).remove());

      await page.setViewportSize({ width: CHROME_LANDSCAPE.width, height: CHROME_LANDSCAPE.page });
      await interfaceSize(page, LARGEST_INTERFACE);
      expectWindowOnScreen(await measure(), onView, `(${sheet.name}) with the interface at ${LARGEST_INTERFACE} %`);
      await capture(page, `${name}-1280x665-zoom${LARGEST_INTERFACE}`);
      await interfaceSize(page, 100);

      await expectWindowFitsAt(page, { sizes: FIT_SIZES, measure, onView, name });
      await closed(page, sheet);
    }
    await context.close();
  });
}
