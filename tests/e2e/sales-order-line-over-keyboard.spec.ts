// The line being changed in an order while the on-screen keyboard is up, on an Android phone upright (384 × 779, of which
// the keyboard of figures leaves 405), as the owner of `a`, in Spanish: with a finger on its boxes or on its «Discount
// (%)», the line's name, the box and the reason of a refused discount read whole, with one line and with many, also at
// the largest interface size; and so do
// the note and, in «Pesar», the product being weighed. A refused discount reads whole on a tablet on its side too. With no keyboard the total and the buttons stay in view. Every row
// carries the run's tag; the orders go away after the file.
// flow: SALES_ORDER-F04 SALES_ORDER-F06
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { keyboardDown, keyboardUp, withIphoneKeyboard } from './ios-keyboard';
import { saveSessionForTheSweep } from './login';
import { focusedAndRing } from './page-on-view';
import { psql } from './psql';
import { signInOwner } from './reports-local-auth';
import { cleanSalesOrders, deliverWindow, hook, made, orderPanel, pickBar, searchTheRun, type Shop, shopFor, snapOrder, typeBoxesOf } from './sales-order-helpers';
import { ANDROID_CHROME, LARGEST_INTERFACE, rememberInterfaceSize } from './screen';
import { A } from './stack';
import { settled } from './still';

const PHONE = { width: 384, height: 779 } as const;
const LOW_PHONE = { width: 375, height: 667 } as const;
const KEYBOARD = PHONE.height - 405;

/** Screens where the figures and the buttons do not scroll with the lines: how much of each the keyboard leaves, the
 *  interface size, and where the order is. */
const ROOMIER = [
  { width: 1180, height: 820, left: 400, scale: 100, where: 'beside the products on a tablet' },
  { width: 1280, height: 800, left: 400, scale: 100, where: 'beside the products on a tablet' },
  { width: 1180, height: 820, left: 400, scale: 110, where: 'in a window on a tablet' },
  { width: 1280, height: 800, left: 400, scale: LARGEST_INTERFACE, where: 'in a window on a tablet' },
  { width: 412, height: 915, left: 579, scale: 100, where: 'in a tall phone' },
] as const;

/** What the codes of the products that make an order long begin with. */
const DRINKS = 'E2E-KEYBOARD';

test.describe.configure({ timeout: 240_000 });
test.afterAll(() => {
  cleanSalesOrders();
  // The catalog opens on its first products by name: left there, these would push the next spec's out of it.
  psql(`delete from inventory_stockmovement where product_id in (select id from inventory_product where sku like '${DRINKS}-%')`);
  psql(`delete from inventory_product where sku like '${DRINKS}-%'`);
});

/** An order with boxes of `count` products by the case, or of the loin sold by weight, on screen; the ids of its lines. */
async function orderOf(browser: Browser, count: number | 'loin', scale: number, viewport: { width: number; height: number } = PHONE): Promise<{ page: Page; ids: string[] }> {
  const context = await browser.newContext({ viewport, hasTouch: true, userAgent: ANDROID_CHROME, locale: 'es-ES' });
  await withIphoneKeyboard(context);
  await signInOwner(context, 'es');
  const page = await context.newPage();
  await page.goto(`${A}/sales_order/new`);
  await saveSessionForTheSweep(context);
  const shop: Shop = await shopFor(context, `k${Date.now().toString(36).slice(-5)}`);
  const ids = [count === 'loin' ? shop.loin.id : shop.beer.id];
  for (let n = 1; n < Number(count); n++) {
    const name = `e2e Refresco de naranja caja ${n} ${shop.tag}`;
    const sku = `${DRINKS}-${shop.tag}-${n}`.toUpperCase();
    ids.push((await made(context, '/inventory/products', { name, sku, price: 1200 + n, tax_category_key: 'product.generic', initial_stock: '50' })).id);
  }
  await rememberInterfaceSize(page, scale);
  await page.goto(`${A}/sales_order/new`);
  await pickBar(page, shop);
  await searchTheRun(page, shop);
  for (const id of ids) await typeBoxesOf(page, id, 2);
  return { page, ids };
}

/** How many px of `part` cannot be seen: over or under what scrolls it, or behind the keyboard. */
const hidden = (part: Locator): Promise<number> =>
  part.evaluate((el) => {
    const view = window.visualViewport!;
    const { top, bottom } = el.getBoundingClientRect();
    let [from, to] = [view.offsetTop, view.offsetTop + view.height];
    for (let box = el.parentElement; box; box = box.parentElement) {
      if (getComputedStyle(box).overflowY === 'visible') continue;
      const edge = box.getBoundingClientRect();
      [from, to] = [Math.max(from, edge.top), Math.min(to, edge.bottom)];
    }
    return Math.max(0, Math.round(from - top), Math.round(bottom - to));
  });

/** With the keyboard up, the order scrolled by hand until `field` is the first thing in view, and a finger on it from
 *  another field. */
async function tappedAtTheTop(page: Page, field: Locator): Promise<void> {
  await field.evaluate((el) => {
    (el as HTMLInputElement).blur();
    const panel = el.closest('.order-panel')!;
    panel.scrollBy(0, (el.closest('ion-input') ?? el).getBoundingClientRect().top - panel.getBoundingClientRect().top);
  });
  await field.tap();
  await settled(page);
}

async function expectWhole(parts: Record<string, Locator>, where: string): Promise<void> {
  for (const [name, part] of Object.entries(parts)) expect.soft(await hidden(part), `px of ${name} out of view, ${where}`).toBe(0);
}

for (const scale of [100, LARGEST_INTERFACE]) {
  for (const count of [1, 6]) {
    test(`the line being changed reads whole over the keyboard, with ${count} in the order, at ${scale} %`, async ({ browser }) => {
      const { page, ids } = await orderOf(browser, count, scale);
      const panel = await orderPanel(page);
      await expect.poll(() => focusedAndRing(page)).toBe('sales-order-lines none');
      const foot = { 'the total': hook(panel, 'sales-order-breakdown-row').last(), '«Save»': hook(panel, 'sales-order-save') };
      for (const size of [LOW_PHONE, PHONE]) {
        await page.setViewportSize(size);
        await settled(page);
        await expectWhole(foot, `with no keyboard at ${size.width}x${size.height}`);
      }

      for (const id of new Set([ids[0], ids.at(-1)!])) {
        const line = hook(panel, `sales-order-line-${id}`);
        const name = line.locator('.order-lines__name');
        const boxes = hook(line, `sales-order-line-${id}-quantity-field`);
        await boxes.scrollIntoViewIfNeeded();
        await boxes.tap();
        await keyboardUp(page, KEYBOARD);
        await settled(page);
        await expect(boxes).toBeFocused();
        await expectWhole({ 'the name': name, 'the boxes': boxes }, 'the boxes tapped');
        if (id === ids[0]) await snapOrder(page, `F04-keyboard-boxes-${count}-${scale}`);
        await tappedAtTheTop(page, boxes);
        await expectWhole({ 'the name': name, 'the boxes': boxes }, 'the boxes tapped at the top');
        await keyboardDown(page);
        await settled(page);
        await expectWhole(foot, 'the keyboard gone, the cursor still in the boxes');

        await hook(line, `sales-order-line-${id}-discount`).tap();
        const discount = hook(line, `sales-order-line-${id}-discount-field`);
        await discount.locator('input').scrollIntoViewIfNeeded();
        await discount.locator('input').tap();
        await keyboardUp(page, KEYBOARD);
        await settled(page);
        await page.keyboard.type('105');
        await expect(discount.locator('.error-text')).toHaveText('Escribe un descuento de 0 a 100, con dos decimales como mucho');
        await settled(page);
        const refused = { 'the name': name, 'the discount': discount.locator('input'), 'the reason': discount.locator('.error-text') };
        await expectWhole(refused, 'the discount refused');
        if (id === ids[0]) await snapOrder(page, `F04-keyboard-discount-${count}-${scale}`);
        await tappedAtTheTop(page, discount.locator('input'));
        await expectWhole(refused, 'the refused discount tapped at the top');
        await discount.locator('input').fill('5');
        await keyboardDown(page);
        await settled(page);
      }

      const note = hook(panel, 'sales-order-note');
      await note.scrollIntoViewIfNeeded();
      await note.locator('textarea').tap();
      await keyboardUp(page, KEYBOARD);
      await settled(page);
      await expectWhole({ 'the note': note }, 'the note tapped');
      const [noteBox, firstFigure] = await Promise.all([note.boundingBox(), hook(panel, 'sales-order-breakdown-row').first().boundingBox()]);
      expect(firstFigure!.y, 'the figures go after the note, not over it').toBeGreaterThanOrEqual(noteBox!.y + noteBox!.height);
      await page.context().close();
    });
  }

  test(`the product being weighed reads whole over the keyboard, with its kilos missing, at ${scale} %`, async ({ browser }) => {
    const { page, ids } = await orderOf(browser, 'loin', scale);
    await hook(await orderPanel(page), 'sales-order-deliver').tap();
    const weigh = deliverWindow(page);
    await settled(page);
    await hook(weigh, 'sales-order-deliver-modal-submit').tap();
    const kilos = hook(weigh, `sales-order-weigh-${ids[0]}-kilos`);
    await expect(kilos.locator('.error-text')).toHaveText('Escribe los kilos');
    await kilos.locator('input').tap();
    await keyboardUp(page, KEYBOARD);
    await settled(page);
    await expectWhole({ 'the name': hook(weigh, `sales-order-weigh-${ids[0]}`).locator('.deliver-modal__name'), 'the kilos': kilos }, 'the kilos tapped');
    await snapOrder(page, `F06-keyboard-kilos-${scale}`);
    await page.context().close();
  });
}

for (const { width, height, left, scale, where } of ROOMIER) {
  test(`a refused discount reads whole over the keyboard ${where}, ${width}x${height} at ${scale} %`, async ({ browser }) => {
    const { page, ids } = await orderOf(browser, 3, scale, { width, height });
    const panel = await orderPanel(page);
    for (const id of [ids[0], ids.at(-1)!]) {
      const line = hook(panel, `sales-order-line-${id}`);
      await hook(line, `sales-order-line-${id}-discount`).tap();
      const discount = hook(line, `sales-order-line-${id}-discount-field`);
      const [boxes, input] = [hook(line, `sales-order-line-${id}-quantity-field`), discount.locator('input')];
      await expect.poll(async () => (await boxes.boundingBox())!.y, 'with no keyboard the boxes go first').toBeLessThan((await input.boundingBox())!.y);
      await input.tap();
      await keyboardUp(page, height - left);
      await settled(page);
      await page.keyboard.type('105');
      await expect(discount.locator('.error-text')).toBeAttached();
      await settled(page);
      await expectWhole({ 'the name': line.locator('.order-lines__name'), 'the discount': input, 'the reason': discount.locator('.error-text') }, 'the discount refused');
      if (id === ids[0]) await snapOrder(page, `F04-keyboard-discount-${width}x${height}-${scale}`);
      await input.fill('5');
      await keyboardDown(page);
      await settled(page);
    }
    await page.context().close();
  });
}
