// EXPENSE-F04: in the review of an expense, the «+» that adds a VAT line sits in the row of «Tipos de IVA», inside its
// group, and never over the withholding fields under it, with and without VAT lines and at the three sizes.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { signedInSpanish } from './login';
import { scrolledTo, testid, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { untilStill } from './still';

const KEY = `vat-add-${Date.now()}`;
const RECEIPT = `${KEY}-receipt`;
const INVOICE = `${KEY}-invoice`;
const ids: Record<string, string> = {};

test.describe.configure({ mode: 'serial' });
appsOnForTheFile(['invoice', 'expense']);

function toReview(key: string, kind: 'receipt' | 'invoice'): string {
  return `insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date, total,
    withholding_amount, category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure,
    reading_attempts, created_at, updated_at) values (gen_random_uuid(), '${kind}', 'to_review', 'Papelería ${key}', '',
    '', current_date, 1210, 0, '', false, 'e2e/${key}.pdf', '${key}.pdf', 'application/pdf', 100,
    md5('${key}a') || md5('${key}b'), '', 1, now(), now()) returning id`;
}

test.beforeAll(() => {
  ids[RECEIPT] = psql(toReview(RECEIPT, 'receipt')).trim().split('\n')[0];
  ids[INVOICE] = psql(toReview(INVOICE, 'invoice')).trim().split('\n')[0];
  psql(`insert into expense_expensetaxline (id, expense_id, base, rate, tax, position)
    values (gen_random_uuid(), '${ids[INVOICE]}', 1000, 21, 210, 0)`);
});

test.afterAll(() => {
  psql(`delete from expense_expensetaxline where expense_id in ('${ids[RECEIPT]}', '${ids[INVOICE]}')`);
  forgetExpenses([RECEIPT, INVOICE]);
});

/** Whether the «+» lies inside its group, right of the title in the title's row, and the withholding fields whose box
 *  (with its raised label) it covers. */
async function vatAddLayout(page: Page): Promise<{ inGroup: boolean; besideTitle: boolean; covered: string[] }> {
  const add = testid(page, 'expense-vat-add');
  const fields = [testid(page, 'expense-form-withholding-rate'), testid(page, 'expense-form-withholding-amount')];
  await scrolledTo(add);
  await untilStill(page);
  const handles = await Promise.all(fields.map((field) => field.elementHandle()));
  return add.evaluate((button, below) => {
    const own = button.getBoundingClientRect();
    const group = button.closest('fieldset')?.getBoundingClientRect();
    const title = button.closest('fieldset')?.querySelector('legend')?.getBoundingClientRect();
    const inGroup = !!group && own.top >= group.top && own.bottom <= group.bottom && own.left >= group.left && own.right <= group.right;
    const besideTitle = !!title && title.top >= own.top && title.bottom <= own.bottom && title.right <= own.left + 1;
    const covered = below.flatMap((field) => {
      if (!field) return ['missing field'];
      const box = field.getBoundingClientRect();
      const top = Math.min(box.top, field.querySelector('.label-text')?.getBoundingClientRect().top ?? box.top);
      const over = own.top < box.bottom && own.bottom > top && own.left < box.right && own.right > box.left;
      return over ? [field.getAttribute('data-testid') ?? field.tagName] : [];
    });
    return { inGroup, besideTitle, covered };
  }, handles);
}

for (const [name, key] of [['without VAT lines', RECEIPT], ['with a VAT line', INVOICE]] as const) {
  test(`EXPENSE-F04: the «+» of «Tipos de IVA» keeps to its row, ${name}`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, `/expense/expenses/${ids[key]}`);
    await expect(testid(page, 'expense-vat-add')).toBeVisible();
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      const layout = await vatAddLayout(page);
      expect.soft(layout.inGroup, `${size.label}: the «+» inside «Tipos de IVA»`).toBe(true);
      expect.soft(layout.besideTitle, `${size.label}: the «+» right of the title, in its row`).toBe(true);
      expect.soft(layout.covered, `${size.label}: withholding fields under the «+»`).toEqual([]);
      await capture(page, `expense-review-vat-add-${key === RECEIPT ? 'none' : 'line'}-${size.label}`);
    }
    await context.close();
  });
}
