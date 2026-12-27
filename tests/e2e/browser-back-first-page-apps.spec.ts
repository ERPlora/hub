// flow: BASE-F05 — «My apps» opened on the first page of a visit, three apps chosen from it and the browser's Back twice
// (hub#4859). Opening «My apps» there gives the page a step of its own in the history (`back-step.ts`); Ionic's router
// did not count it, so after the second Back it still took the screen left behind for the one on view, did not let it
// go, and the app chosen next from «My apps» changed the address while the screen under it stayed on view.
import { expect, type Page, test } from '@playwright/test';

import { browserBack, homeAsFirstPage, onComputerAndPhone, screenOnView } from './browser-back-helpers';
import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { openApps, openFromMyApps } from './topbar';

appsOnForTheFile(['sale', 'table', 'reservation']);

interface Screen {
  path: string;
  /** Its name in «My apps», in English or in Spanish. */
  name: RegExp;
  /** What only that screen paints. */
  mark: string;
}

const SALE: Screen = { path: '/sale/pos', name: /^(Sales & POS|Ventas \/ TPV)$/, mark: '[data-testid=pos-till]' };
const TABLE: Screen = { path: '/table/floor-plan', name: /^(Tables|Mesas)$/, mark: '.table-floor' };
const RESERVATION: Screen = { path: '/reservation/reservations', name: /^(Reservations|Reservas)$/, mark: '[data-testid=reservation-list-empty], .data-table' };

/** `screen` is the one on view: its address, the only page the outlet shows, painted. */
const onView = (page: Page, screen: Screen) => screenOnView(page, screen.path, (on) => on.locator(screen.mark));

async function fromMyApps(page: Page, screen: Screen): Promise<void> {
  await openFromMyApps(page, screen.name);
  await onView(page, screen);
}

async function back(page: Page, to: Screen): Promise<void> {
  await browserBack(page);
  await onView(page, to);
}

onComputerAndPhone({ width: 1440, height: 900 }, { width: 375, height: 812 }, () => {
  test('after two Backs of the browser, the app chosen in «My apps» is the screen on view', async ({ page }) => {
    const size = page.viewportSize();
    await homeAsFirstPage(page);

    await fromMyApps(page, SALE);
    await fromMyApps(page, TABLE);
    await fromMyApps(page, RESERVATION);
    await back(page, TABLE);
    await back(page, SALE);

    await fromMyApps(page, TABLE);
    await capture(page, `BASE-F05-first-page-apps-${size?.width}x${size?.height}`);
    // «My apps» still answers on the screen it opened.
    await expect(await openApps(page)).toBeVisible();
  });
});
