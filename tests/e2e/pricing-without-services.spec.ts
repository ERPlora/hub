// Price Lists in a business without Services, as a restaurant is (apps/pricing/WORKBOOK.md), in Chrome against the
// real apps:
//   - PRICING-F07: «New price» asks straight for the product: no «Service» to pick, whose search could only fail;
//   - PRICING-F10: «Applies to» of «New discount rule» offers no «A service»;
// and, with Services on again, both offer it. Services goes off inside the test with the two apps that need it on
// (Online booking and Appointments), and comes back on after it, whatever happens.
import { expect, type Page, test } from '@playwright/test';

import { turnOn } from './app-commands';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { cleanPricing, dialog, newList, openDiscounts, ready, shootFlow, stamp } from './pricing-helpers';
import { A } from './stack';

const ITEMS = 'pricing-items';
const RULES = 'pricing-rules';
/** Services, after the apps that need it: turned off in this order and on again in the reverse one. */
const SERVICES_AND_ITS_USERS = ['online_booking', 'appointment', 'service'] as const;

test.beforeAll(cleanPricing);
test.afterAll(cleanPricing);

/** «+» in the prices of the list `listId`: «New price» open. */
async function newPriceForm(page: Page, listId: string): Promise<void> {
  await page.goto(`${A}/pricing/lists/${listId}`);
  await ready(page, ITEMS);
  await shown(page).locator(`[data-testid=${ITEMS}-add]`).click();
  await expect(dialog(page, 'pricing-item-form')).toContainText('New price');
}

/** What «Applies to» of «New discount rule» offers, as its popover lists it. */
async function scopesOffered(page: Page): Promise<string[]> {
  await page.goto(`${A}/pricing/lists`);
  await openDiscounts(page);
  await shown(page).locator(`[data-testid=${RULES}-add]`).click();
  await expect(dialog(page, 'pricing-rule-form')).toContainText('New discount rule');
  const popover = page.locator('ion-popover.select-popover');
  await page.locator('[data-testid=pricing-rule-form-applies_to]').click();
  await expect(popover.locator('ion-radio').first()).toBeVisible();
  const offered = (await popover.locator('ion-radio').allInnerTexts()).map((text) => text.trim());
  await page.keyboard.press('Escape');
  await expect(popover).toHaveCount(0);
  return offered;
}

test('without Services, «New price» asks for the product and a rule offers no «A service»; with it, both do', async ({ page }) => {
  // flow: PRICING-F07
  // flow: PRICING-F10
  const s = stamp();
  await login(page, A, '/pricing/lists');
  await saveSessionForTheSweep(page.context());
  const list = await newList(page, s, 'NOSERVICES');
  const context = page.context();
  const kind = page.locator('[data-testid=pricing-item-form-kind] ion-segment-button');
  try {
    for (const app of SERVICES_AND_ITS_USERS) {
      const off = await api(context, A, 'POST', '/apps/disable', { app });
      expect(off.status, `turn off ${app}: ${JSON.stringify(off.data)}`).toBe(200);
    }
    await newPriceForm(page, list.id);
    await expect(page.locator('[data-testid=pricing-item-form-article] input')).toBeVisible();
    await expect(kind).toHaveCount(0);
    await shootFlow(page, 'PRICING-F07-without-services');
    expect(await scopesOffered(page)).toEqual(['Everything', 'All products', 'All services', 'A category', 'A product']);
  } finally {
    await turnOn(context, A, ...[...SERVICES_AND_ITS_USERS].reverse());
  }
  await newPriceForm(page, list.id);
  await expect(kind).toHaveText(['Product', 'Service']);
  expect(await scopesOffered(page)).toContain('A service');
});
