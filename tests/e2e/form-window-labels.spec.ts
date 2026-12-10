// flow: EXPENSE-F11, BASE-F127
// hub#3366 — in a form window no field's raised label is covered by, or glued to, what sits above it. An outlined field
// draws its label over its top edge, and what a window puts straight in its slot lies one under another: in «Edit
// supplier» of Expenses the label of «Tax ID» sat under the edge of «Name». Measured in Chrome at 390, 834 and 1440, in
// two windows that lay their fields that way, against hub `a`: «Edit supplier» and «New role» (a duplicated role), whose
// first field keeps a margin of its own that must stay as it was.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { labelsWithoutRoom } from './field-labels';
import { dialog, presentedDialog } from './inventory-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { untilStill } from './still';

const SUPPLIER = { name: 'E2E Spacing Ferretería Pérez', taxId: 'ZZS3366' };
const turnedOn: string[] = [];

interface FormWindow {
  key: string;
  path: string;
  dialog: string;
  open: (page: Page) => Promise<void>;
}

async function openSupplier(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=expense-suppliers-table-search] input').fill(SUPPLIER.taxId);
  await shown(page).locator('[data-testid=expense-suppliers-table-row]').filter({ hasText: SUPPLIER.name }).first().click();
}

const WINDOWS: readonly FormWindow[] = [
  { key: 'expense-supplier', path: '/expense/suppliers', dialog: 'expense-supplier-form', open: openSupplier },
  {
    key: 'role-new',
    path: '/employees#roles',
    dialog: 'role-new',
    open: (page) => rowAction(page, 'roles', 'hub_employee', 'duplicate'),
  },
];

const removeSupplier = (): void => {
  psql(`delete from expense_supplier where tax_id = '${SUPPLIER.taxId}';`);
};

async function ownerOn(browser: Browser, path: string) {
  const context = await browser.newContext({ baseURL: A, locale: 'en-US' });
  const page = await context.newPage();
  await login(page, A, path);
  return { context, page };
}

test.beforeAll(async ({ browser }) => {
  removeSupplier();
  const { context } = await ownerOn(browser, '/');
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
  psql(`insert into expense_supplier (id, name, tax_id, created_at, updated_at)
    values (gen_random_uuid(), '${SUPPLIER.name}', '${SUPPLIER.taxId}', now(), now());`);
});

test.afterAll(async ({ browser }) => {
  removeSupplier();
  const { context } = await ownerOn(browser, '/');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

for (const window of WINDOWS) {
  test(`${window.key}: every field's label clear of what sits above it, at 390, 834 and 1440`, async ({ browser }) => {
    const { context, page } = await ownerOn(browser, window.path);
    for (const size of THREE_SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await untilStill(page);
      const opened = await presentedDialog(page, window.dialog, () => window.open(page));
      await untilStill(page);
      expect.soft(await labelsWithoutRoom(opened), `${window.key} at ${size.label}`).toEqual([]);
      await opened.locator(`[data-testid=${window.dialog}-cancel]`).click();
      await expect(dialog(page, window.dialog)).toBeHidden();
    }
    await context.close();
  });
}
