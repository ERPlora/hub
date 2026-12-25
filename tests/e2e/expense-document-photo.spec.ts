// EXPENSE-F04: the photo of a receipt or an invoice keeps its proportions in its expense, beside the form and above
// it, also zoomed in. Beside the form, the box of the document stretched the photo down to the bottom of its column,
// and the letters came out tall and narrow; zoomed in, its left side was cut off and could not be scrolled to.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish, TABLET } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { settled } from './still';

const NAME = `receipt-photo-${Date.now()}.png`;
/** A tablet held upright, the QA's tablet held sideways and a low phone. */
const SIZES = [{ width: 820, height: 1180 }, TABLET, { width: 375, height: 667 }] as const;

appsOnForTheFile(['invoice', 'expense']);
test.afterAll(() => psql(`delete from expense_expense where file_name = '${NAME}'`));

/** A photo of a till receipt, taller than wide: a 600 × 800 PNG, in base64. It shows `NAME`, so no run uploads the
 *  same file as an earlier one, which the Hub would take as that one's expense. */
function receiptPhoto(page: Page): Promise<string> {
  return page.evaluate((name) => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 800;
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('this browser draws no canvas');
    pen.fillStyle = 'white';
    pen.fillRect(0, 0, 600, 800);
    pen.fillStyle = 'black';
    pen.font = '48px serif';
    pen.fillText('BAR PEPE', 24, 72);
    pen.font = '28px serif';
    pen.fillText('2 x Café 3,00 €', 24, 140);
    pen.fillText('TOTAL 3,00 €', 24, 190);
    pen.font = '14px monospace';
    pen.fillText(name, 24, 770);
    return canvas.toDataURL('image/png').split(',')[1];
  }, NAME);
}

/** How wide the photo shows for its height, how wide it is for its height, and how wide it shows. */
function proportions(image: Locator): Promise<{ shown: number; own: number; width: number }> {
  return image.evaluate((element: HTMLImageElement) => {
    const box = element.getBoundingClientRect();
    return { shown: box.width / box.height, own: element.naturalWidth / element.naturalHeight, width: box.width };
  });
}

/** How much of the photo lies past the left edge of its box with the box scrolled all the way left: what no one can
 *  scroll to. */
async function cutOnTheLeft(stage: Locator, image: Locator): Promise<number> {
  await stage.evaluate((element) => {
    element.scrollLeft = 0;
  });
  const [box, photo] = await Promise.all([stage.boundingBox(), image.boundingBox()]);
  if (!box || !photo) throw new Error('the document is not on view');
  return box.x - photo.x;
}

test('EXPENSE-F04: the photo of a receipt keeps its proportions on a tablet and a phone, also zoomed in', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, SIZES[0], '/expense/expenses');
  try {
    const content = await receiptPhoto(page);
    const kept = await api(context, A, 'POST', '/expense/expenses/upload', { name: NAME, content_base64: content });
    expect(kept.status).toBe(200);
    // Confirmed straight in the database: how it is read and reviewed is another flow.
    const id = psql(
      `update expense_expense set status = 'confirmed', kind = 'receipt', supplier_name = 'Bar Pepe', ` +
        "issue_date = '2026-03-14', total = 300, registry_year = 1992, registry_number = (select coalesce(max(registry_number), 0) " +
        `+ 1 from expense_expense where registry_year = 1992), confirmed_at = now() where file_name = '${NAME}' returning id`,
    ).trim().split('\n')[0];
    await page.goto(`/expense/expenses/${id}`);
    await saveSessionForTheSweep(context);
    const stage = shown(page).getByTestId('expense-document-stage');
    const image = stage.getByTestId('expense-document-image');
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(600);

    for (const size of SIZES) {
      const label = `${size.width}x${size.height}`;
      await page.setViewportSize(size);
      await settled(page);
      const fit = await proportions(image);
      expect(fit.shown, `${label}: the photo as wide for its height as it is`).toBeCloseTo(fit.own, 2);
      await capture(page, `expense-document-photo-${label}`);

      await shown(page).getByTestId('expense-document-zoom-in').click();
      await settled(page);
      const zoomed = await proportions(image);
      expect(zoomed.width, `${label}: zoomed in, the photo grows`).toBeGreaterThan(fit.width);
      expect(zoomed.shown, `${label}: zoomed in, the photo as wide for its height as it is`).toBeCloseTo(fit.own, 2);
      expect(await cutOnTheLeft(stage, image), `${label}: zoomed in, the photo scrolls to its left edge`).toBeLessThanOrEqual(0);
      await capture(page, `expense-document-photo-zoomed-${label}`);
      await shown(page).getByTestId('expense-document-zoom-out').click();
    }
  } finally {
    await context.close();
  }
});
