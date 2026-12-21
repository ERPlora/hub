// flow: FLOW-F11 INVENTORY-F09 INVENTORY-F10 — importing products or categories is confirmed with one tap, so an
// automation may do it too, as it may add several tables or team members at once: «Qué hacer» offers both imports by
// their words in Spanish, never by their internal names. Nothing is saved. Each width leaves its capture of the list.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { goesByItsWords, inSpanishEditor } from './flow-flows-helpers';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';

const IMPORTS: Array<[string, string]> = [
  ['inventory.product.bulk_create', 'Importar productos'],
  ['inventory.category.bulk_create', 'Importar categorías de productos'],
];

for (const size of VIEWPORTS) {
  test(`FLOW-F11: an automation may import products and categories, named in Spanish, at ${size.label}`, async ({ browser }) => {
    await inSpanishEditor(browser, size, async (page, editor) => {
      await editor.locator('[data-testid=flow-editor-add-command]').click();
      await goesByItsWords(page, 'flow-step-action-s1', 'bulk_create', 'Importar', IMPORTS);
      await expect(page.locator('[data-testid="flow-step-action-s1-option-inventory.product.bulk_create"]')).toContainText(
        'Inventario',
      );
      await noHorizontalScroll(page, size.label);
      await capture(page, `FLOW-F11-inventory-imports-${size.label}`);
    });
  });
}
