// flow: INVENTORY-F40
// Inventory → Products: the business's own fields on a product, filled in on its form, searched and filtered in the
// list, and shown on its sheet at three sizes.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { dropOwnFields, ownFieldsJourney } from './custom-fields-journey';
import { cleanInventory, createProduct, dialog, productsReady, stamp } from './inventory-helpers';
import { whileSignedInSpanish } from './login';
import { horizontalOverflow, scrolledTo, testid } from './page-on-view';
import { THREE_SIZES } from './screen';
import { settled } from './still';

const ENTITY = 'inventory.product';
const clean = (): void => {
  cleanInventory();
  dropOwnFields(ENTITY);
};
test.beforeAll(clean);
test.afterAll(clean);

test('INVENTORY-F40: a product keeps the custom fields, is found by them, and its sheet shows them', async ({ browser }) => {
  test.setTimeout(240_000);
  await whileSignedInSpanish(browser, THREE_SIZES[2], '/inventory/products', async (page, context) => {
    const run = stamp();
    const product = await createProduct(context, { sku: `E2E-${run}`, name: `E2E Camisa ${run}` });
    await productsReady(page);
    await ownFieldsJourney(page, context, { entity: ENTITY, table: 'inventory-products', form: 'inventory-product-form', prefix: 'inventory-product', record: product });

    await testid(page, 'inventory-products-row').first().getByText(product.name).click();
    const facts = dialog(page, 'inventory-product-detail').locator('[data-testid=inventory-product-detail-custom-fields]');
    await expect(facts).toContainText('E2E Revisado');
    await expect(facts).toContainText('Sí');
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await scrolledTo(facts);
      await settled(page);
      expect(await horizontalOverflow(page), `${size.width}`).toBe(0);
      await capture(page, `inventory-product-sheet-custom-fields-${size.width}x${size.height}`);
    }
  });
});
