// flow: RESERVATION-F06, PRINTING-F03, BASE-F64 — hub#4965: on a phone with «Interface size» of My profile at 110 % or
// 120 %, the page keeps the screen's width divided by the zoom (about 312 px of a 375 px phone at 120 %), while a rule by
// the screen's width (`@media`) still sees 375. «New reservation» gave the day half a row there, and it read «27/12/202»
// with «Duración (min)» ending in «…»; «New printer» cut «Dirección IP o nombre» beside its port. Both windows read every
// text whole there, as at 100 % and at the fleet's three sizes, in Roboto as an Android phone draws them, with a
// screenshot at each. Nothing is saved: the windows are closed with Cancel.
import { expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { signedInSpanish } from './login';
import { shown } from './page-on-view';
import { interfaceSize } from './screen';
import { settled } from './still';
import { inRoboto } from './one-font';
import { cutTexts } from './text-cut';
import { WINDOW } from './text-fits-windows';

appsOnForTheFile(['reservation', 'printing']);

interface Size {
  label: string;
  width: number;
  height: number;
  zoom: number;
}

const SIZES: readonly Size[] = [
  { label: '375x812-120', width: 375, height: 812, zoom: 120 },
  { label: '360x800-120', width: 360, height: 800, zoom: 120 },
  { label: '360x780-110', width: 360, height: 780, zoom: 110 },
  { label: '412x915-120', width: 412, height: 915, zoom: 120 },
  { label: '375x667', width: 375, height: 667, zoom: 100 },
  { label: '820x1180', width: 820, height: 1180, zoom: 100 },
  { label: '1440x900', width: 1440, height: 900, zoom: 100 },
];

const WINDOWS = [
  { flow: 'RESERVATION-F06', path: '/reservation/reservations', add: 'reservation-list-add', form: 'reservation-form', field: 'reservation-form-date' },
  { flow: 'PRINTING-F03', path: '/printing/printers', add: 'printing-printers-add', form: 'printing-printer', field: 'printing-printer-address' },
] as const;

/** The window of `window`'s «+» open on its screen, at `size`, still: the zoom is painted as «My profile» paints it. */
async function opened(page: Page, window: (typeof WINDOWS)[number], size: Size): Promise<void> {
  await openWhenFree(page, window.path);
  expect(await inRoboto(page), `${window.path} drawn in Roboto`).toBe(true);
  await interfaceSize(page, size.zoom);
  await shown(page).locator(`[data-testid=${window.add}]`).click();
  const form = page.locator(`${WINDOW}[data-testid=${window.form}]`);
  await expect(form.locator(`[data-testid=${window.field}]`)).toBeVisible();
  await settled(page);
}

for (const size of SIZES) {
  test(`At ${size.label}, «New reservation» and «New printer» read every text whole, the day with its year`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, { width: size.width, height: size.height }, '/');
    try {
      for (const window of WINDOWS) {
        await opened(page, window, size);
        const cuts = await cutTexts(page, '', WINDOW);
        await capture(page, `APP-${window.flow}-interface-size-${size.label}`);
        expect(cuts, `${window.form} at ${size.label}`).toEqual([]);
        await page.locator(`[data-testid=${window.form}-cancel]`).click();
        await expect(page.locator(WINDOW)).toHaveCount(0);
      }
    } finally {
      await context.close();
    }
  });
}
