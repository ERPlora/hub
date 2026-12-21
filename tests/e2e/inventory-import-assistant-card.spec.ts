// hub#3945: importing products through the assistant asked to type CONFIRMAR, even on the rehearsal that creates
// nothing. Importing is confirmed with one tap, as Inventory's WORKBOOK says: neither the rehearsal nor the import asks
// for a word, and «Run» is ready at once, in every size. Run, the import creates its product. End to end with the
// stack's SaaS gateway and the e2e's provider (assistant-provider.ts, `E2E-ASK <tool> <JSON>`): the SaaS must be seeded
// with it (README of this folder, «El asistente»). What this file creates carries its own SKU prefix (E2EIMP) and goes
// away before and after; the apps it turns on are turned off again.
// flow: INVENTORY-F09 BASE-F97 BASE-F98
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { psql } from './psql';
import { untilStill } from './still';
import { cardSpec, fieldsOf, VIEWPORTS } from './assistant-card-helpers';
import { cancel, card, decide, openPanelAtTheDesk, ownerIn } from './assistant-panel';

/** A business is born with every app off; the rows' tax category is Taxes'. */
const NEEDED = ['tax', 'inventory'];
const PREFIX = 'E2EIMP';
const ROWS = [{ line: 1, name: `${PREFIX} Croquetas`, sku: `${PREFIX}-CROQ`, price: '6,50', tax_category_key: 'restaurant.food' }];

function cleanUp(): void {
  const products = `select id from inventory_product where sku like '${PREFIX}%'`;
  psql(
    [
      `delete from inventory_stockmovement where product_id in (${products})`,
      `delete from inventory_product where sku like '${PREFIX}%'`,
    ].join('; '),
  );
}

cardSpec(NEEDED, cleanUp);

function productsImported(): string {
  return psql(`select count(*) from inventory_product where sku like '${PREFIX}%' and not is_deleted`).trim();
}

/** The card asks no word and «Run» is ready at once, at each size, saved as `<name>-<size>`. */
async function oneTapAtEachSize(page: Page, name: string): Promise<void> {
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await expect(card(page)).toContainText(`${PREFIX} Croquetas`);
    await expect(card(page).locator('[data-testid="assistant-confirm-input"]')).toHaveCount(0);
    await expect(card(page).locator('[data-testid="assistant-confirm-submit"] button')).toBeEnabled();
    await untilStill(page);
    await capture(page, `hub-3945-${name}-${vp.label}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test('INVENTORY-F09 BASE-F98 — importing products through the assistant takes one tap, the rehearsal too', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  await openPanelAtTheDesk(page);

  await fieldsOf(page, 'inventory__product__bulk_create', { rows: ROWS, dry_run: true });
  await oneTapAtEachSize(page, 'rehearsal');
  await cancel(page);
  expect(productsImported()).toBe('0');

  await fieldsOf(page, 'inventory__product__bulk_create', { rows: ROWS });
  await oneTapAtEachSize(page, 'import');
  await decide(page, 'submit');
  await expect.poll(productsImported).toBe('1');
  await context.close();
});
