// A figure that is not money, written with its thousands grouped, as in Spain: a customer's own number, a price list's
// quantity, a counted stock and the value of an automation's condition or of a datum of one of its steps. «1.250,75» is
// saved as what it is; «1.250», which
// reads two ways, says so under its field and nothing is saved until it is clear. In Spanish, at a computer's, a tablet's
// and a phone's size.
// flow: CUSTOMER-F04, PRICING-F07, INVENTORY-F14, INVENTORY-F26, FLOW-F10, FLOW-F11
import { expect, type Locator, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { cardOf, cleanUp, createCard, e2eName } from './customer-helpers';
import { deleteFlowsNamed } from './flow-helpers';
import { api } from './hub-api';
import { cleanInventory, createProduct, fill, presentedDialog, productBySku, productsReady, searchProducts, stamp } from './inventory-helpers';
import { whileSignedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { cleanPricing, newList, pick, ready, TAG } from './pricing-helpers';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';

const TWO_WAYS = 'Esta cifra se puede leer de dos maneras: «1.250» tanto puede ser 1250 como 1,25. Escribe una de las dos para que no haya duda.';

const FLOWS = 'E2E FlowTwoWays';

test.afterAll(() => {
  cleanUp();
  cleanPricing();
  deleteFlowsNamed(FLOWS);
  cleanInventory();
});

/** Saves with «1.250» in `field`, sees both readings under it and captures them as `name`. */
async function asksWhichOne(page: Page, field: Locator, save: Locator, name: string): Promise<void> {
  await field.locator('input').fill('1.250');
  await save.click();
  const error = field.locator('.error-text');
  await expect(error).toHaveText(TWO_WAYS);
  await error.scrollIntoViewIfNeeded();
  await expect(error).toBeInViewport();
  await capture(page, name);
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`CUSTOMER-F04: a customer's own number keeps its thousands, and asks which one «1.250» is, at ${label}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/customer/customers', async (page, context) => {
      const created = await api<{ id: string }>(context, A, 'POST', '/customer/fields', { name: e2eName('Superficie'), field_type: 'number' });
      expect(created.status).toBe(201);
      const card = await createCard(context, { name: e2eName('Estudio') });
      const stored = async () =>
        ((await cardOf(context, card.id)).data as unknown as { custom_fields: { field_id: string; value: string }[] }).custom_fields.find(
          (field) => field.field_id === created.data.id,
        )?.value;
      await page.goto(`${A}/customer/customers/${card.id}`);
      await shown(page).locator('[data-testid=customer-detail-edit]').click();
      const form = shown(page).locator('[data-testid=customer-edit-form]');
      const field = form.locator(`ion-input[data-testid=customer-form-field-${created.data.id}]`);
      const save = form.locator('[data-testid=customer-edit-save]');
      await asksWhichOne(page, field, save, `customer-two-ways-${label}`);
      expect(await stored()).toBe('');
      await field.locator('input').fill('1.250,75');
      await save.click();
      await expect(form).toHaveCount(0);
      expect(await stored()).toBe('1250.75');
    });
  });

  test(`PRICING-F07: a price from «1.250» units asks which one it is before it is saved, at ${label}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/pricing/lists', async (page, context) => {
      const s = stamp();
      const list = await newList(page, s, 'MILES');
      const name = `${TAG} Tornillo ${s}`;
      await createProduct(context, { name, sku: `E2E-MILES-${s}`, price: 1000 });
      await page.goto(`${A}/pricing/lists/${list.id}`);
      await ready(page, 'pricing-items');
      await shown(page).locator('[data-testid=pricing-items-add]').click();
      const form = page.locator('ion-modal[data-testid=pricing-item-form]');
      await pick(page, 'pricing-item-form-article', `E2E-MILES-${s}`, name);
      await form.locator('[data-testid=pricing-item-form-price] input').fill('8,50');
      const field = form.locator('[data-testid=pricing-item-form-min_quantity]');
      const save = form.locator('[data-testid=pricing-item-form-submit]');
      const quantities = () => psql(`select min_quantity from pricing_priceitem where price_list_id = '${list.id}'`);
      await asksWhichOne(page, field, save, `pricing-two-ways-${label}`);
      expect(quantities()).toBe('');
      await field.locator('input').fill('1250');
      await save.click();
      await expect(form).toBeHidden();
      expect(quantities()).toBe('1250.000');
    });
  });

  test(`INVENTORY-F26: a count of «1.250» kilos asks which one it is before it is saved, at ${label}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/inventory/products', async (page, context) => {
      const sku = `E2E-HARINA-${stamp()}`;
      const flour = await createProduct(context, { name: 'E2E Harina', sku, price: 90, unit: 'kg', initial_stock: '5' });
      await productsReady(page);
      await searchProducts(page, sku);
      const form = await presentedDialog(page, 'inventory-stock-form', () => rowAction(page, 'inventory-products', flour.id, 'count'));
      const save = form.locator('[data-testid=inventory-stock-form-submit]');
      await fill(form, 'inventory-stock-reason', 'Recuento e2e');
      await asksWhichOne(page, form.locator('[data-testid=inventory-stock-qty]'), save, `inventory-two-ways-${label}`);
      expect((await productBySku(context, sku)).stock).toBe('5.000');
      await fill(form, 'inventory-stock-qty', '1.250,5');
      await save.click();
      await expect(form).toBeHidden();
      expect((await productBySku(context, sku)).stock).toBe('1250.500');
    });
  });

  test(`FLOW-F10: «Solo cuando…» total ≥ «1.000» asks which one it is before it is saved, and «Probar» reads it as typed, at ${label}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/flow/automations', async (page, context) => {
      const s = stamp();
      // The last sale charged, of 48,40 €: its total comes in cents, 4840.
      await createProduct(context, { name: `E2E Cuenta ${s}`, sku: `E2E-CUENTA-${s}`, price: 4840 });
      const sold = await api(context, A, 'POST', '/sale/sales', { idempotency_key: `e2e-4284-${s}`, lines: [{ product: `E2E-CUENTA-${s}`, quantity: '1' }], payments: [{ method: 'card' }] });
      expect(sold.status, JSON.stringify(sold.data)).toBe(201);
      const trigger = { kind: 'event', event: 'sale.sale.completed', filter: { 'input.total': { gte: 10 } } };
      const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name: `${FLOWS} ${label} ${s}`, trigger, steps: [{ id: 's1', kind: 'delay', seconds: 3600 }] });
      expect(created.status, JSON.stringify(created.data)).toBe(201);
      const kept = async () => (await api<{ trigger: { filter?: unknown } }>(context, A, 'GET', `/flow/flows/detail?id=${created.data.id}`)).data.trigger.filter;
      await openWhenFree(page, `${A}/flow/automations/${created.data.id}`);
      const editor = shown(page);
      await editor.locator('[data-testid=flow-trigger-open]').click();
      const value = editor.locator('[data-testid=flow-trigger-filter-value-0] input');
      const save = editor.locator('[data-testid=flow-editor-save]');
      await value.fill('1.000');
      await save.click();
      const reason = editor.locator('[data-testid=flow-trigger-filter-reason]');
      await expect(reason).toHaveText('Esta cifra se puede leer de dos maneras: «1.000» tanto puede ser 1000 como 1. Escribe una de las dos para que no haya duda.');
      await expect(editor.locator('[data-testid=flow-editor-error]')).toContainText('Revisa los datos marcados.');
      await expect(value).toHaveValue('1.000');
      expect(await kept()).toEqual({ 'input.total': { gte: 10 } });
      await reason.scrollIntoViewIfNeeded();
      await capture(page, `flow-condition-two-ways-${label}`);
      await value.fill('5.000,00');
      await save.click();
      await expect(editor.locator('[data-testid=flow-editor-notice]')).toHaveText('Guardada.');
      expect(await kept()).toEqual({ 'input.total': { gte: 5000 } });
      await editor.locator('[data-testid=flow-editor-tab-test]').click();
      const notStarted = editor.locator('[data-testid=flow-test-notstart]');
      await expect(notStarted).toContainText('Ni siquiera arrancaría: «Solo cuando…» no se cumple.');
      await expect(notStarted).toContainText('Total mayor o igual que 5000');
    });
  });

  test(`FLOW-F11: «Hacer algo» with a counted stock of «1.000» asks which one it is before it is saved, and a text keeps it, at ${label}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/flow/automations', async (page, context) => {
      const s = stamp();
      const params = { product: `E2E-RECUENTO-${s}`, stock: 5, reason: 'Recuento' };
      const steps = [{ id: 's1', kind: 'command', operation: 'inventory.stock.count', params }];
      const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name: `${FLOWS} ${label} ${s}`, trigger: { kind: 'manual' }, steps });
      expect(created.status, JSON.stringify(created.data)).toBe(201);
      const kept = async () => (await api<{ steps: { params?: unknown }[] }>(context, A, 'GET', `/flow/flows/detail?id=${created.data.id}`)).data.steps[0].params;
      await openWhenFree(page, `${A}/flow/automations/${created.data.id}`);
      const editor = shown(page);
      await editor.locator('[data-testid=flow-step-open-s1]').click();
      const stock = editor.locator('[data-testid=flow-step-param-s1-stock-text-0]');
      const save = editor.locator('[data-testid=flow-editor-save]');
      await stock.fill('1.000');
      await editor.locator('[data-testid=flow-step-param-s1-reason-text-0]').fill('Recuento 1.000');
      await save.click();
      const reason = editor.locator('[data-testid=flow-step-param-s1-stock-error]');
      await expect(reason).toHaveText('Esta cifra se puede leer de dos maneras: «1.000» tanto puede ser 1000 como 1. Escribe una de las dos para que no haya duda.');
      await expect(editor.locator('[data-testid=flow-editor-error]')).toContainText('Revisa los datos marcados.');
      await expect(stock).toHaveValue('1.000');
      expect(await kept()).toEqual(params);
      await reason.scrollIntoViewIfNeeded();
      await capture(page, `flow-action-two-ways-${label}`);
      await stock.fill('1.000,50');
      await expect(reason).toHaveCount(0);
      await save.click();
      await expect(editor.locator('[data-testid=flow-editor-notice]')).toHaveText('Guardada.');
      expect(await kept()).toEqual({ ...params, stock: 1000.5, reason: 'Recuento 1.000' });
    });
  });
}
