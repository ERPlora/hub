// flow: BASE-F05 — «My apps» opened on the first page of a visit, three apps chosen from it and the browser's Back twice
// (hub#4859). Opening «My apps» there gives the page a step of its own in the history (`back-step.ts`); Ionic's router
// did not count it, so after the second Back it still took the screen left behind for the one on view, did not let it
// go, and the app chosen next from «My apps» changed the address while the screen under it stayed on view.
import { expect, type Page, test } from '@playwright/test';

import { browserBack, firstPage, onComputerAndPhone } from './browser-back-helpers';
import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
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

/** The pages the outlet keeps on view: one, the screen in front of the person. */
const pagesShown = (page: Page) => page.locator('ion-router-outlet > .ion-page:not(.ion-page-hidden)');

/** `screen` is the one on view: its address, the only page the outlet shows, painted. */
async function onView(page: Page, screen: Screen): Promise<void> {
  await expect(page).toHaveURL(`${A}${screen.path}`);
  await expect(pagesShown(page)).toHaveCount(1);
  await expect(page.locator('ion-router-outlet > .ion-page.ion-page-invisible')).toHaveCount(0);
  await expect(shown(page).locator(screen.mark).first()).toBeVisible();
  await untilStill(page);
}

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
    await login(page, A, '/');
    await saveSessionForTheSweep(page.context());
    await firstPage(page, `${A}/`);
    await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
    await untilStill(page);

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
