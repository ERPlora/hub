// EXPENSE-F04 on a tablet: the review of an expense lays out by the width of its own box, not the window's. With the
// whole tablet the document and the form sit side by side; with the assistant docked beside the screen, which leaves
// the review about 460 px, the document goes above the form and folds away, as on a phone.
import { expect, type Locator, test } from '@playwright/test';

import { capture } from './captures';
import { expenseToReview, forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { signedInSpanish } from './login';
import { shown } from './page-on-view';
import { settled } from './still';
import { openAssistant } from './topbar';

const KEY = `beside-${Date.now()}`;
let id = '';

appsOnForTheFile(['invoice', 'expense']);

test.beforeAll(() => {
  id = expenseToReview(KEY, 'receipt', `Kiosco ${KEY}`);
});

test.afterAll(() => forgetExpenses([KEY]));

async function above(document: Locator, form: Locator): Promise<boolean> {
  const [doc, pane] = await Promise.all([document.boundingBox(), form.boundingBox()]);
  if (!doc || !pane) throw new Error('the document or the form is not on view');
  return doc.y + doc.height <= pane.y + 1;
}

test('EXPENSE-F04: on a tablet the document sits beside the form, and beside the assistant it goes above it and folds', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 820, height: 1180 }, `/expense/expenses/${id}`);
  const review = shown(page);
  const document = review.locator('.expense-document');
  const form = review.locator('.expense-review__form-pane');
  const toggle = review.getByTestId('expense-document-toggle');
  await expect(review.getByTestId('expense-form-supplier')).toBeVisible();
  await settled(page);
  expect(await above(document, form), 'the whole tablet: the document beside the form').toBe(false);
  await expect(toggle, 'side by side, the document does not fold').toBeHidden();

  await openAssistant(page);
  await expect(page.locator('html')).toHaveClass(/assistant-docked/);
  await settled(page);
  expect(await above(document, form), 'beside the assistant: the document above the form').toBe(true);
  await expect(toggle, 'above the form, the document folds as on a phone').toBeVisible();
  await capture(page, 'expense-review-beside-assistant');
  await toggle.click();
  await expect(review.getByTestId('expense-document-stage')).toHaveCount(0);
  await expect(review.getByTestId('expense-form-supplier')).toBeInViewport();
  await capture(page, 'expense-review-beside-assistant-folded');
  await context.close();
});
