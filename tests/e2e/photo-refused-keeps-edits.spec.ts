// flow: INVENTORY-F31, SERVICE-F35 — the photo of an article and of a service whose upload fails (apps/inventory and
// apps/service WORKBOOK.md), in Chrome against the real Inventory, Services and Taxes apps, at 390, 834 and 1440: the
// connection drops only while the photo goes up, the form says the record saved and the photo did not, in view though the
// photo was chosen at the foot of the form (hub#4087), and its main button stays on. The price changed then and «Retry» save both: the new price and the photo are on the record, and
// nothing typed after the failure is lost. What this file creates is deleted after it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import {
  cleanInventory,
  createProduct,
  dialog,
  PHOTO_PNG,
  type Product,
  productBySku,
  productRowById,
  productsReady,
  searchProducts,
  stamp,
  VIEWPORTS,
} from './inventory-helpers';
import { login, saveSessionForTheSweep } from './login';
import { cleanUp, editServiceForm, named, post, rowAction } from './service-helpers';
import { A } from './stack';

const RUN = stamp();
const OWN_PHOTO = /^file:/;

interface Service {
  id: string;
  name: string;
  price: number;
  image: string;
}

const services: Service[] = [];

test.afterAll(async ({ browser }) => {
  // Their own photos leave the business's folder with their records.
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/inventory/products');
  for (const viewport of VIEWPORTS) {
    const product = await api<Product>(context, A, 'GET', `/inventory/products/detail?product=E2E-PR-${viewport.label}-${RUN}`);
    if (product.status === 200) await api(context, A, 'POST', '/inventory/products/delete', { id: product.data.id });
  }
  for (const service of services) await api(context, A, 'POST', '/service/services/image', { id: service.id, image: '' });
  await context.close();
  cleanInventory();
  cleanUp();
});

/** The photo goes up without a connection the first time, and normally once released. */
async function refuseUpload(page: Page, path: string): Promise<() => Promise<void>> {
  const pattern = `**/api${path}`;
  await page.route(pattern, (route) => route.abort('failed'));
  return () => page.unroute(pattern);
}

/** Saves the form with a photo of its own while the upload fails, chosen where a person chooses it, down at the photo:
 *  the form stays, says so where it is seen and lets it be saved. */
async function saveWithRefusedPhoto(form: Locator, prefix: string, submit: Locator): Promise<void> {
  await form.locator(`[data-testid=${prefix}-image-file]`).setInputFiles({ name: 'mine.png', mimeType: 'image/png', buffer: PHOTO_PNG });
  const preview = form.locator(`[data-testid=${prefix}-image-preview] img`);
  await expect(preview).toHaveAttribute('src', /^data:image\/png;base64,/);
  await preview.scrollIntoViewIfNeeded();
  await submit.click();
  await expect(form.locator(`[data-testid=${prefix}-photo-failed]`)).toBeInViewport();
  await expect(form.locator(`[data-testid=${prefix}-photo-retry]`)).toBeInViewport({ ratio: 1 });
  await expect(form.locator(`[data-testid=${prefix}-photo-failed]`)).toContainText(/but the photo has not|pero la foto no/);
  await expect(submit).toHaveJSProperty('disabled', false);
  await expect(form).toBeVisible();
}

for (const viewport of VIEWPORTS) {
  test(`INVENTORY-F31 at ${viewport.label}: the price changed after a refused photo is saved with it by «Retry»`, async ({ page, context }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await login(page, A, '/inventory/products');
    const product = await createProduct(context, { name: `E2E Retry ${viewport.label} ${RUN}`, sku: `E2E-PR-${viewport.label}-${RUN}`, price: 150 });
    await productsReady(page);
    await searchProducts(page, product.sku);
    await expect(productRowById(page, product.id)).toBeVisible();
    await rowAction(page, 'inventory-products', product.id, 'edit');
    const form = dialog(page, 'inventory-product-form');
    await expect(form).toBeVisible();
    const release = await refuseUpload(page, '/inventory/products/image/upload');

    await saveWithRefusedPhoto(form, 'inventory-product', form.locator('[data-testid=inventory-product-form-submit]'));
    await capture(page, `APP-INVENTORY-F31-refused-${viewport.label}`);
    await form.locator('[data-testid=inventory-product-price] input').fill('3');
    await release();
    await form.locator('[data-testid=inventory-product-photo-retry]').click();
    await expect(form).toBeHidden();

    const saved = (await productBySku(context, product.sku)) as Product & { price: number; image: string };
    expect([saved.price, saved.image]).toEqual([300, expect.stringMatching(OWN_PHOTO)]);
  });

  test(`SERVICE-F35 at ${viewport.label}: the price changed after a refused photo is saved with it by «Retry»`, async ({ page, context }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await login(page, A, '/service/services');
    await saveSessionForTheSweep(context);
    const service = await post<Service>(context, '/service/services', { name: named(`Retry ${viewport.label}`), price: 12100, tax_category_key: 'service.generic' });
    services.push(service);
    const form = await editServiceForm(page, service);
    const release = await refuseUpload(page, '/service/services/image/upload');

    await saveWithRefusedPhoto(form, 'service-form', form.locator('[data-testid=service-form-submit]'));
    await capture(page, `APP-SERVICE-F35-refused-${viewport.label}`);
    await form.locator('[data-testid=service-form-price] input').fill('130');
    await release();
    await form.locator('[data-testid=service-form-photo-retry]').click();
    await expect(form).toBeHidden();

    const saved = await api<Service>(context, A, 'GET', `/service/services/detail?id=${service.id}`);
    expect([saved.data.price, saved.data.image]).toEqual([13000, expect.stringMatching(OWN_PHOTO)]);
  });
}
