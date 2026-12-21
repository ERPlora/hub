// The kinds of cell the lists paint by themselves, each on the screen that shows it, at 1280, 820 and 390: the labels of
// «Comes with» (Apps), an amount with what was given back under it (Redsys), a day long or in figures (Expenses), a
// person with their avatar (Employees) and a long text on one line (Failed events). What does not fit gives way in the
// row without being cut, and shows whole once the row opens. A button of the row never opens the record.
// flow: BASE-F19, BASE-F43, BASE-F81, REDSYS-F08, EXPENSE-F04
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { failedId, forgetFailed, plantFailed } from './failed-events';
import { forgetExpenses, insertExpense } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { openedRow } from './opened-row';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { psql } from './psql';
import { forgetPayments, insertPayment, insertRefund } from './redsys-payments';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { settled } from './still';

const SIZES = [
  { width: 1280, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
] as const;
const TAG = 'e2e-list-cell-types';
const RUN = stamp();
/** A name longer than its column: the table lends the day the room that a short one leaves, and the day never goes short. */
const SUPPLIER = 'Distribuciones Hosteleras del Mediterráneo';
const ORDER = `340${String(Date.now()).slice(-9)}`;

appsOnForTheFile(['redsys', 'expense']);
test.beforeAll(() => {
  forgetFailed(TAG, ['a']);
  insertExpense(`${RUN}1`, `C-${RUN}-1`, { day: "date '2026-09-30'", supplier: SUPPLIER, total: 1234567 });
  insertExpense(`${RUN}2`, `C-${RUN}-2`, { day: "date '2026-05-01'", supplier: SUPPLIER });
});
test.afterAll(() => {
  forgetFailed(TAG, ['a']);
  forgetPayments([ORDER]);
  forgetExpenses([`${RUN}1`, `${RUN}2`]);
});

/** `path` of `a` in Spanish, as its owner sees it. */
async function screen(browser: Parameters<typeof localOwner>[0], path: string): Promise<{ page: Page; close: () => Promise<void> }> {
  const { context, page } = await localOwner(browser, SIZES[0], { language: 'es' });
  await page.goto(`${A}${path}`);
  return { page, close: () => context.close() };
}

/** The screen at `size`, still, with nothing past its right edge. */
async function at(page: Page, size: (typeof SIZES)[number]): Promise<void> {
  await page.setViewportSize(size);
  await settled(page);
  expect(await horizontalOverflow(page), `nothing runs past the right edge at ${size.width}`).toBe(0);
}

/** The column of `row`: its cell in the row or, when it does not fit, its field under it. */
async function columnOf(page: Page, row: Locator, key: string): Promise<{ value: Locator; under: boolean }> {
  const cell = row.locator(`[data-column="${key}"]`);
  if (await cell.count()) return { value: cell, under: false };
  return { value: (await openedRow(page, row)).locator(`[data-field="${key}"]`), under: true };
}

/** The texts of the parts of a cell on screen, and whether each is inside the cell. What gave way is not on screen. */
const onScreen = (cell: Locator, parts: string) =>
  cell.evaluate((el, selector) => {
    const box = el.getBoundingClientRect();
    return [...el.querySelectorAll<HTMLElement>(selector)]
      .filter((part) => !part.classList.contains('data-table__gave-way'))
      .map((part) => ({ text: (part.textContent ?? '').trim(), inside: part.getBoundingClientRect().right <= box.right + 1 && part.scrollWidth <= part.clientWidth + 1 }));
  }, parts);

/** What the column `key` of `row` says on screen as the window narrows from `from` to `to` px four at a time, each text with
 *  whether something gave way for it: what leaves and what stays depends on the fonts of the machine and on the side menu,
 *  folded or whole, so the widths are walked and not named. Nowhere is it cut. */
async function givesWay(page: Page, row: Locator, key: string, [from, to]: readonly [number, number]): Promise<Map<string, boolean>> {
  const seen = new Map<string, boolean>();
  for (let width = from; width >= to; width -= 4) {
    await page.setViewportSize({ width, height: SIZES[0].height });
    await settled(page);
    const cell = row.locator(`[data-column="${key}"]`);
    if (!(await cell.count())) continue;
    const state = await cell.evaluate((el) => {
      const right = el.getBoundingClientRect().right;
      const parts = [...el.querySelectorAll('.data-table__figure, .data-table__short, .data-table__secondary')].filter((part) => !part.classList.contains('data-table__gave-way'));
      const said = el.querySelector('.data-table__text')!.cloneNode(true) as HTMLElement;
      said.querySelectorAll('.data-table__gave-way').forEach((part) => part.remove());
      return { says: (said.textContent ?? '').trim(), gave: el.querySelector('.data-table__gave-way') !== null, inside: parts.every((part) => part.getBoundingClientRect().right <= right + 1) };
    });
    expect(state.inside, `${key} is whole at ${width}`).toBe(true);
    seen.set(state.says, state.gave);
  }
  return seen;
}

test('BASE-F19 — «Viene con» is a label per app, with «+N» for the ones that do not fit and all of them once the row opens', async ({ browser }) => {
  const { page, close } = await screen(browser, '/apps#all');
  try {
    for (const size of SIZES) {
      await at(page, size);
      const row = shown(page).locator('[data-testid="apps-row"][data-id="sale"]');
      await expect(row).toBeVisible();
      const { value, under } = await columnOf(page, row, 'requires');
      const all = await value.locator('.data-table__tag:not([aria-hidden])').allTextContents();
      expect(all.length, 'the app needs several others').toBeGreaterThan(1);
      const seen = await onScreen(value, '.data-table__tag');
      const rest = seen.find((tag) => tag.text.startsWith('+'));
      expect(seen.filter((tag) => tag !== rest).length + Number(rest?.text ?? 0), `every app is shown or counted at ${size.width}`).toBe(all.length);
      expect(seen.every((tag) => tag.inside), `no label is cut at ${size.width}: ${JSON.stringify(seen)}`).toBe(true);
      if (under) expect(rest, 'under the row there is nothing left to count').toBeUndefined();
      await capture(page, `LIST-CELLS-tags-${size.width}`);
    }
  } finally {
    await close();
  }
});

test('REDSYS-F08 — what was given back stands under the amount, and the amount is never the one that leaves', async ({ browser }) => {
  const id = insertPayment(ORDER, 'paid', false);
  insertRefund(id, 115000, '0000', 'refunded');
  psql(`update redsys_refund set status = 'done' where payment_id = '${id}'`);
  // Paid on another day: a day with its time fills its column, which has no room to lend the amount.
  psql(`update redsys_payment set amount = 125000, created_at = '2026-11-30 21:05+01' where id = '${id}'`);
  const { page, close } = await screen(browser, '/redsys/payments');
  try {
    await testid(page, 'redsys-payments-search').locator('input').fill(ORDER);
    for (const size of SIZES) {
      await at(page, size);
      const row = shown(page).locator(`[data-testid="redsys-payments-row"][data-id="${id}"]`);
      await expect(row).toBeVisible();
      const { value } = await columnOf(page, row, 'amount');
      const text = value.locator('.data-table__text');
      await expect(text).toContainText('1.250,00');
      await expect(text).toHaveAttribute('title', /1\.250,00.*·.*1\.150,00/);
      expect(await text.evaluate((el) => el.querySelector('.data-table__gave-way') !== null || el.scrollWidth <= el.clientWidth), `the amount is whole at ${size.width}`).toBe(true);
      await capture(page, `LIST-CELLS-amount-${size.width}`);
    }
    const row = shown(page).locator(`[data-testid="redsys-payments-row"][data-id="${id}"]`);
    const amounts = await givesWay(page, row, 'amount', [640, 380]);
    expect(new Set(amounts.values()), 'the second figure leaves in a narrow column and comes back').toEqual(new Set([true, false]));
  } finally {
    await close();
  }
});

test('EXPENSE-F04 — the date of an expense is long or in figures, the same in every row, and a button of the row never opens it', async ({ browser }) => {
  const { page, close } = await screen(browser, '/expense/expenses?period=all');
  try {
    await testid(page, 'expense-table-search').locator('input').fill(`C-${RUN}`);
    const rows = testid(page, 'expense-table-row');
    await expect(rows).toHaveCount(2);
    for (const size of SIZES) {
      await at(page, size);
      const days: string[] = [];
      for (const row of [rows.first(), rows.last()]) {
        const { value, under } = await columnOf(page, row, 'issue_date');
        const short = value.locator('.data-table__short');
        days.push((await short.count()) ? await short.innerText() : await value.locator('.data-table__text').innerText());
        if (under) expect(await short.count(), 'whole under the row').toBe(0);
      }
      expect([['1 may 2026', '30 sept 2026'], ['1/5/26', '30/9/26']], `one way of writing the day at ${size.width}`).toContainEqual(days.sort());
      await capture(page, `LIST-CELLS-date-${size.width}`);
    }
    const day = await givesWay(page, rows.first(), 'issue_date', [800, 560]);
    expect(Object.fromEntries(day), 'the day goes short in a narrow column, in figures, and long again').toEqual({ '1 may 2026': false, '1/5/26': true });
    await at(page, SIZES[0]);
    await rows.first().locator('ion-button button').first().focus();
    await page.keyboard.press('Enter');
    await expect(rows.first().locator('[data-column="paid"]')).toContainText('Pagada');
    await expect(page, 'Enter on the button paid it and opened nothing').toHaveURL(/\/expense\/expenses\?/);
  } finally {
    await close();
  }
});

test('BASE-F81 — a person of the business has their avatar and, on their own row, «Tú» under the name', async ({ browser }) => {
  const { page, close } = await screen(browser, '/employees');
  try {
    for (const size of SIZES) {
      await at(page, size);
      const mine = testid(page, 'people-row').filter({ has: page.locator('[data-testid="people-you"]') });
      await expect(mine.locator('.user-avatar')).toBeVisible();
      await expect(mine.locator('[data-testid="people-you"]')).toHaveText('Tú');
      const [name] = await onScreen(mine.locator('[data-column="name"]'), '.data-table__identity-title');
      expect(name.inside, `the name is whole at ${size.width}`).toBe(true);
      await capture(page, `LIST-CELLS-person-${size.width}`);
    }
  } finally {
    await close();
  }
});

test('BASE-F43 — a long error keeps its row on one line and shows whole once the row opens', async ({ browser }) => {
  const error = `${TAG}: ${'the issuer is not set up yet, '.repeat(8)}try again`;
  plantFailed(TAG, 'a', error);
  const { page, close } = await screen(browser, '/system#events');
  try {
    const row = shown(page).locator(`[data-testid="failed-events-row"][data-id="${failedId(error)}"]`);
    await expect(row).toBeVisible();
    for (const size of SIZES) {
      await at(page, size);
      const { value, under } = await columnOf(page, row, 'last_error');
      const text = value.locator('.data-table__text');
      await expect(text).toHaveText(error);
      const lines = await text.evaluate((el) => Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight || '20')));
      if (under) expect(await text.evaluate((el) => el.scrollWidth <= el.clientWidth), `whole under the row at ${size.width}`).toBe(true);
      else expect(lines, `one line in the row at ${size.width}`).toBe(1);
      await capture(page, `LIST-CELLS-long-${size.width}`);
    }
  } finally {
    await close();
  }
});
