// Inventory for an employee and on a phone (apps/inventory/WORKBOOK.md «Quién puede qué», «Ajustes»):
//   - the employee (`hub_employee`) sees products, movements and categories, but nothing that writes:
//     no «+», no CSV, «Yes»/«No» instead of the switch, only «Details»; no Settings tab, and its
//     address says «No access» (BASE-F118); the API refuses every write with 403;
//   - what a product costs is not theirs (base.view_costs): no «Inventory value» on the dashboard, the cost empty;
//   - on a phone (390×844) the products list is the same table: the name in sight and the SKU under the row, opened
//     with its arrow; tapping the row opens the product's sheet, and the form fits as a sheet.
import { expect, test } from '@playwright/test';

import { capture, shot } from './captures';
import { api } from './hub-api';
import { hostPage } from './login';
import { shown, testid } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { cleanInventory, createProduct, dialog, productRow, productsReady, searchProducts, stamp } from './inventory-helpers';
import { cleanInventory, createProduct, dialog, productRow, productRowById, productsReady, searchProducts, stamp } from './inventory-helpers';
import { openRowUnder } from './opened-row';
import { offersRowAction } from './service-helpers';

test.afterAll(() => {
  cleanInventory();
});

test('an employee sees the inventory but writes nothing, by the screens or by the API', async ({ browser }) => {
  const owner = await hostPage(browser, A, { next: '/inventory/products' });
  const sku = `E2E-EMP-${stamp()}`;
  const product = await createProduct(owner.context, { name: 'E2E Shampoo', sku, initial_stock: '2' });
  const employee = await hostPage(browser, A, { next: '/inventory/products', credentials: EMPLOYEE });
  const { page } = employee;
  try {
    // Positive control: the owner has what the employee must not.
    await productsReady(owner.page);
    await expect(shown(owner.page).locator('[data-testid=inventory-products-add]')).toBeVisible();
    await expect(shown(owner.page).locator('[data-testid=tab-settings]')).toBeVisible();

    await productsReady(page);
    await searchProducts(page, sku);
    const row = productRow(page, sku);
    await expect(row).toBeVisible();
    await expect(row.locator(`[data-testid=inventory-products-active-text-${product.id}]`)).toHaveText(/Yes|Sí/);
    await expect(row.locator('ion-toggle')).toHaveCount(0);
    for (const hook of ['inventory-products-add', 'inventory-products-csv-import', 'inventory-products-csv-export', 'tab-settings']) {
      await expect(shown(page).locator(`[data-testid=${hook}]`), hook).toHaveCount(0);
    }
    expect(await offersRowAction(page, 'inventory-products', product.id, 'edit')).toBe(false);
    await page.screenshot({ path: shot('inventory-employee-products') });

    // The sheet opens, without stock buttons.
    await row.click();
    const sheet = dialog(page, 'inventory-product-detail');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('[data-testid=inventory-product-detail-receive]')).toHaveCount(0);
    await sheet.locator('[data-testid=inventory-product-detail-close-button]').click();

    // Movements and categories are readable.
    await shown(page).locator('[data-testid=tab-movements]').click();
    await page.waitForURL(/\/inventory\/movements$/);
    await shown(page).locator('[data-testid=inventory-movements-search]').waitFor();
    await shown(page).locator('[data-testid=tab-categories]').click();
    await page.waitForURL(/\/inventory\/categories$/);
    await expect(shown(page).locator('[data-testid=inventory-categories-add]')).toHaveCount(0);

    // Settings by its address: «No access» (BASE-F118).
    await page.goto(`${A}/inventory/settings`);
    await expect(testid(page, 'no-access')).toBeVisible();
    await expect(shown(page).locator('[data-testid=inventory-settings-form]')).toHaveCount(0);
    await page.screenshot({ path: shot('inventory-employee-settings') });

    // The API refuses every write.
    const writes: Array<[string, unknown]> = [
      ['/inventory/products', { name: 'E2E No', sku: `E2E-NO-${stamp()}`, price: 1, tax_category_key: 'product.generic' }],
      ['/inventory/products/update', { id: product.id, is_active: false }],
      ['/inventory/stock/receive', { items: [{ product_id: product.id, qty: '1' }] }],
      ['/inventory/stock/count', { product_id: product.id, stock: '9', reason: 'E2E nope' }],
      ['/inventory/products/delete', { id: product.id }],
      ['/inventory/config', { track_stock: false }],
    ];
    for (const [path, body] of writes) {
      const res = await api<{ error?: { code: string } }>(employee.context, A, 'POST', path, body);
      expect(res.status, path).toBe(403);
      expect(res.data.error?.code, path).toBe('permission_denied');
    }
    const after = await api<{ stock: string; is_active: boolean }>(owner.context, A, 'GET', `/inventory/products/detail?id=${product.id}`);
    expect([after.data.stock, after.data.is_active]).toEqual(['2.000', true]);
  } finally {
    await employee.context.close();
    await owner.context.close();
  }
});

test('what a product costs is the owner\'s: the employee\'s dashboard has no stock value and the API gives the cost empty', async ({ browser }) => {
  const owner = await hostPage(browser, A, { next: '/inventory/dashboard' });
  const product = await createProduct(owner.context, { name: 'E2E Wax', sku: `E2E-COST-${stamp()}`, cost: 400, initial_stock: '2' });
  const employee = await hostPage(browser, A, { next: '/inventory/dashboard', credentials: EMPLOYEE });
  try {
    // Positive control: the owner sees the stock's value at cost.
    await expect(shown(owner.page).locator('[data-testid=inventory-dashboard-kpi-value]')).toBeVisible();
    await expect(shown(employee.page).locator('[data-testid=inventory-dashboard-kpi-tracked]')).toBeVisible();
    await expect(shown(employee.page).locator('[data-testid=inventory-dashboard-kpi-value]')).toHaveCount(0);
    await capture(employee.page, 'inventory-dashboard-employee');
    const path = `/inventory/products/detail?id=${product.id}`;
    const [theirs, mine] = await Promise.all([owner.context, employee.context].map((context) => api<{ cost: number | null }>(context, A, 'GET', path)));
    expect([theirs.data.cost, mine.data.cost]).toEqual([400, null]);
  } finally {
    await employee.context.close();
    await owner.context.close();
  }
});

test('on a phone the products are one table, the SKU waits under the row, a sheet opens and the form is a sheet', async ({ browser }) => {
  const owner = await hostPage(browser, A, { next: '/inventory/products', viewport: { width: 390, height: 844 } });
  const { page } = owner;
  const sku = `E2E-PHONE-${stamp()}`;
  const product = await createProduct(owner.context, { name: 'E2E Phone soap', sku });
  try {
    await productsReady(page);
    await searchProducts(page, sku);
    const row = productRowById(page, product.id);
    await expect(row).toContainText('E2E Phone soap');
    await expect(row).not.toContainText(sku);
    await expect(await openRowUnder(page, row)).toContainText(sku);
    await page.screenshot({ path: shot('inventory-products-phone-table') });
    await row.locator('th').click();
    await expect(dialog(page, 'inventory-product-detail')).toBeVisible();
    await page.screenshot({ path: shot('inventory-product-detail-phone') });
    await dialog(page, 'inventory-product-detail').locator('[data-testid=inventory-product-detail-close-button]').click();
    await shown(page).locator('[data-testid=inventory-products-add]').click();
    const form = dialog(page, 'inventory-product-form');
    await expect(form).toBeVisible();
    await expect(form.locator('[data-testid=inventory-product-form-submit]')).toBeVisible();
    await page.screenshot({ path: shot('inventory-product-form-phone') });
    // The tabbar walks the sections on a phone too.
    await form.locator('[data-testid=inventory-product-form-cancel]').click();
    await shown(page).locator('[data-testid=tab-dashboard]').click();
    await page.waitForURL(/\/inventory\/dashboard$/);
    await shown(page).locator('[data-testid=inventory-dashboard-kpi-tracked]').waitFor();
    await page.screenshot({ path: shot('inventory-dashboard-phone') });
  } finally {
    await owner.context.close();
  }
});
