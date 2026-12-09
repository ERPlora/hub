// flow: SALE-F06 — hub#3352: on a tablet whose network went at the very tap on «Cobrar … con tarjeta», the sale was
// recorded but its answer never came back, and once the network returned the sheet said «La cuenta ha cambiado mientras
// se cobraba… No se ha cobrado ni cambiado nada» though the sale was in Sales. In Spanish, the card charge reaches the
// server and records the sale, then the network goes before its answer: the sheet says it could not confirm the charge
// (captured at 375×667, 820×1180, 1440×900 and the tablet in landscape). With the network back the sheet closes as a
// charge, never saying that nothing was charged, and the check has that one sale. What a run creates is deleted after it.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import type { Product } from './inventory-helpers';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { checkWithDish, cleanTill, dishForTheTill, saleByKey, stamp } from './sale-helpers';
import { CHROME_LANDSCAPE, THREE_SIZES } from './screen';
import { A } from './stack';

const KEY = 'FIX-HUB-3352-CHARGE-LOST-ANSWER';
const RUN = stamp();
const UNKNOWN = 'No hemos podido confirmar si el cobro se completó. Compruébalo en Ventas antes de volver a cobrar.';
const NOTHING_CHARGED = 'No se ha cobrado ni cambiado nada';
/** The live connection notices a lost network at once, or at the latest when 45 s pass without a frame; once it is back,
 *  its next attempt comes within the backoff's cap (30 s). */
const NOTICED_MS = 60_000;

let dish: Product;

test.beforeAll(async ({ browser }) => {
  dish = await dishForTheTill(browser, 'LOSTANSWER', RUN);
});

test.afterAll(cleanTill);

test('SALE-F06: recorded as the network went, the card charge closes as a charge when the network is back', async ({ browser }) => {
  test.setTimeout(240_000);
  const context = await browser.newContext({ baseURL: A, locale: 'es-ES', viewport: { width: 1440, height: 900 } });
  try {
    const page = await context.newPage();
    await checkWithDish(page, context, 'es', dish);
    await saveSessionForTheSweep(context);
    const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
    const card = methods.data.rows.find((row) => row.type === 'card');
    expect(card, 'the business charges by card').toBeDefined();
    await shown(page).locator('[data-testid=pos-charge]').click();
    const sheet = page.locator('[data-testid=sale-checkout-modal]');
    await sheet.locator(`[data-testid=sale-checkout-method-${card!.id}]`).click();
    // From here on, whatever the page says is watched: «nothing was charged» must never show.
    await page.evaluate((words) => {
      const seen = window as unknown as { saidNothingCharged?: boolean };
      new MutationObserver(() => {
        if (document.body.innerText.includes(words)) seen.saidNothingCharged = true;
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }, NOTHING_CHARGED);
    const saidNothingCharged = () => page.evaluate(() => (window as unknown as { saidNothingCharged?: boolean }).saidNothingCharged ?? false);

    // The charge reaches the server, which records the sale; the network goes before its answer comes back.
    const keys: string[] = [];
    await page.route('**/api/sale/sales', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      keys.push((route.request().postDataJSON() as { idempotency_key: string }).idempotency_key);
      await route.fetch();
      await context.setOffline(true);
      await route.abort('internetdisconnected');
    });
    await sheet.locator('[data-testid=sale-checkout-confirm]').click();
    await expect(sheet.locator('[data-testid=sale-checkout-error]')).toHaveText(UNKNOWN);
    await expect(page.locator('[data-testid=pos-reconnecting]'), 'the live connection noticed').toBeAttached({ timeout: NOTICED_MS });
    expect(keys, 'one charge was sent').toHaveLength(1);
    expect(await saidNothingCharged(), 'offline, it never says nothing was charged').toBe(false);

    for (const size of [...THREE_SIZES, { width: CHROME_LANDSCAPE.width, height: CHROME_LANDSCAPE.withoutBar }]) {
      await page.setViewportSize(size);
      await expect(sheet.locator('[data-testid=sale-checkout-error]')).toBeInViewport();
      expect(await horizontalOverflow(page), `${size.width}x${size.height}`).toBe(0);
      await capture(page, `${KEY}-${size.width}x${size.height}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.unroute('**/api/sale/sales');
    await context.setOffline(false);

    await expect(sheet, 'it closes as a charge').toBeHidden({ timeout: NOTICED_MS });
    expect(await saidNothingCharged(), 'nor once the network is back').toBe(false);
    const sale = await saleByKey(context, keys[0]);
    expect(sale, 'the sale the server recorded').not.toBeNull();
    expect([sale!.total, sale!.payments.map((payment) => payment.method_type)]).toEqual([700, ['card']]);
    await capture(page, `${KEY}-after-1440x900`);
  } finally {
    await context.close();
  }
});
