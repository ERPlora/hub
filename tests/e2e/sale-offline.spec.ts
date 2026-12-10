// flow: SALE-F01, SALE-F06, SALE-F11, SALE-F20 — the till when the tablet loses its network, in Spanish, with a dish on
// the check. hub#2751: the till said nothing, and a tap on a product said its options could not be read; now it keeps the
// check and says «Reconectando…» above its grid, at 375×667, 820×1180 and 1440×900 with nothing past the right edge, a tap
// on the dish says the connection is missing and adds nothing, and with the network back the band goes and the check is
// still there. hub#3352: a card charge that reached the server and recorded the sale, with the network gone before its
// answer, made the sheet say «La cuenta ha cambiado mientras se cobraba… No se ha cobrado ni cambiado nada» once the
// network returned; now it says it could not confirm the charge (captured at the three sizes and the tablet in landscape)
// and, with the network back, closes as a charge with that one sale, never saying that nothing was charged. What a run
// creates, the product `E2E-OFFLINE-<run>` and its checks and sales, is deleted after it.
import { type Browser, expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import type { Product } from './inventory-helpers';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { checkWithDish, cleanTill, dishForTheTill, linesOf, saleByKey, stamp } from './sale-helpers';
import { capturedAtEachSize, CHROME_LANDSCAPE, THREE_SIZES } from './screen';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const KEY = 'FIX-HUB-2751-SALE-OFFLINE';
const LOST_KEY = 'FIX-HUB-3352-CHARGE-LOST-ANSWER';
const RUN = stamp();
const NO_CONNECTION = 'No se pudo conectar con el servidor. Revisa tu conexión y vuelve a intentarlo en unos segundos.';
const UNKNOWN = 'No hemos podido confirmar si el cobro se completó. Compruébalo en Ventas antes de volver a cobrar.';
const NOTHING_CHARGED = 'No se ha cobrado ni cambiado nada';
/** The live connection notices a lost network at once, or at the latest when 45 s pass without a frame; once it is back,
 *  its next attempt comes within the backoff's cap (30 s). */
const NOTICED_MS = 60_000;

let dish: Product;

test.beforeAll(async ({ browser }) => {
  dish = await dishForTheTill(browser, 'OFFLINE', RUN);
});

test.afterAll(cleanTill);

/** A desk-sized page whose till, in Spanish, has the dish on a check of its own. */
async function spanishTillWithDish(browser: Browser) {
  const context = await browser.newContext({ baseURL: A, locale: 'es-ES', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await checkWithDish(page, context, 'es', dish);
  await saveSessionForTheSweep(context);
  return { context, page };
}

test('SALE-F01: offline, the till says «Reconectando…» and a tap on a product says the connection is missing', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await spanishTillWithDish(browser);
  try {
    const band = shown(page).locator('[data-testid=pos-reconnecting]');
    const total = shown(page).locator('[data-testid=pos-total]');
    await expect(total).toContainText('7,00');
    await expect(band).toHaveCount(0);

    await context.setOffline(true);
    await expect(band).toHaveText('Reconectando…', { timeout: NOTICED_MS });
    await expect(linesOf(page, dish), 'the check stays as it was').toHaveCount(1);
    await expect(total, 'and so does its total').toContainText('7,00');
    await capturedAtEachSize(page, KEY, 'pos-reconnecting');

    await shown(page).locator(`[data-testid=pos-product-${dish.id}]`).click();
    await expect(toastSaying(page, NO_CONNECTION)).toBeVisible();
    await expect(toastSaying(page, 'suplementos'), 'never the options').toHaveCount(0);
    await expect(linesOf(page, dish), 'nothing is added').toHaveCount(1);

    await context.setOffline(false);
    await expect(band, 'the band goes once the connection is back').toHaveCount(0, { timeout: NOTICED_MS });
    await expect(linesOf(page, dish)).toHaveCount(1);
  } finally {
    await context.close();
  }
});

test('SALE-F06: recorded as the network went, the card charge closes as a charge when the network is back', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await spanishTillWithDish(browser);
  try {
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
      await capture(page, `${LOST_KEY}-${size.width}x${size.height}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.unroute('**/api/sale/sales');
    await context.setOffline(false);

    await expect(sheet, 'it closes as a charge').toBeHidden({ timeout: NOTICED_MS });
    expect(await saidNothingCharged(), 'nor once the network is back').toBe(false);
    const sale = await saleByKey(context, keys[0]);
    expect(sale, 'the sale the server recorded').not.toBeNull();
    expect([sale!.total, sale!.payments.map((payment) => payment.method_type)]).toEqual([700, ['card']]);
    await capture(page, `${LOST_KEY}-after-1440x900`);
  } finally {
    await context.close();
  }
});
