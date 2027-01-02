// A figure that is not money, written with its thousands grouped, as in Spain: a customer's own number, a price list's
// quantity, a counted stock and the value of an automation's condition, of a datum of one of its steps or of a datum
// fixed for the assistant. «1.250,75» is
// saved as what it is; «1.250», which reads two ways, says so under its field and nothing is saved until it is clear. A
// whole number has no decimals to mistake them for: «1.000» minutes of a settings page and «1.000» boxes of a sales
// order are a thousand. The till's quantity takes decimals, so «1.000» grams say both readings under the quantity
// selector and the line stays as it was. In Spanish, at a computer's, a tablet's and a phone's size.
// flow: CUSTOMER-F04, PRICING-F07, INVENTORY-F14, INVENTORY-F26, FLOW-F10, FLOW-F11, FLOW-F37, RESERVATION-F03, SALE-F10, SALES_ORDER-F02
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
import { cleanTill, drawerOff, openTillCart, tillIsPhone } from './sale-helpers';
import { cleanSalesOrders, hook, pickBar, searchTheRun, shopFor } from './sales-order-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';

const TWO_WAYS = 'Esta cifra se puede leer de dos maneras: «1.250» tanto puede ser 1250 como 1,25. Escribe una de las dos para que no haya duda.';
const A_THOUSAND_TWO_WAYS = 'Esta cifra se puede leer de dos maneras: «1.000» tanto puede ser 1000 como 1. Escribe una de las dos para que no haya duda.';

const FLOWS = 'E2E FlowTwoWays';

test.afterAll(() => {
  cleanUp();
  cleanPricing();
  deleteFlowsNamed(FLOWS);
  cleanTill();
  cleanSalesOrders();
  cleanInventory();
});

/** «1.000,50» typed in `field` clears the reason under it, and the automation saves. */
async function correctedAndSaved(page: Page, field: Locator, reason: Locator): Promise<void> {
  await field.fill('1.000,50');
  await expect(reason).toHaveCount(0);
  await shown(page).locator('[data-testid=flow-editor-save]').click();
  await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Guardada.');
}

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
      const created = await api<{ id: string }>(context, A, 'POST', '/custom-fields', { entity: 'customer.customer', name: e2eName('Superficie'), field_type: 'number' });
      expect(created.status).toBe(201);
      const card = await createCard(context, { name: e2eName('Estudio') });
      const stored = async () =>
        ((await cardOf(context, card.id)).data as unknown as { custom_fields: { field_id: string; value: string }[] }).custom_fields.find(
          (field) => field.field_id === created.data.id,
        )?.value;
      await page.goto(`${A}/customer/customers/${card.id}`);
      await shown(page).locator('[data-testid=customer-detail-edit]').click();
      const form = shown(page).locator('[data-testid=customer-edit-form]');
      const field = form.locator(`ion-input[data-testid="customer-form-field_values.${created.data.id}"]`);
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
      // The actions of the apps, held until the step is open: nothing is typed before the editor knows what each datum takes.
      let letIn = (): void => undefined;
      const held = new Promise<void>((resolve) => (letIn = resolve));
      await page.route('**/api/flow/catalog', async (route) => {
        await held;
        await route.continue();
      });
      await openWhenFree(page, `${A}/flow/automations/${created.data.id}`);
      const editor = shown(page);
      await editor.locator('[data-testid=flow-step-open-s1]').click();
      const stock = editor.locator('[data-testid=flow-step-param-s1-stock-text-0]');
      const save = editor.locator('[data-testid=flow-editor-save]');
      await expect(stock).toHaveValue('5');
      await expect(stock).not.toBeEditable();
      await capture(page, `flow-action-waiting-${label}`);
      letIn();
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
      await correctedAndSaved(page, stock, reason);
      expect(await kept()).toEqual({ ...params, stock: 1000.5, reason: 'Recuento 1.000' });
    });
  });

  test(`FLOW-F37: a stock fixed for the assistant of «1.000» asks which one it is before it is saved, at ${label}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/flow/automations', async (page, context) => {
      const tool = 'inventory.stock.count';
      const step = { id: 's1', kind: 'assistant', prompt: 'Cuenta el stock', tools: [tool], pinned: { [tool]: { stock: 5 } }, mode: 'ask', max_rounds: 6 };
      const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name: `${FLOWS} ask ${label} ${stamp()}`, trigger: { kind: 'manual' }, steps: [step] });
      expect(created.status, JSON.stringify(created.data)).toBe(201);
      const kept = async () => (await api<{ steps: { pinned?: unknown }[] }>(context, A, 'GET', `/flow/flows/detail?id=${created.data.id}`)).data.steps[0].pinned;
      await openWhenFree(page, `${A}/flow/automations/${created.data.id}`);
      const editor = shown(page);
      await editor.locator('[data-testid=flow-step-open-s1]').click();
      const stock = editor.locator(`[data-testid="flow-assistant-pin-s1-${tool}-stock-text-0"]`);
      const save = editor.locator('[data-testid=flow-editor-save]');
      await stock.fill('1.000');
      await save.click();
      const reason = editor.locator('[data-testid=flow-assistant-pinned-error-s1]');
      await expect(reason).toHaveText(A_THOUSAND_TWO_WAYS);
      await expect(editor.locator('[data-testid=flow-editor-error]')).toContainText('Revisa los datos marcados.');
      await expect(stock).toHaveValue('1.000');
      expect(await kept()).toEqual({ [tool]: { stock: 5 } });
      await reason.scrollIntoViewIfNeeded();
      await capture(page, `flow-assistant-pin-two-ways-${label}`);
      await correctedAndSaved(page, stock, reason);
      expect(await kept()).toEqual({ [tool]: { stock: 1000.5 } });
    });
  });
}

/** `typed` in the box `field` and confirmed, as a person does: the box filled and Enter. */
async function typeIn(field: Locator, typed: string): Promise<void> {
  await field.scrollIntoViewIfNeeded();
  await field.fill(typed);
  await field.press('Enter');
}

const sizeLabel = (size: (typeof FLEET_SIZES)[number]) => `${size.width}x${size.height}`;

test('RESERVATION-F03: a settings page saves «1.000» minutes as a thousand, at the three sizes', async ({ browser }) => {
  await whileSignedInSpanish(browser, FLEET_SIZES[0], '/reservation/settings', async (page, context) => {
    const settings = () => api<{ default_duration_minutes: number }>(context, A, 'GET', '/reservation/settings');
    const before = (await settings()).data.default_duration_minutes;
    try {
      for (const size of FLEET_SIZES) {
        await api(context, A, 'POST', '/reservation/settings', { default_duration_minutes: 120 });
        await page.setViewportSize(size);
        await openWhenFree({ goto: () => page.reload() }, '/reservation/settings');
        const field = shown(page).locator('[data-testid=reservation-settings-default_duration_minutes] input');
        await expect(field).toHaveValue('120');
        await field.fill('1.000');
        await shown(page).locator('[data-testid=reservation-settings-save]').click();
        await expect(shown(page).locator('[data-testid=reservation-settings-saved]')).toBeVisible();
        expect((await settings()).data.default_duration_minutes, `the duration saved at ${sizeLabel(size)}`).toBe(1000);
        await expect(field).toHaveValue('1000');
        await capture(page, `reservation-thousands-${sizeLabel(size)}`);
      }
    } finally {
      await api(context, A, 'POST', '/reservation/settings', { default_duration_minutes: before });
    }
  });
});

test('SALE-F10: «1.000» grams say both readings and keep the line, and «1000» weighs a thousand, at the three sizes', async ({ browser }) => {
  await whileSignedInSpanish(browser, FLEET_SIZES[0], '/sale/pos', async (page, context) => {
    await drawerOff(context);
    const cheese = await createProduct(context, {
      name: `E2E Queso ${stamp()}`,
      sku: `E2E-GRAMS-${stamp()}`,
      price: 235,
      unit: 'g',
      pricing_unit: 'g',
      price_quantity: '100',
    });
    await openWhenFree({ goto: () => page.reload() }, '/sale/pos');
    await shown(page).locator(`[data-testid=pos-product-${cheese.id}]`).click();
    const line = shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: cheese.name }).first();
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await tillIsPhone(page);
      await openTillCart(page);
      const field = line.locator('[data-testid=pos-qty-field]');
      // Two grams, not one: «1.000» misread as one gram would then change the line.
      await typeIn(field, '2');
      await expect(line).toContainText(/0,05\s€/);
      await typeIn(field, '1.000');
      const doubt = line.locator('[data-testid=pos-qty-doubt]');
      await expect(doubt).toHaveText(A_THOUSAND_TWO_WAYS);
      await expect(field).toHaveValue('1.000');
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expect(line).toContainText(/0,05\s€/);
      const ends = await line.evaluate((row) => [row.querySelector('[data-testid=pos-qty-doubt]')!.getBoundingClientRect().right, row.getBoundingClientRect().right]);
      expect(ends[0], `the readings inside their line at ${sizeLabel(size)}`).toBeLessThanOrEqual(ends[1] + 0.5);
      await doubt.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await capture(page, `sale-grams-two-ways-${sizeLabel(size)}`);
      await typeIn(field, '1000');
      await expect(line).toContainText(/23,50\s€/);
      await expect(field).toHaveValue('1000');
      await expect(doubt).toHaveCount(0);
      await capture(page, `sale-grams-thousand-${sizeLabel(size)}`);
    }
  });
});

test('SALES_ORDER-F02: «1.000» boxes are a thousand, at the three sizes', async ({ browser }) => {
  await whileSignedInSpanish(browser, FLEET_SIZES[0], '/sales_order/new', async (page, context) => {
    const shop = await shopFor(context, `t4284${stamp().toLowerCase()}`);
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await openWhenFree({ goto: () => page.goto(`${A}/sales_order/new`) }, '/sales_order/new');
      await pickBar(page, shop);
      await searchTheRun(page, shop);
      const field = hook(page, `sales-order-product-${shop.beer.id}-quantity-field`);
      await typeIn(field, '5');
      await expect(field).toHaveValue('5');
      await typeIn(field, '1.000');
      await expect(field).toHaveValue('1000');
      await expect(hook(page, `sales-order-product-${shop.beer.id}-amount`)).toHaveText(/15\.960,00\s€/);
      await capture(page, `sales-order-thousand-boxes-${sizeLabel(size)}`);
    }
  });
});
