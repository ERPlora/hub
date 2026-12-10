// flow: SALE-F10
// hub#2009: a product sold by weight takes a typed quantity with up to three decimals, and its line's quantity field
// shows it whole next to its unit («0,532 kg»). The field was a fixed 2.3rem and cut the last digit («0,53» with half
// a «2» under «kg»), the only place the line shows the weight. In Spanish, on a desktop, a tablet standing up and a
// phone; a one-figure quantity keeps the old 2.3rem, the field's tap target. hub#2010: a weight finer than the step of
// its unit («1,2505», where the kilo steps by the gram) was dropped in silence; the till says why, in the server's words,
// and the line keeps its weight. What a run creates, its product `E2E-WEIGHT-<run>` and its check, is deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { createProduct, type Product } from './inventory-helpers';
import { cleanTill, drawerOff, openTillCart, stamp, tillIn, tillIsPhone } from './sale-helpers';
import { dismissToasts, toastSaying } from './toast-helpers';

const KEY = 'FIX-HUB-2009-WEIGHT-QTY';
const RUN = stamp();
const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
] as const;
/** What is typed, what the field then holds and what the line charges at 24,00 € the kilo. */
const WEIGHTS = [
  { typed: '0,532', shown: '0,532', amount: /12,77\s€/ },
  { typed: '12,345', shown: '12,345', amount: /296,28\s€/ },
] as const;
const OFF_STEP = 'La cantidad no encaja con el escalón del producto (0,001 kg).';

let product: Product;
let context: BrowserContext;
let page: Page;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const setup = await browser.newContext({ baseURL: A });
  const setupPage = await setup.newPage();
  await login(setupPage, A, '/sale/pos');
  // Cash without a cash session: the drawer's lock is sale-cash-gate.spec.ts's.
  await drawerOff(setup);
  product = await createProduct(setup, {
    name: `E2E Prawns ${RUN}`,
    sku: `E2E-WEIGHT-${RUN}`,
    price: 2400,
    unit: 'kg',
    pricing_unit: 'kg',
  });
  await setup.close();
  context = await browser.newContext({ baseURL: A, locale: 'es-ES', viewport: SIZES[0] });
  page = await context.newPage();
  await tillIn(page, context, 'es');
  await saveSessionForTheSweep(context);
  await shown(page).locator(`[data-testid=pos-product-${product.id}]`).click();
  await expect(line()).toBeAttached();
});

test.afterAll(async () => {
  await context?.close();
  cleanTill();
});

const line = (): Locator => shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: product.name }).first();

/** `typed` into the line's field and confirmed. On a phone the line scrolls under «Send order»: brought into view. */
async function confirm(typed: string): Promise<Locator> {
  await openTillCart(page);
  const field = line().locator('[data-testid=pos-qty-field]');
  await field.scrollIntoViewIfNeeded();
  await field.fill(typed);
  await field.press('Enter');
  return field;
}

/** The quantity typed and confirmed, once the server has valued it and the check's total too (a dash while its
 *  preview is on its way). */
async function weigh(weight: (typeof WEIGHTS)[number]): Promise<void> {
  const field = await confirm(weight.typed);
  await expect(line()).toContainText(weight.amount);
  await expect(field).toHaveValue(weight.shown);
  await expect(shown(page).locator('[data-testid=pos-total]')).toHaveText(weight.amount);
  await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
}

/** The field's figure whole inside it, the unit after it, and the selector inside its line. */
async function quantityReadsWhole(weight: (typeof WEIGHTS)[number], where: string): Promise<void> {
  const fit = await line().evaluate((row) => {
    const field = row.querySelector('[data-testid=pos-qty-field]') as HTMLInputElement;
    const unit = row.querySelector('[data-testid=pos-qty-unit]') as HTMLElement;
    const stepper = field.parentElement as HTMLElement;
    const label = row.querySelector('.pos-line__label') as HTMLElement;
    const box = (el: Element) => el.getBoundingClientRect();
    return {
      value: field.value,
      content: field.scrollWidth,
      room: field.clientWidth,
      fieldRight: box(field).right,
      unitLeft: box(unit).left,
      unitText: unit.textContent?.trim(),
      stepperRight: box(stepper).right,
      lineRight: box(row).right,
      labelWidth: box(label).width,
    };
  });
  expect(fit.value, `the field at ${where}`).toBe(weight.shown);
  expect(fit.content, `«${weight.shown}» whole inside its field at ${where}`).toBeLessThanOrEqual(fit.room);
  expect(fit.unitText, `the unit at ${where}`).toBe('kg');
  expect(fit.unitLeft, `the unit after the figure at ${where}`).toBeGreaterThanOrEqual(fit.fieldRight - 0.5);
  expect(fit.stepperRight, `the selector inside its line at ${where}`).toBeLessThanOrEqual(fit.lineRight + 0.5);
  expect(fit.labelWidth, `the product's name keeps its room at ${where}`).toBeGreaterThan(40);
}

test('SALE-F10: a one-figure quantity keeps the field as wide as it always was', async () => {
  const field = line().locator('[data-testid=pos-qty-field]');
  await expect(field).toHaveValue('1');
  const rem = await field.evaluate(
    (el) => el.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  );
  expect(rem, 'the width of the field holding «1», in rem').toBeCloseTo(2.3, 1);
});

for (const weight of WEIGHTS) {
  test(`SALE-F10: «${weight.typed} kg» reads whole in its line on a desktop, a tablet and a phone`, async () => {
    for (const size of SIZES) {
      const where = `${size.label} with ${weight.typed}`;
      await page.setViewportSize({ width: size.width, height: size.height });
      await tillIsPhone(page);
      await weigh(weight);
      await quantityReadsWhole(weight, where);
      await capture(page, `${KEY}-${weight.shown.replace(',', '_')}-${size.label}`);
      await closeCartOnPhone();
    }
  });
}

test('SALE-F10: «1,2505 kg» says why and the line keeps its weight, on a desktop, a tablet and a phone', async () => {
  const [kept] = WEIGHTS;
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await tillIsPhone(page);
    await weigh(kept);
    const field = await confirm('1,2505');
    await expect(toastSaying(page, OFF_STEP)).toBeVisible();
    await expect(field).toHaveValue(kept.shown);
    await expect(line()).toContainText(kept.amount);
    await expect(shown(page).locator('[data-testid=pos-total]')).toHaveText(kept.amount);
    await field.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await capture(page, `FIX-HUB-2010-WEIGHT-OFF-STEP-${size.label}`);
    await dismissToasts(page);
    await closeCartOnPhone();
  }
});

// hub#3499: Android's app shrinks the window for the system keyboard. On an 11" tablet on its side, 761 px tall, a tap on
// the quantity left 393, as low as a phone on its side: the till became a phone's, hid the check and closed the keyboard.
const TABLET_ON_ITS_SIDE = { width: 1280, height: 761 } as const;
const KEYBOARD_UP = { width: 1280, height: 393 } as const;

/** Two frames: what the window's new size changes in the page has been laid out. */
const framesLater = (): Promise<void> =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

test('SALE-F10: on a tablet on its side, the keyboard brought up by the quantity leaves the check in its column', async () => {
  await page.setViewportSize(TABLET_ON_ITS_SIDE);
  expect(await tillIsPhone(page), 'a tablet on its side, in two columns').toBe(false);
  const till = shown(page).locator('[data-testid=pos-till]');
  const field = line().locator('[data-testid=pos-qty-field]');
  await field.click();
  await page.setViewportSize(KEYBOARD_UP);
  await framesLater();
  await expect(field).toBeFocused();
  await expect(till).not.toHaveClass(/pos-till--phone/);
  // Android scrolls the field in focus into view above the keyboard; here, by hand. It fits whole in the check's lines.
  await field.evaluate((el) => el.scrollIntoView({ block: 'nearest' }));
  const [shownField, lines] = await field.evaluate((el) =>
    [el, el.closest('.pos-cart__scroll') as Element].map((box) => box.getBoundingClientRect().toJSON() as DOMRect),
  );
  expect(shownField.top, 'the field under the top of the lines of the check').toBeGreaterThanOrEqual(lines.top - 0.5);
  expect(shownField.bottom, 'the field over the foot of the check').toBeLessThanOrEqual(lines.bottom + 0.5);
  await capture(page, `FIX-HUB-3499-KEYBOARD-UP-${KEYBOARD_UP.width}x${KEYBOARD_UP.height}`);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('0,5');
  await page.keyboard.press('Enter');
  await page.setViewportSize(TABLET_ON_ITS_SIDE);
  await expect(line()).toContainText(/12,00\s€/);
  await expect(field).toHaveValue('0,5');
  // The same low window with nothing to type into is a phone on its side, or a window as low: the till is a phone's.
  await page.setViewportSize(KEYBOARD_UP);
  expect(await tillIsPhone(page), 'a window as low with no field in focus').toBe(true);
});

/** On a phone the check is a drawer over the catalogue: closed, so the next size starts from the catalogue. */
async function closeCartOnPhone(): Promise<void> {
  if (!(await tillIsPhone(page))) return;
  await shown(page).locator('[data-testid=pos-cart-close]').click();
  await expect(shown(page).locator('[data-testid=pos-cart-drawer]')).toBeHidden();
}
