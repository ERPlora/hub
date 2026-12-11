// On a narrow sheet (a phone, or a tablet standing with the assistant's panel open), the total and the sheet's button
// stay at its foot, and the notice that a row was removed, with its «Undo», comes up above that foot instead of over
// its button: «Save» tapped right after removing a row saves the quote without it. The sheet of a manual invoice has
// the same foot, and its notice sits above it too.
// flow: INVOICE-F36, INVOICE-F38
import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { deleteQuotes, pickInMenu } from './invoice-helpers';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { toastAnimationsRunning, toastSaying } from './toast-helpers';
import { openAssistant } from './topbar';

const RUN = stamp();
const CUSTOMER = `e2e Aviso ${RUN}`;

type Size = { width: number; height: number };
const NARROW: { label: string; name: string; size: Size; panel: boolean }[] = [
  { label: 'on a phone', name: 'phone', size: { width: 375, height: 667 }, panel: false },
  { label: 'on a tablet standing with the assistant open', name: 'tablet-panel', size: { width: 800, height: 1241 }, panel: true },
];

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like '${CUSTOMER}%'`);
});

/** Writes an item on the row `uid` of the sheet's table. */
async function writeItem(sheet: Locator, uid: number, description: string, price: string): Promise<void> {
  await sheet.locator(`[data-testid=sheet-row-${uid}-description]`).fill(description);
  await sheet.locator(`[data-testid=sheet-row-${uid}-qty]`).fill('1');
  await sheet.locator(`[data-testid=sheet-row-${uid}-price]`).fill(price);
}

/** Removes the row `uid` with its «⋮ › Remove» and waits for the notice that says so to stop coming in. */
async function removeRow(page: Page, sheet: Locator, uid: number): Promise<Locator> {
  await pickInMenu(page, sheet.locator(`[data-testid=sheet-row-${uid}-more]`), `sheet-row-${uid}-menu`, 'remove');
  await expect(sheet.locator(`[data-testid=sheet-row-${uid}]`)).toHaveCount(0);
  const notice = toastSaying(page, 'Row removed');
  await expect(notice).toBeVisible();
  await expect.poll(() => toastAnimationsRunning(page), { message: 'the notice has come in' }).toBe(0);
  return notice;
}

/** The pill of the notice ends above the sheet's foot, so nothing of the foot is under it. */
async function expectAboveFoot(sheet: Locator, notice: Locator): Promise<void> {
  const foot = sheet.locator('.sheet-foot');
  await expect(foot).toBeVisible();
  await expect(async () => {
    const pill = (await notice.locator('.ep-toast__body').boundingBox())!;
    const bar = (await foot.boundingBox())!;
    expect(pill.y + pill.height, 'the notice ends above the sheet’s foot').toBeLessThanOrEqual(bar.y);
  }).toPass({ intervals: [100, 250], timeout: 2_000 });
}

/** What the screen shows now, kept with the test's results: the notice lives 3 s, too short to wait for stillness. */
async function keep(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
}

/** A tap at the middle of `target`, as a finger does it: on whatever is painted there. */
async function tap(page: Page, target: Locator): Promise<void> {
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

for (const { label, name, size, panel } of NARROW) {
  test(`INVOICE-F36 ${label}: «Save» tapped right after removing a row saves the quote without it`, async ({ page }) => {
    await page.setViewportSize(size);
    await login(page, A, '/invoice/quotes/new');
    const sheet = shown(page);
    await sheet.locator('[data-testid=sheet-customer-name]').fill(`${CUSTOMER} ${name}`);
    await writeItem(sheet, 1, 'Painting', '100');
    await sheet.locator('[data-testid=sheet-add-item]').click();
    await writeItem(sheet, 2, 'Transport', '50');
    if (panel) await openAssistant(page);
    await expect(sheet.locator('[data-testid=quote-sheet-foot-total]')).toContainText(/181[.,]50/);

    const notice = await removeRow(page, sheet, 2);
    await expectAboveFoot(sheet, notice);
    await keep(page, `INVOICE-F36-removed-row-notice-${name}`);

    await tap(page, sheet.locator('[data-testid=quote-sheet-save]'));
    await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}$/);
    const id = page.url().split('/').at(-1) ?? '';
    const saved = await api<{ lines: { description: string }[] }>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${id}`);
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
    expect(saved.data.lines.map((line) => line.description)).toEqual(['Painting']);
  });
}

test('INVOICE-F38 on a phone: the notice of a row removed from a manual invoice sits above the sheet’s foot', async ({ page }) => {
  await page.setViewportSize(NARROW[0].size);
  await login(page, A, '/invoice/invoices/new');
  await saveSessionForTheSweep(page.context());
  const sheet = shown(page);
  await writeItem(sheet, 1, 'Painting', '100');
  await sheet.locator('[data-testid=sheet-add-item]').click();
  await writeItem(sheet, 2, 'Transport', '50');
  await expect(sheet.locator('[data-testid=invoice-sheet-foot-total]')).toContainText(/181[.,]50/);

  const notice = await removeRow(page, sheet, 2);
  await expectAboveFoot(sheet, notice);
  await keep(page, 'INVOICE-F38-removed-row-notice-phone');
});
