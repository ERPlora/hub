// EXPENSE-F04 on a phone: the review shows the document above the form, in a room of its own, and the whole screen
// scrolls past both. On a short phone the document's box shrank below what it shows and the document lay over the form:
// over «Tipo de documento» and the warning «Posible duplicado», of which only the icon showed.
import { expect, type Locator, test } from '@playwright/test';

import { capture } from './captures';
import {
  documentPdfs,
  expectReviewFilledByReading,
  expectReviewWhileReading,
  forgetExpenses,
  insertExpense,
  readingSpec,
  uploaded,
} from './expense-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { settled } from './still';

const PHONE = { width: 375, height: 667 };
const RUN = Date.now();
const NAME = `expense-phone-${RUN}.pdf`;
/** A confirmed invoice with the supplier, number and year the reading gives the upload: it makes it a possible duplicate. */
const TWIN = `phone-twin-${RUN}`;

readingSpec();

test.beforeAll(() => insertExpense(TWIN, 'E2E-2026-01', { supplier: 'Iberdrola Clientes', day: "'2026-12-05'" }));

test.afterAll(() => {
  psql(`delete from expense_expensetaxline where expense_id in (select id from expense_expense where file_name = '${NAME}')`);
  psql(`delete from expense_expense where file_name = '${NAME}'`);
  forgetExpenses([TWIN]);
});

/** Whether what the page shows at the middle of `part` is `part` itself, and not something laid over it. */
function onTop(part: Locator): Promise<boolean> {
  return part.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return top !== null && (element === top || element.contains(top));
  });
}

test('EXPENSE-F04: on a phone the document of the review sits above the form, never over it', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, PHONE, '/expense/expenses?period=all');
  try {
    await saveSessionForTheSweep(context);
    const view = shown(page);
    await expect(view.locator('.data-table')).toBeVisible();
    const kept = uploaded(page, 1);
    await view.getByTestId('expense-file-input').setInputFiles(await documentPdfs(context, [NAME]));
    await kept;
    await expectReviewWhileReading(page, NAME);
    await expectReviewFilledByReading(page);
    const duplicate = view.getByText('Posible duplicado', { exact: true });
    await expect(duplicate).toBeVisible();
    await settled(page);

    const [stage, form] = await Promise.all([
      view.getByTestId('expense-document-stage').boundingBox(),
      view.locator('.expense-review__form-pane').boundingBox(),
    ]);
    if (!stage || !form) throw new Error('the document or the form is not on view');
    expect(stage.y + stage.height, 'the document ends before the form starts').toBeLessThanOrEqual(form.y + 1);
    await capture(page, 'expense-review-phone-document-375x667');
    for (const part of [duplicate, view.getByText('Tipo de documento', { exact: true })]) {
      await part.scrollIntoViewIfNeeded();
      expect(await onTop(part), `${await part.textContent()} is not under the document`).toBe(true);
    }
    await capture(page, 'expense-review-phone-form-375x667');
    expect(await horizontalOverflow(page)).toBe(0);
  } finally {
    await context.close();
  }
});
