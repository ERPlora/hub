// flow: EXPENSE-F11
// Expenses → Suppliers: the owner gives a supplier the tax ID another supplier already has. The window stays open with
// the reason under the tax ID and nothing on top, since that reason is the whole refusal; an empty name still says
// «Revisa los datos marcados.» on top. Captured at three sizes. The suppliers it adds are wiped after it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { appsOnForTheFile } from './local-owner-apps';
import { horizontalOverflow, testid } from './page-on-view';
import { psql } from './psql';
import { settled } from './still';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;
const KEPT = { name: 'ZZE2E Distribuciones Capilares SL', taxId: 'B91234567' };
const EDITED = { name: 'ZZE2E Limpiezas Brillo SL', taxId: 'B97654321' };
const REPEATED = 'Ya hay un proveedor con ese NIF.';

test.describe.configure({ mode: 'serial' });
appsOnForTheFile(['invoice', 'expense']);

function wipe(): void {
  psql(`delete from expense_supplier where name like 'ZZE2E %'`);
}

test.beforeAll(() => {
  wipe();
  psql(`insert into expense_supplier (id, name, tax_id, created_at, updated_at) values
    (gen_random_uuid(), '${KEPT.name}', '${KEPT.taxId}', now(), now()),
    (gen_random_uuid(), '${EDITED.name}', '${EDITED.taxId}', now(), now())`);
});

test.afterAll(wipe);

/** The «Edit supplier» window of `name`, opened from its row. */
async function openEditor(page: Page, name: string): Promise<Locator> {
  await testid(page, 'expense-suppliers').getByText(name, { exact: true }).first().click();
  const dialog = page.locator('ion-modal[data-testid=expense-supplier-form]');
  await expect(dialog.getByTestId('expense-supplier-tax-id')).toBeVisible();
  return dialog;
}

test('EXPENSE-F11: a tax ID another supplier has is said under the tax ID, with no empty notice on top', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, SIZES[0], '/expense/suppliers?search=ZZE2E');
  context.setDefaultTimeout(30_000);
  try {
    await saveSessionForTheSweep(context);
    const dialog = await openEditor(page, EDITED.name);
    const taxId = dialog.getByTestId('expense-supplier-tax-id');
    const notice = dialog.getByTestId('expense-supplier-form-error');
    await taxId.locator('input').fill(KEPT.taxId);
    await dialog.getByTestId('expense-supplier-form-submit').click();
    await expect(taxId).toHaveAttribute('class', /ion-invalid/);
    await expect(taxId).toContainText(REPEATED);
    await expect(notice).toHaveCount(0);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      await expect(taxId).toContainText(REPEATED);
      await expect(notice).toHaveCount(0);
      expect(await horizontalOverflow(page), `${size.width}`).toBe(0);
      await capture(page, `expense-supplier-repeated-tax-id-${size.width}x${size.height}`);
    }
    const kept = psql(`select tax_id from expense_supplier where name = '${EDITED.name}'`);
    expect(kept.trim()).toBe(EDITED.taxId);

    await page.setViewportSize(SIZES[0]);
    await taxId.locator('input').fill(EDITED.taxId);
    await dialog.getByTestId('expense-supplier-name').locator('input').fill('');
    await dialog.getByTestId('expense-supplier-form-submit').click();
    await expect(dialog.getByTestId('expense-supplier-name')).toHaveAttribute('class', /ion-invalid/);
    await expect(notice).toHaveText('Revisa los datos marcados.');
  } finally {
    await context.close();
  }
});
