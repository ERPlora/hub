// flow: SALE-F10, SALE-F17, SALE-F20, SALE-F21
// hub#4825: with a weight typed on a line and not saved, «1.250», which reads two ways, or «0,5325», finer than the gram
// the kilo steps by, a tap on «Charge» or «Send order» right after typing went on with the weight from before: the
// round went to the kitchen with 1 kg and the charge opened for 18,00 € instead of 22,50 €. hub#4874: «Print bill»
// handed the customer a check of 1 kg and 18,00 €, and parking the check kept 1 kg and lost what was typed. Now the till
// says that a quantity is not saved, sends nothing and opens neither the charge, the check nor the sheet to park it, and
// the figure stays typed with its words under it; a valid weight still goes on with a single tap. In Spanish, at a
// computer's, a tablet's and a phone's size, each on a check of its own. What a run creates, its product
// `E2E-UNSAVED-<run>`, its checks and their kitchen tickets, is deleted after it.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { createProduct, type Product } from './inventory-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { cleanTill, drawerOff, openTillCart, stamp, tillIn, tillIsPhone } from './sale-helpers';
import { A } from './stack';
import { dismissToasts, toastSaying } from './toast-helpers';

const KEY = 'FIX-HUB-4825';
const RUN = stamp();
const TWO_WAYS =
  'Esta cifra se puede leer de dos maneras: «1.250» tanto puede ser 1250 como 1,25. Escribe una de las dos para que no haya duda.';
const OFF_STEP = 'La cantidad no encaja con el escalón del producto (0,001 kg).';
const UNSAVED = 'Una cantidad de la cuenta no se ha guardado. Corrígela para seguir.';
const SENT = /Comanda \d+ enviada a cocina\./;
const PARKED = /^Aparcada como «.+»$/;

let cheese: Product;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const setup = await browser.newContext({ baseURL: A });
  await login(await setup.newPage(), A, '/sale/pos');
  // Cash without a cash session: the drawer's lock is sale-cash-gate.spec.ts's.
  await drawerOff(setup);
  cheese = await createProduct(setup, {
    name: `E2E Queso ${RUN}`,
    sku: `E2E-UNSAVED-${RUN}`,
    price: 1800,
    unit: 'kg',
    pricing_unit: 'kg',
  });
  await setup.close();
});

test.afterAll(cleanTill);

interface Till {
  context: BrowserContext;
  page: Page;
  line: Locator;
  field: Locator;
  sheet: Locator;
  tap: (testid: 'pos-charge' | 'pos-kitchen-send' | 'pos-prebill') => Promise<void>;
}

/** A till of its own at `size`, with a kilo of the cheese on a new check and the check in view. */
async function aKiloOnACheck(browser: Browser, size: (typeof FLEET_SIZES)[number]): Promise<Till> {
  const context = await browser.newContext({ baseURL: A, locale: 'es-ES', viewport: { width: size.width, height: size.height } });
  const page = await context.newPage();
  await tillIn(page, context, 'es');
  await tillIsPhone(page);
  await shown(page).locator(`[data-testid=pos-product-${cheese.id}]`).click();
  const line = shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: cheese.name }).first();
  await openTillCart(page);
  await expect(line).toContainText(/18,00\s€/);
  const field = line.locator('[data-testid=pos-qty-field]');
  await field.scrollIntoViewIfNeeded();
  // The tap leaves the field as a person's does: the field tells its figure, then the button hears the click.
  const tap = (testid: 'pos-charge' | 'pos-kitchen-send' | 'pos-prebill') => shown(page).locator(`[data-testid=${testid}]`).click();
  return { context, page, line, field, sheet: page.locator('[data-testid=sale-checkout-modal]'), tap };
}

/** `words` whole on screen: under the top of what scrolls in the check and above «Send order», pinned at its foot. */
async function inViewOverTheFoot(till: Till, words: Locator, what: string): Promise<void> {
  await expect(words, what).toBeInViewport();
  const [top, bottom, scrollTop, barTop] = await words.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const scroll = el.closest('.pos-cart__scroll') as Element;
    const bar = scroll.querySelector('[data-testid=pos-kitchen-send]') as Element;
    return [box.top, box.bottom, scroll.getBoundingClientRect().top, bar.getBoundingClientRect().top];
  });
  expect(top, `${what}: under the top of the check`).toBeGreaterThanOrEqual(scrollTop - 0.5);
  expect(bottom, `${what}: above «Send order»`).toBeLessThanOrEqual(barTop + 0.5);
}

/** The tap went nowhere: said at the top, nothing to the kitchen, no charge, the kilo still on the line. */
async function stoppedThere(till: Till): Promise<void> {
  await expect(toastSaying(till.page, UNSAVED)).toBeVisible();
  await expect(toastSaying(till.page, SENT)).toHaveCount(0);
  await expect(till.sheet).toBeHidden();
  await expect(till.line).toContainText(/18,00\s€/);
  await expect(till.field, 'the line is not in the kitchen: its quantity can still change').toBeEditable();
}

/** The till ready for the next try: what it said gone, and a tap on the same button no longer the repeat of the last. */
async function nextTry(page: Page): Promise<void> {
  await dismissToasts(page);
  await afterADoubleTap(page);
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;
  test(`SALE-F10, SALE-F20: a weight not saved stops «Charge» and «Send order», at ${label}`, async ({ browser }) => {
    const till = await aKiloOnACheck(browser, size);
    try {
      await till.field.fill('1.250');
      await till.tap('pos-charge');
      await stoppedThere(till);
      await expect(till.field).toHaveValue('1.250');
      const doubt = till.line.locator('[data-testid=pos-qty-doubt]');
      await expect(doubt).toHaveText(TWO_WAYS);
      await inViewOverTheFoot(till, doubt, 'the two readings');
      await capture(till.page, `${KEY}-two-ways-charge-${label}`);
      await nextTry(till.page);

      await till.tap('pos-kitchen-send');
      await stoppedThere(till);
      await nextTry(till.page);

      // Typed again as it was, the browser says no `change`: the figure is still in doubt and the till still waits.
      await till.field.fill('1.250');
      await till.tap('pos-charge');
      await stoppedThere(till);
      await expect(doubt).toHaveText(TWO_WAYS);
      await nextTry(till.page);

      await till.field.fill('0,5325');
      await till.tap('pos-charge');
      await stoppedThere(till);
      await expect(till.field).toHaveValue('0,5325');
      const refusal = till.line.locator('[data-testid=pos-qty-error]');
      await expect(refusal).toHaveText(OFF_STEP);
      await inViewOverTheFoot(till, refusal, 'the refusal');
      await capture(till.page, `${KEY}-off-step-charge-${label}`);
      await nextTry(till.page);

      await till.field.fill('1,25');
      await till.tap('pos-charge');
      await expect(till.sheet).toBeVisible();
      await expect(till.sheet.locator('[data-testid=sale-checkout-total]')).toContainText(/22,50\s€/);
      await expect(toastSaying(till.page, SENT)).toBeVisible();
      await capture(till.page, `${KEY}-valid-charge-${label}`);
    } finally {
      await till.context.close();
    }
  });
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;
  test(`SALE-F21, SALE-F17: a weight not saved stops «Print bill» and parking, at ${label}`, async ({ browser }) => {
    const till = await aKiloOnACheck(browser, size);
    const bill = till.page.locator('ion-modal[data-testid=pos-prebill]');
    const parkName = till.page.locator('input[data-testid=pos-park-name]:visible');
    /** Said at the top, nothing opened, and the kilo and the figure typed still on the line. */
    async function stoppedWith(typed: string): Promise<void> {
      await expect(toastSaying(till.page, UNSAVED)).toBeVisible();
      await expect(bill).toBeHidden();
      await expect(parkName).toHaveCount(0);
      await expect(till.line).toContainText(/18,00\s€/);
      await expect(till.field).toHaveValue(typed);
    }
    try {
      await till.field.fill('1.250');
      await till.tap('pos-prebill');
      await stoppedWith('1.250');
      await capture(till.page, `${KEY}-two-ways-prebill-${label}`);
      await dismissToasts(till.page);

      await shown(till.page).locator('[data-testid=pos-open-checks]').click();
      await shown(till.page).locator('[data-testid=pos-checks-park]').click();
      await stoppedWith('1.250');
      await dismissToasts(till.page);

      await till.field.fill('0,5325');
      await shown(till.page).locator('ion-button[data-testid=pos-park]').click();
      await stoppedWith('0,5325');
      await expect(till.line.locator('[data-testid=pos-qty-error]')).toHaveText(OFF_STEP);
      await capture(till.page, `${KEY}-off-step-park-${label}`);
      await dismissToasts(till.page);

      await till.field.fill('1,25');
      await till.tap('pos-prebill');
      await expect(bill.locator('[data-testid=pos-prebill-paper]')).toContainText(/22,50\s€/);
      await capture(till.page, `${KEY}-valid-prebill-${label}`);
      await bill.locator('[data-testid=pos-prebill-close]').click();
      await expect(bill).toBeHidden();

      await shown(till.page).locator('ion-button[data-testid=pos-park]').click();
      await till.page.locator('[data-testid=pos-park-confirm]:visible').click();
      await expect(toastSaying(till.page, PARKED)).toBeVisible();
    } finally {
      await till.context.close();
    }
  });
}
