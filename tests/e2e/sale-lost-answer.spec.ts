// flow: SALE-F09, SALE-F11, SALE-F35, SALE-F36
// What Sales adds with its answer lost on its way in Chrome (hub#4538): the connection is cut after the server did it.
// The window or the till's sheet says that it could not be confirmed, and «Add» again closes it with what the first try
// made: a section or a quick note is there once, and an open price or a dish with its options is on the check once.
// The check is opened by a coffee, so the line under test is added to an open check. What a run makes — products
// `E2E-SLA-<run>-…`, its group of options «E2E Lost Till …», sections and quick notes «e2e Lost …» and its check — goes.
import { expect, type Page, test } from '@playwright/test';

import { cleanInventory, createProduct } from './inventory-helpers';
import { hostPage, saveSessionForTheSweep } from './login';
import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { addToTill, cleanSales, drawerOff, linesOf, restoreDrawer, stamp, tillReady } from './sale-helpers';
import { ownerPage, post } from './service-helpers';

const RUN = stamp();
const SKU = `E2E-SLA-${RUN}`;
const GROUP = `E2E Lost Till ${RUN}`;
const SECTION = `e2e Lost Section ${RUN}`;
const FOOD = 'restaurant.food';

let coffee = { id: '', sku: '', name: '' };
let burger = { id: '', sku: '', name: '' };
let cheese = '';
let sectionId = '';

test.beforeAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A, { next: '/sale/pos' });
  await drawerOff(context);
  coffee = await createProduct(context, { name: `E2E Lost Coffee ${RUN}`, sku: `${SKU}-COF`, price: 150, tax_category_key: FOOD });
  burger = await createProduct(context, { name: `E2E Lost Burger ${RUN}`, sku: `${SKU}-BUR`, price: 800, tax_category_key: FOOD });
  const group = await post<{ id: string }>(context, '/modifier/groups', { name: GROUP, max_choices: 2 });
  cheese = (await post<{ id: string }>(context, '/modifier/options', { group_id: group.id, name: 'Cheese', price_delta: 100 })).id;
  await post(context, '/modifier/links/attach', { group_id: group.id, product_id: burger.id });
  sectionId = (await post<{ id: string }>(context, '/sale/departments', { name: SECTION, tax_category_key: 'product.super_reduced' })).id;
  await context.close();
});

test.afterAll(() => {
  cleanSales();
  const own = `select id from modifier_modifiergroup where name = '${GROUP}'`;
  psql(
    [
      `delete from modifier_modifierlink where group_id in (${own})`,
      `delete from modifier_modifieroption where group_id in (${own})`,
      `delete from modifier_modifiergroup where id in (${own})`,
      `delete from sale_department where name like 'e2e Lost %${RUN}'`,
      `delete from sale_quicknote where text like 'e2e Lost %${RUN}'`,
    ].join('; '),
  );
  cleanInventory();
  restoreDrawer();
});

/** The owner's till with a check opened by a coffee: what comes next is added to that check. */
async function tillWithACheck(page: Page): Promise<void> {
  await tillReady(page);
  await addToTill(page, coffee);
  await expect(linesOf(page, coffee)).toBeVisible();
}

const linesOn = (where: string) => psql(`select count(*) from sale_orderline where ${where} and removed_at is null`);

test('SALE-F09: «Add» after a lost answer leaves the open price once on the check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos');
  try {
    await saveSessionForTheSweep(context);
    await tillWithACheck(page);
    await shown(page).locator('[data-testid=pos-open-price-tile]').click();
    for (const key of ['4', 'dot', '5']) await page.locator(`[data-testid=pos-key-${key}]:visible`).click();
    await page.locator(`[data-testid=pos-department-${sectionId}]:visible`).click();
    await pressedTwice(
      page,
      { submit: page.locator('[data-testid=pos-open-price-add]:visible'), notice: page.locator('[data-testid=pos-open-price-error]:visible') },
      {
        path: '/sale/orders/add_open_line',
        status: 200,
        said: 'We couldn’t confirm whether the amount was added to the check. Adding it again won’t add it twice.',
        capture: 'pos-open-price',
      },
    );
    await expect(page.locator('ion-modal[data-testid=pos-open-price]')).toBeHidden();
    expect(linesOn(`department_id = '${sectionId}'`)).toBe('1');
  } finally {
    await context.close();
  }
});

test('SALE-F11: «Add» after a lost answer leaves the dish with its options once on the check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos');
  try {
    await tillWithACheck(page);
    await addToTill(page, burger);
    const sheet = page.locator('ion-modal[data-testid=pos-options]');
    await sheet.locator(`[data-testid=pos-option-${cheese}]`).click();
    await pressedTwice(
      page,
      { submit: sheet.locator('[data-testid=pos-options-add]'), notice: sheet.locator('[data-testid=pos-options-error]') },
      {
        path: '/sale/orders/add_line',
        status: 200,
        said: 'We couldn’t confirm whether the item was added to the check. Adding it again won’t add it twice.',
        capture: 'pos-options',
      },
    );
    await expect(sheet).toBeHidden();
    expect(linesOn(`product_id = '${burger.id}'`)).toBe('1');
  } finally {
    await context.close();
  }
});

for (const window of [
  {
    flow: 'SALE-F35',
    page: '/sale/departments',
    list: 'sale-departments',
    form: 'sale-department-form',
    field: 'name',
    typed: `e2e Lost Window ${RUN}`,
    path: '/sale/departments',
    said: 'We couldn’t confirm whether the section was added. Adding it again won’t add it twice.',
    made: `select count(*) from sale_department where name = 'e2e Lost Window ${RUN}'`,
  },
  {
    flow: 'SALE-F36',
    page: '/sale/quick-notes',
    list: 'sale-quick-notes',
    form: 'sale-quick-note-form',
    field: 'text',
    typed: `e2e Lost note ${RUN}`,
    path: '/sale/quick_notes',
    said: 'We couldn’t confirm whether the quick note was added. Adding it again won’t add it twice.',
    made: `select count(*) from sale_quicknote where text = 'e2e Lost note ${RUN}'`,
  },
]) {
  test(`${window.flow}: «Add» after a lost answer leaves it once`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, window.page);
    try {
      await shown(page).locator(`[data-testid=${window.list}-row], [data-testid=${window.list}-empty]`).first().waitFor({ state: 'visible' });
      await shown(page).locator(`[data-testid=${window.list}-add]`).click();
      const form = page.locator(`ion-modal[data-testid=${window.form}]`);
      await form.locator(`[data-testid=${window.form}-${window.field}] input`).fill(window.typed);
      if (window.flow === 'SALE-F35') {
        await form.locator('[data-testid=sale-department-form-tax]').click();
        const picker = page.locator('[data-testid=sale-department-form-tax-modal]');
        await picker.locator('[data-testid=sale-department-form-tax-search] input').fill('super');
        await picker.locator('[data-testid=sale-department-form-tax-option][data-value="product.super_reduced"]').click();
      }
      await pressedTwice(
        page,
        { submit: form.locator(`[data-testid=${window.form}-submit]`), notice: form.locator(`[data-testid=${window.form}-error]`) },
        { path: window.path, status: 201, said: window.said, capture: window.form },
      );
      await expect(form).toBeHidden();
      expect(psql(window.made)).toBe('1');
    } finally {
      await context.close();
    }
  });
}
