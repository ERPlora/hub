// A discount rule of Price lists in an order being taken, in the three viewports (390, 834 and 1440 wide), as the owner
// of `a`, in Spanish: «buy 2, get 1» for the lager, which the bar's list has at 15,96 € the box. Six boxes take a third
// off and seven 28,57 %, as the row and the line say with the rule's name; a discount typed in the line prevails and
// emptying it gives the rule back; what the line and the total say is what is saved. Every row carries the run's tag; the
// orders and the rules go away after the file.
// flow: SALES_ORDER-F02 SALES_ORDER-F04 SALES_ORDER-F05 PRICING-F13
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanSalesOrders, hook, orderPanel, savedOrderOf, type Shop, shopFor, snapOrder } from './sales-order-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

interface Saved {
  base_amount: number;
  lines: { boxes: number; unit_price: number; discount: string; rule: string; amount: number }[];
}

test.afterAll(() => {
  cleanSalesOrders();
  psql("delete from pricing_discountrule where code like 'E2E-SO-RULE-%'");
});

/** «Buy 2, get 1» for the shop's lager; its name. */
async function threeForTwo(context: BrowserContext, shop: Shop): Promise<string> {
  const name = `e2e Compra 2, llévate 1 ${shop.tag}`;
  const rule = {
    code: `E2E-SO-RULE-${shop.tag}`.toUpperCase().slice(0, 50),
    name,
    rule_type: 'buy_x_get_y',
    buy_quantity: 2,
    get_quantity: 1,
    applies_to: 'product',
    product_id: shop.beer.id,
  };
  const made = await api(context, A, 'POST', '/pricing/rules', rule);
  expect([200, 201], JSON.stringify(made.data)).toContain(made.status);
  return name;
}

async function pickBar(page: Page, shop: Shop): Promise<void> {
  await hook(page, 'sales-order-customers-search').locator('input').fill(shop.bar.name);
  const row = shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name });
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(hook(page, 'sales-order-customer-name')).toHaveText(shop.bar.name);
  await hook(page, 'sales-order-products-tabs').locator('ion-segment-button', { hasText: 'Catálogo' }).click();
}

/** Types `boxes` of the lager in its row of the catalog: what the row says of its price and its amount. */
async function typeBoxes(page: Page, shop: Shop, boxes: number): Promise<{ price: Locator; amount: Locator }> {
  const field = hook(page, `sales-order-product-${shop.beer.id}-quantity-field`);
  await field.fill(String(boxes));
  await field.press('Enter');
  const row = hook(page, `sales-order-product-${shop.beer.id}`);
  return { price: row.locator('.product-rows__price'), amount: hook(page, `sales-order-product-${shop.beer.id}-amount`) };
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`a line takes the discount of its Price lists rule and a typed one prevails, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `rule-${width}-${Date.now().toString(36)}`);
    const rule = await threeForTwo(context, shop);
    await page.goto(`${A}/sales_order/new`);
    await pickBar(page, shop);

    await test.step('the rule follows the boxes: six pay four, seven pay five', async () => {
      const six = await typeBoxes(page, shop, 6);
      await expect(six.price).toHaveText(`15,96 € · −33,33 % · ${rule}`);
      await expect(six.amount).toHaveText('63,84 €');
      const seven = await typeBoxes(page, shop, 7);
      await expect(seven.price).toHaveText(`15,96 € · −28,57 % · ${rule}`);
      await expect(seven.amount).toHaveText('79,80 €');
      await snapOrder(page, `F02-discount-rule-${width}`);
    });

    const panel = await orderPanel(page);
    const line = hook(panel, `sales-order-line-${shop.beer.id}`);
    const discount = hook(panel, `sales-order-line-${shop.beer.id}-discount-field`);

    await test.step('a discount typed in the line prevails, and emptying it gives the rule back', async () => {
      await expect(line.locator('.order-lines__meta')).toHaveText(`15,96 € · −28,57 % · ${rule}`);
      await hook(panel, `sales-order-line-${shop.beer.id}-discount`).click();
      await expect(discount).toContainText(`Regla de descuento: ${rule}`);
      await expect(discount.locator('input')).toHaveValue('');
      await snapOrder(page, `F04-discount-rule-field-${width}`);
      await discount.locator('input').fill('5');
      await expect(line.locator('.order-lines__meta')).toHaveText('15,96 € · −5 %');
      await expect(line.locator('.order-lines__amount')).toHaveText('106,12 €');
      await discount.locator('input').fill('');
      await expect(line.locator('.order-lines__meta')).toHaveText(`15,96 € · −28,57 % · ${rule}`);
      await expect(line.locator('.order-lines__amount')).toHaveText('79,80 €');
    });

    await test.step('what the order says is what is saved', async () => {
      const subtotal = hook(panel, 'sales-order-breakdown-row').filter({ hasText: 'Total sin IVA' }).locator('dd');
      await expect(subtotal).toHaveText('79,80 €');
      await snapOrder(page, `F05-discount-rule-order-${width}`);
      await hook(panel, 'sales-order-save').click();
      await expect(toastSaying(page, /Pedido P-\d{4}-\d{4} guardado/)).toBeVisible();
      const saved = await savedOrderOf<Saved>(context, shop.bar.name);
      const lines = saved.lines.map((each) => [each.boxes, each.unit_price, each.discount, each.rule, each.amount]);
      expect([lines, saved.base_amount]).toEqual([[[7, 1596, '28.57', rule, 7980]], 7980]);
    });
    await context.close();
  });
}
