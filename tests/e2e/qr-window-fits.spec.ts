// «Share and QR» of the website on a phone: its six buttons (download, print, ticket printer, copy, PNG and SVG) are whole
// inside the window. It is the window of every QR code a business shares.
// flow: WEBSITE-F09
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { login } from './login';
import { qrWindow } from './online-order-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { inRoboto } from './one-font';
import { cutTexts } from './text-cut';

const turnedOn: string[] = [];

test.afterEach(async ({ context }) => {
  await turnOffTurnedOn(context, A, turnedOn);
  turnedOn.length = 0;
});

for (const width of [1440, 820, 375, 320]) {
  test(`WEBSITE-F09: every button of «Share and QR» is inside its window at ${width}`, async ({ page, context }) => {
    await login(page, A, '/');
    await turnOnMissing(context, A, ['website'], turnedOn);
    await page.goto(`${A}/website`);
    await page.setViewportSize({ width, height: width < 800 ? 667 : 1000 });
    expect(await inRoboto(page)).toBe(true);
    await page.getByTestId('website-share').click();
    const qr = qrWindow(page, 'website-share');
    await expect(qr.sheet).toBeVisible();
    await expect(qr.modal.locator('.ep-paper-modal__actions ion-button')).toHaveCount(6);
    await untilStill(page);
    expect(await cutTexts(page, '', 'ion-modal[data-testid=website-share-modal]')).toEqual([]);
    await capture(page, `qr-window-fits-${width}`);
  });
}
