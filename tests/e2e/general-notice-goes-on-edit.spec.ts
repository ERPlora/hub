// flow: SERVICE-F18, SALE-F14, TABLE-F14, FLOW-F09, PRICING-F07 · hub#3322 — the red notice on top of a window, the one no
// field carries, goes as soon as something in the window changes and comes back if the next try is refused too: typed in
// a window (a voucher adjusted by more sessions than it has left), on the keypad of a till's sheet, changed by taps alone
// in the window of a table, and in the editor of an automation. A reason about two fields, said under one of them (a
// product already priced from that quantity), goes when either changes. The refused and the corrected window are captured
// in the review sizes; what the run makes goes after it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { newAutomationIn } from './flow-helpers';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { cleanPricing, CODE, createProduct, dialog, newList } from './pricing-helpers';
import { checkWithDish, cleanRoom, cleanTill, dishForTheTill, stamp } from './sale-helpers';
import { capturedAtSizes, cleanUp, named, ownerPage, pick, post, REVIEW_SIZES, rowAction } from './service-helpers';
import { A } from './stack';
import { zoneWithTable } from './table-zone';

const RUN = stamp();
const ROOM = `E2E Notice ${RUN}`;

function cleanCatalogs(): void {
  cleanUp();
  cleanPricing();
}

test.beforeAll(cleanCatalogs);
test.afterAll(() => {
  cleanCatalogs();
  cleanRoom(ROOM);
  cleanTill();
});

/** `send` is refused with `reason` in `notice`; `change` takes it away, and `send` brings it back. */
async function refusedUntilChanged(
  page: Page,
  shots: string,
  { notice, reason, send, change }: { notice: Locator; reason: string | RegExp; send: () => Promise<void>; change: () => Promise<void> },
): Promise<void> {
  await send();
  await expect(notice).toContainText(reason);
  await capturedAtSizes(page, `${shots}-refused`, REVIEW_SIZES, () => expect(notice).toBeVisible());
  await change();
  await expect(notice).toHaveCount(0);
  await capturedAtSizes(page, `${shots}-corrected`, REVIEW_SIZES, () => expect(notice).toHaveCount(0));
  await send();
  await expect(notice).toContainText(reason);
}

test('SERVICE-F18: «Adjust» with more sessions than are left: the notice goes when the number is corrected', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/service/packages');
  try {
    const cut = await post<{ id: string }>(context, '/service/services', { name: named('Cut'), price: 2000, tax_category_key: 'service.generic' });
    const customer = await post<{ id: string }>(context, '/customer/customers', { name: named('Lucía') });
    const bono = await post<{ id: string; name: string }>(context, '/service/packages', {
      name: named('Bono'),
      max_uses: 5,
      validity_days: 180,
      items: [{ service_id: cut.id }],
    });
    const sold = await post<{ id: string }>(context, '/service/grants', { package_id: bono.id, customer_id: customer.id, amount: 0 });

    await page.reload();
    await rowAction(page, 'service-packages', bono.id, 'grants');
    await rowAction(page, 'service-grants', sold.id, 'adjust', page.locator('ion-modal[data-testid=service-grants]'));
    const adjust = page.locator('ion-modal[data-testid=service-grant-adjust]');
    const sessions = adjust.locator('[data-testid=service-grant-adjust-uses] input');
    await adjust.locator('ion-segment-button', { hasText: 'Remove' }).click();
    await adjust.locator('[data-testid=service-grant-adjust-reason] textarea').fill('Counted twice');
    await sessions.fill('9');
    const notice = adjust.locator('[data-testid=service-grant-adjust-error]');
    const send = () => adjust.locator('[data-testid=service-grant-adjust-submit]').click();
    await refusedUntilChanged(page, 'notice-voucher', {
      notice,
      reason: 'You cannot take away more sessions than the customer has left.',
      send,
      change: () => sessions.fill('8'),
    });
    await sessions.fill('2');
    await afterADoubleTap(page);
    await send();
    await expect(adjust).toBeHidden();
  } finally {
    await context.close();
  }
});

test('SALE-F14: a discount refused in the till’s sheet: the notice goes with the next key', async ({ browser, page, context }) => {
  const dish = await dishForTheTill(browser, 'Notice', RUN);
  await login(page, A, '/sale/pos');
  const were = await api<{ allow_discounts: boolean; max_discount_percent: number }>(context, A, 'GET', '/sale/settings');
  const { allow_discounts, max_discount_percent } = were.data;
  try {
    expect((await api(context, A, 'POST', '/sale/settings', { allow_discounts: true, max_discount_percent })).status).toBe(200);
    await checkWithDish(page, context, 'en', dish);
    await shown(page).locator('[data-testid$=-discount][data-testid^=pos-line-]').filter({ visible: true }).first().click();
    await page.locator('[data-testid=pos-key-1]:visible').click();
    // Another device turns the discounts off while the sheet is open.
    expect((await api(context, A, 'POST', '/sale/settings', { allow_discounts: false, max_discount_percent })).status).toBe(200);
    await refusedUntilChanged(page, 'notice-till-discount', {
      notice: page.locator('[data-testid=pos-discount-error]'),
      reason: /discount/i,
      send: () => page.locator('[data-testid=pos-discount-apply]:visible').click(),
      change: () => page.locator('[data-testid=pos-key-0]:visible').click(),
    });
  } finally {
    await api(context, A, 'POST', '/sale/settings', { allow_discounts, max_discount_percent });
  }
});

test('TABLE-F14: the guests of a table refused: the notice goes when «+» changes the count', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    const { zoneId, tableId } = await zoneWithTable(context, ROOM, RUN);
    await post(context, '/table/sessions/open', { table_id: tableId, guests_count: 2 });
    await page.reload();
    const view = shown(page);
    await view.locator('[data-testid=table-floor-mode-service]').click();
    await view.locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
    await view.locator(`[data-testid=table-floor-tile-${tableId}]`).click({ button: 'right' });
    const sheet = page.locator('ion-modal[data-testid=table-sheet]');
    await sheet.locator('[data-testid=table-sheet-action-guests]').click();
    await page.route('**/api/table/sessions/set_guests', (route) =>
      route.fulfill({ status: 409, json: { error: { code: 'table.session_closed', message: 'That check is already closed.' } } }),
    );
    await refusedUntilChanged(page, 'notice-table-guests', {
      notice: sheet.locator('[data-testid=table-sheet-error]'),
      reason: 'That check is already closed.',
      send: () => sheet.locator('[data-testid=table-guests-confirm]').click(),
      change: () => sheet.locator('[data-testid=table-guests-more]').click(),
    });
  } finally {
    await context.close();
  }
});

test('FLOW-F09: an automation refused with two steps to fill in: the box on top goes when one is', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/flow/automations');
  try {
    const editor = await newAutomationIn(page, 'en');
    await editor.locator('[data-testid=flow-editor-name] input').fill(named('Automation'));
    for (const step of ['s1', 's2']) {
      await editor.locator('[data-testid=flow-editor-add-command]').click();
      await expect(editor.locator(`[data-testid=flow-step-action-${step}]`)).toBeVisible();
      await afterADoubleTap(page);
    }
    await refusedUntilChanged(page, 'notice-automation', {
      notice: editor.locator('[data-testid=flow-editor-error]'),
      reason: 'Check the highlighted details.',
      send: () => editor.locator('[data-testid=flow-editor-save]').click(),
      change: async () => {
        const action = editor.locator('[data-testid=flow-step-action-s1]');
        await pick(page, 'flow-step-action-s1', 'task', 'Create a task');
        await expect(action).not.toHaveClass(/ion-invalid/);
        // The other step, still to fill in, keeps its mark.
        await expect(editor.locator('[data-testid=flow-step-s2] .flow-card')).toHaveClass(/flow-card--gap/);
      },
    });
  } finally {
    await context.close();
  }
});

test('PRICING-F07: a product already priced from that quantity: the reason under the quantity goes when the product changes', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/pricing/lists');
  try {
    const list = await newList(page, RUN, 'NOTICE');
    const product = async (word: string, priced: boolean): Promise<{ name: string; sku: string }> => {
      const [name, sku] = [named(word), `${CODE}-${word.toUpperCase()}${RUN}`];
      const { id } = await createProduct(context, name, sku, 250);
      if (priced) await post(context, '/pricing/price_items', { price_list_id: list.id, product_id: id, min_quantity: '1', price: 200 });
      return { name, sku };
    };
    const beer = await product('Beer', true);
    const cider = await product('Cider', true);
    const wine = await product('Wine', false);

    await page.goto(`${A}/pricing/lists/${list.id}`);
    await shown(page).locator('[data-testid=pricing-items-add]').click();
    const form = dialog(page, 'pricing-item-form');
    const choose = ({ name, sku }: { name: string; sku: string }) => pick(page, 'pricing-item-form-article', sku, name);
    const send = () => form.locator('[data-testid=pricing-item-form-submit]').click();
    await choose(beer);
    await form.locator('[data-testid=pricing-item-form-price] input').fill('2.70');
    await refusedUntilChanged(page, 'notice-new-price', {
      notice: form.locator('[data-testid=pricing-item-form-min_quantity].ion-invalid'),
      reason: 'That article already has a price in this list from that quantity.',
      send,
      change: () => choose(cider),
    });
    await choose(wine);
    await afterADoubleTap(page);
    await send();
    await expect(form).toBeHidden();
  } finally {
    await context.close();
  }
});
