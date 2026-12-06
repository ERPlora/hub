// flow: UI DataTable column widths — in Cart & Checkout › Orders, the Email column must not cut «ana@example.c…» while
// the row has room to spare (hub#110). Every column but the first is as wide as its minimum and the first takes what is
// left, so an Email column at the default minimum cut every address while the number had room to spare: the column
// keeps the room of a usual address. At 834 and 1440 every column is in the table, nothing is cut and nothing scrolls
// sideways; an address no list holds whole is cut with «…» and its title, only it; on a phone the email waits under the
// row, whole when the row opens.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { record, shot } from './captures';
import { horizontalOverflow, shown } from './page-on-view';
import { untilStill } from './still';
import { cleanUp, code, orderFrom, signedIn, VIEWPORTS } from './cart-checkout-helpers';
import { steady } from './table-columns';
import { openRowUnder } from './opened-row';

const KEY = 'FIX-UI-DATATABLE-EMAIL-COLUMN-834';
const TABLE = 'cart-checkout-orders';
const EMAILS = ['ana.garcia@example.com', 'bea@example.com', 'carlos.ruiz@example.com'];
/** An address no list at 834px holds whole next to its other four columns. */
const TOO_LONG = 'fix.ui.datatable.email.column.834.a.really.long.address@example.com';

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

/** The orders list once it shows every seeded email and stands still. */
async function listWith(page: Page, emails: string[]): Promise<Locator> {
  await page.goto('/cart_checkout/orders');
  const view = shown(page);
  for (const email of emails) await expect(view.locator(`[data-testid=${TABLE}-row]`, { hasText: email }).first()).toBeVisible();
  await untilStill(page);
  return view.locator('.data-table__table').first();
}

/** The headers of the table and, for each, the texts its header and its cells cut. */
function cuts(table: Locator): Promise<Array<{ label: string; cut: string[] }>> {
  return table.evaluate((root) => {
    const cut = (el: Element | null) => !!el && el.scrollWidth > el.clientWidth;
    const columns = [...root.querySelectorAll('thead th.data-table__cell--header:not(.data-table__cell--expand):not(.data-table__cell--actions)')];
    const rows = [...root.querySelectorAll('tbody tr.data-table__row')];
    return columns.map((header, index) => {
      const texts = rows.map((row) => row.querySelectorAll(':scope > th, :scope > td.data-table__cell:not(.data-table__cell--expand):not(.data-table__cell--actions)')[index]);
      return {
        label: header.textContent?.trim() ?? '',
        cut: [
          ...(cut(header.querySelector('span')) ? [`header ${header.textContent?.trim()}`] : []),
          ...texts.flatMap((cell) => [...(cell?.querySelectorAll('.data-table__text') ?? [])].filter(cut).map((text) => text.textContent?.trim() ?? '')),
        ],
      };
    });
  });
}

for (const [label, viewport] of [
  ['834', VIEWPORTS.tablet],
  ['1440', VIEWPORTS.desktop],
] as const) {
  test(`UI DataTable column widths at ${label}: every column in the table, no email cut, nothing scrolls sideways`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, '/cart_checkout/orders', viewport);
    try {
      for (const [index, email] of EMAILS.entries()) await orderFrom(context, code(`email-${label}-${index}`), { email });
      const table = await listWith(page, EMAILS);
      const seen = await cuts(table);
      record(`${KEY}-${label}`, seen);
      expect(seen.map((column) => column.label)).toEqual(['Order', 'Email', 'Status', 'Payment', 'Total']);
      for (const column of seen) expect(column.cut, `at ${label} «${column.label}» cuts nothing`).toEqual([]);
      expect(await horizontalOverflow(page), `at ${label} nothing scrolls sideways`).toBeLessThanOrEqual(0);
      await capture(page, `${KEY}-${label}`);
    } finally {
      await context.close();
    }
  });
}

test('UI DataTable column widths at 834: an address no list holds is cut with «…» and its title, and only it', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/cart_checkout/orders', VIEWPORTS.tablet);
  try {
    const emails = [...EMAILS, TOO_LONG];
    for (const [index, email] of emails.entries()) await orderFrom(context, code(`tight-${index}`), { email });
    const table = await listWith(page, emails);
    const long = table.locator('.data-table__text', { hasText: TOO_LONG });
    await expect(long).toHaveAttribute('title', TOO_LONG);
    await expect(long).toHaveCSS('text-overflow', 'ellipsis');
    const seen = await cuts(table);
    record(`${KEY}-834-tight`, seen);
    expect(seen.find((column) => column.label === 'Email')?.cut, 'only the address that cannot fit is cut').toEqual([TOO_LONG]);
    for (const column of seen.filter((each) => each.label !== 'Email')) expect(column.cut, `«${column.label}» keeps its text`).toEqual([]);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  } finally {
    await context.close();
  }
});

test('UI DataTable column widths at 390: the email waits under the row and reads whole when it opens', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/cart_checkout/orders', VIEWPORTS.phone);
  try {
    const orders = [];
    for (const [index, email] of EMAILS.entries()) orders.push(await orderFrom(context, code(`phone-${index}`), { email }));
    await page.goto('/cart_checkout/orders');
    const order = orders[2];
    const row = shown(page).locator(`[data-testid=${TABLE}-row][data-id="${order.id}"]`);
    await expect(row).toBeVisible();
    await untilStill(page);
    const field = (await openRowUnder(page, row)).locator('[data-field=customer_email] dd');
    await expect(field).toHaveText(EMAILS[2]);
    expect(await field.evaluate((el) => el.scrollWidth <= el.clientWidth), 'the email under the row is whole').toBe(true);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await capture(page, `${KEY}-390`);
  } finally {
    await context.close();
  }
});
