// flow: SALE-F02, SALE-F29 — the ticket of a card sale charged after walking a few screens (hub#3756). Ionic keeps
// the Home mounted under the till opened from its tile; its widgets must let go of their live data meanwhile, or a busy
// Home and a busy till together pass the 50 subscriptions a live stream takes and the ticket cannot load. At 1280 wide,
// in Spanish: Home › Employees › Settings › Home from the side menu, the till from its tile, a dish charged by card.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import type { Product } from './inventory-helpers';
import { type LiveSub, type LiveSubscriptions, trackLiveSubscriptions } from './live-subscriptions';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { chargeByCard } from './sale-charge-helpers';
import { cleanTill, dishForTheTill, stamp } from './sale-helpers';
import { A } from './stack';
import { MAX_SUBSCRIPTIONS } from '../../packages/ui/src/sdk/subscriptions';

const RUN = stamp();
const SIZE = { width: 1280, height: 800 };

let dish: Product;

test.beforeAll(async ({ browser }) => {
  dish = await dishForTheTill(browser, 'SUBS', RUN);
});

test.afterAll(() => cleanTill());

/** What the page follows, as `op params`, in order: the same subscription reads the same. */
const followed = (subs: LiveSub[]): string[] => subs.map((sub) => `${sub.op} ${JSON.stringify(sub.params)}`).sort();

/** Waits until the page follows exactly `expected`, as the screen it went to settles and the one it left lets go. */
async function follows(subs: LiveSubscriptions, expected: string[]): Promise<void> {
  await expect.poll(() => followed(subs.current()), { timeout: 30_000 }).toEqual(expected);
}

/** The side menu's entry `name`, pressed. */
async function fromMenu(page: Page, name: string): Promise<void> {
  await page.locator('ion-menu-toggle').getByRole('link', { name, exact: true }).click();
}

test('SALE-F02 SALE-F29: after Home, Employees, Settings and Home again, the till follows only what it shows and the ticket of a card sale opens', async ({
  browser,
}) => {
  const { context, page } = await signedInSpanish(browser, SIZE, '/sale/pos');
  const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  const card = methods.data.rows.find((row) => row.type === 'card')?.id;
  expect(card, 'the business has a card payment method').toBeTruthy();
  await saveSessionForTheSweep(context);

  // What the till follows when it is the first screen of the page: the reference for the walk.
  const subs = trackLiveSubscriptions(page);
  await page.reload();
  await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });
  await expect.poll(() => subs.current().length, { timeout: 30_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(2_500);
  const tillAlone = followed(subs.current());

  await page.goto('/');
  await expect(shown(page).locator('[data-testid="home-my-apps"]')).toBeVisible();
  await fromMenu(page, 'Empleados');
  await expect(page).toHaveURL(/\/employees/);
  await fromMenu(page, 'Ajustes');
  await expect(page).toHaveURL(/\/settings/);
  await fromMenu(page, 'Inicio');
  await expect(shown(page).locator('[data-testid="home-my-apps"]')).toBeVisible();
  await shown(page).getByRole('link', { name: 'Ventas / TPV', exact: true }).click();
  await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });

  await follows(subs, tillAlone);
  expect(Math.max(...subs.sets.map((set) => set.length)), 'the most the page followed at once').toBeLessThanOrEqual(MAX_SUBSCRIPTIONS);

  await shown(page).locator(`[data-testid=pos-product-${dish.id}]`).click();
  const receipt = await chargeByCard(page, card ?? '');
  await expect(receipt).toContainText(dish.name);
  await capture(page, 'SALE-TICKET-AFTER-SCREENS-es-1280x800');
  await context.close();
});
