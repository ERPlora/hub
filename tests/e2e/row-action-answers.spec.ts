// flow: PRICING-F05, PRICING-F12, TAX-F08, TAX-F21
// With «All» picked, a price list, a discount rule, a tax rule and a tax category stay in their list when they are
// deactivated and activated again, and the column that says which they are folds away on a phone (the tax rules', on a
// tablet too): a notice in sight says whose row and what it is now. What it creates is deleted after the file.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { shown } from './page-on-view';
import { cleanPricing, filterStatus, newList, newRule, openDiscounts, stamp } from './pricing-helpers';
import { THREE_SIZES } from './screen';
import { ownerPage, rowAction } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { cleanUp as cleanTaxes, createRule, freshCategory, pickSelect, searchFor, type Section } from './tax-helpers';
import { dismissToasts, expectInSight, toastWithId } from './toast-helpers';

const [PHONE, TABLET, DESKTOP] = THREE_SIZES;

interface Row {
  table: string;
  id: string;
  name: string;
}

interface Step {
  action: string;
  state: string;
  /** The button of the question it asks first. */
  confirm?: string;
}

test.beforeAll(cleanPricing);
test.afterAll(() => {
  cleanPricing();
  cleanTaxes();
});

/** Each step over the row at each size: its state is folded away at the ones of `folded`, and the notice says it. */
async function saysWhatItDid(page: Page, row: Row, steps: readonly Step[], folded: readonly { width: number }[]): Promise<void> {
  const own = shown(page).locator(`[data-testid=${row.table}-row][data-id="${row.id}"]`);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    for (const { action, state, confirm } of steps) {
      await settled(page);
      await rowAction(page, row.table, row.id, action);
      if (confirm) await page.locator(`[data-testid=${confirm}]`).click();
      const notice = toastWithId(page, 'row-changed');
      await expect(notice).toContainText(`${row.name}: ${state}.`);
      await expectInSight(notice);
      if (folded.includes(size)) await expect(own).not.toContainText(state);
      await settled(page);
      await capture(page, `row-action-${row.table}-${action}-${size.width}`);
      await dismissToasts(page);
    }
  }
  await page.setViewportSize(DESKTOP);
}

const PRICING_STEPS = (confirm: string): Step[] => [
  { action: 'deactivate', state: 'Inactive', confirm },
  { action: 'activate', state: 'Active' },
];
const TAX_STEPS = (confirm: string): Step[] => [
  { action: 'deactivate', state: 'Deactivated', confirm },
  { action: 'restore', state: 'Active' },
];

test('PRICING-F05, F12: a price list and a discount rule say what they are now', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/pricing/lists', DESKTOP);
  try {
    const run = stamp();
    const list = await newList(page, run, 'VIP');
    const rule = await newRule(page, run, 'TEN', { rule_type: 'percent', percent: '10', applies_to: 'all' });
    await page.reload();
    await filterStatus(page, 'pricing-lists', 'All');
    await saysWhatItDid(page, { ...list, table: 'pricing-lists' }, PRICING_STEPS('pricing-list-deactivate-submit'), [PHONE]);
    await openDiscounts(page);
    await filterStatus(page, 'pricing-rules', 'All');
    await saysWhatItDid(page, { ...rule, table: 'pricing-rules' }, PRICING_STEPS('pricing-rules-deactivate-submit'), [PHONE]);
  } finally {
    await context.close();
  }
});

async function openAll(page: Page, section: Section, key: string): Promise<void> {
  await page.goto(`${A}/tax/${section}`);
  await pickSelect(page, shown(page).locator(`[data-testid=tax-${section}-status]`), 'All');
  await searchFor(page, section, key);
}

test('TAX-F08, F21: a tax rule and a category of one’s own say what they are now', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/tax/categories', DESKTOP);
  try {
    const key = await freshCategory(context, 'said');
    const name = `E2E ${key}`;
    const rule = await createRule(context, { tax_category_key: key, country_code: 'ES', rate_pct: '4.00' });
    await openAll(page, 'rules', key);
    await saysWhatItDid(page, { table: 'tax-rules', id: rule.id, name }, TAX_STEPS('tax-rule-deactivate-submit'), [PHONE, TABLET]);
    await openAll(page, 'categories', key);
    await saysWhatItDid(page, { table: 'tax-categories', id: key, name }, TAX_STEPS('tax-category-deactivate-submit'), [PHONE]);
  } finally {
    await context.close();
  }
});
