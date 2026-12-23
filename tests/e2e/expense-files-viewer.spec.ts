// EXPENSE-F14 / BASE-F136: in Files, a document of Expenses opens in the viewer without leaving its folder, downloads,
// and «Abrir el gasto» in its menu goes to the expense.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { documentPdf } from './expense-helpers';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { settled } from './still';

const NAME = `files-viewer-${Date.now()}.pdf`;
const SUPPLIER = `Ferretería ${Date.now()}`;

test.describe.configure({ mode: 'serial' });
appsOnForTheFile(['invoice', 'expense']);

const forget = () => psql(`delete from expense_expense where file_name = '${NAME}'`);
test.afterAll(forget);

test('EXPENSE-F14: a document opens in the viewer of Files, downloads and leads to its expense', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[0], '/files');
  try {
    const content = (await documentPdf(context, NAME)).toString('base64');
    const kept = await api(context, A, 'POST', '/expense/expenses/upload', { name: NAME, content_base64: content });
    expect(kept.status).toBe(200);
    // Confirmed straight in the database: how it is read and reviewed is another flow.
    const id = psql(
      `update expense_expense set status = 'confirmed', kind = 'invoice', supplier_name = '${SUPPLIER}', number = 'DN-4471', ` +
        "issue_date = '2026-03-14', total = 12100, registry_year = 1991, registry_number = (select coalesce(max(registry_number), 0) " +
        `+ 1 from expense_expense where registry_year = 1991), confirmed_at = now() where file_name = '${NAME}' returning id`,
    ).trim().split('\n')[0];
    await page.goto('/files?shown_by=expense&folder=2026%2Finvoices');
    await saveSessionForTheSweep(context);
    const document = shown(page).locator(`[data-item="2026/invoices/${id}.pdf"]`);
    const viewer = page.locator('ion-modal[data-testid="file-preview"]');
    const menu = page.locator('ion-popover[data-testid="files-actions-menu"]');

    for (const size of FLEET_SIZES) {
      const label = `${size.width}x${size.height}`;
      await page.setViewportSize(size);
      await document.getByTestId('files-item-main').click();
      await expect(viewer.getByTestId('file-preview-title')).toContainText(SUPPLIER);
      await expect(viewer.getByTestId('file-preview-pdf').locator('canvas')).toBeVisible();
      await settled(page);
      expect(await horizontalOverflow(page), label).toBe(0);
      await capture(page, `files-expense-viewer-${label}`);
      await viewer.getByTestId('file-preview-close').click();
      await expect(viewer).toBeHidden();

      await document.getByTestId('files-item-actions').click();
      await expect(menu.locator('ion-item')).toHaveText(['Abrir', 'Descargar', 'Abrir el gasto']);
      await settled(page);
      await capture(page, `files-expense-menu-${label}`);
      await menu.getByTestId('files-action-open').click();
      await expect(viewer.getByTestId('file-preview-pdf').locator('canvas')).toBeVisible();
      await viewer.getByTestId('file-preview-close').click();
      await expect(viewer).toBeHidden();
    }

    await document.getByTestId('files-item-actions').click();
    const downloading = page.waitForEvent('download');
    await menu.getByTestId('files-action-download').click();
    expect((await downloading).suggestedFilename()).toContain(SUPPLIER);
    await expect(menu).toBeHidden();

    await document.getByTestId('files-item-actions').click();
    await menu.getByTestId('files-action-record').click();
    await expect(page).toHaveURL(new RegExp(`/expense/expenses/${id}$`));
  } finally {
    await context.close();
  }
});
