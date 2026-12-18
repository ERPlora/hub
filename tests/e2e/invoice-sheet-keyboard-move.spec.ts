// A block of a quote's sheet moved with the keyboard alone, at the desktop's size and the tablet's: «Payment terms»
// goes from under the totals to above the table and back, its handle keeping the focus all the way; Space drops it
// there and Escape puts it back, and the screen reader hears each step. No key reaches the page meanwhile: no row is
// added to the table and nothing asks to discard the changes.
// flow: INVOICE-F36
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { pickInMenu } from './invoice-helpers';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';

const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '820', width: 820, height: 1180 },
] as const;

/** Whether `block` is painted above the sheet's table, or under its totals. */
async function aboveTheTable(sheet: Locator, block: Locator): Promise<boolean> {
  const table = sheet.locator('[data-testid=sheet-totals]');
  return block.evaluate((node, totals) => !!(node.compareDocumentPosition(totals as Node) & Node.DOCUMENT_POSITION_FOLLOWING), await table.elementHandle());
}

/** A key on whatever holds the focus; the handle keeps it, and the live region says `heard`. */
async function press(page: Page, sheet: Locator, key: string, heard: string): Promise<void> {
  await page.keyboard.press(key);
  await expect(sheet.locator('[data-testid=sheet-blocks-live]')).toHaveText(heard);
  await expect(sheet.locator('[data-testid=sheet-block-3-handle]')).toBeFocused();
}

for (const size of SIZES) {
  test(`INVOICE-F36 at ${size.label}: a block crosses the table with the keyboard, keeps its handle's focus, and Space drops it`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes/new');
    await saveSessionForTheSweep(page.context());
    const sheet = shown(page);
    await expect(sheet.locator('[data-testid=sheet-heading]')).toHaveText('Quote');
    await pickInMenu(page, sheet.locator('[data-testid=sheet-insert-before-start]'), 'sheet-insert-before-start-menu', 'text');
    await sheet.locator('[data-testid=sheet-block-2-title]').fill('Object');
    await sheet.locator('[data-testid=sheet-block-2-body]').fill('Move the online shop to the new server.');
    await pickInMenu(page, sheet.locator('[data-testid=sheet-insert-after-start]'), 'sheet-insert-after-start-menu', 'payment');
    const payment = sheet.locator('[data-testid=sheet-block-3]');
    expect(await aboveTheTable(sheet, payment)).toBe(false);
    const rows = await sheet.locator('.sheet-row:not(.sheet-row--head)').count();

    await sheet.locator('[data-testid=sheet-block-3-handle]').focus();
    await press(page, sheet, 'Space', 'Payment terms lifted. Use the arrow keys to move it, Space to drop it and Escape to cancel.');
    await press(page, sheet, 'ArrowUp', 'Position 2 of 3.');
    expect(await aboveTheTable(sheet, payment), 'above the table').toBe(true);
    await press(page, sheet, 'Space', 'Payment terms dropped at position 2 of 3.');
    await capture(page, `INVOICE-F36-keyboard-move-${size.width}x${size.height}`);

    await press(page, sheet, 'Space', 'Payment terms lifted. Use the arrow keys to move it, Space to drop it and Escape to cancel.');
    await press(page, sheet, 'ArrowDown', 'Position 3 of 3.');
    expect(await aboveTheTable(sheet, payment), 'under the totals').toBe(false);
    await press(page, sheet, 'Space', 'Payment terms dropped at position 3 of 3.');

    await press(page, sheet, 'Space', 'Payment terms lifted. Use the arrow keys to move it, Space to drop it and Escape to cancel.');
    await press(page, sheet, 'ArrowUp', 'Position 2 of 3.');
    await press(page, sheet, 'Escape', 'Move cancelled: Payment terms is back at position 3.');
    expect(await aboveTheTable(sheet, payment), 'back under the totals').toBe(false);

    await expect(sheet.locator('.sheet-row:not(.sheet-row--head)'), 'no key added a row').toHaveCount(rows);
    await expect(page.locator('ion-modal, ion-alert').filter({ visible: true }), 'nothing asks to discard the changes').toHaveCount(0);
    await expect(page).toHaveURL(/\/invoice\/quotes\/new$/);
  });
}
