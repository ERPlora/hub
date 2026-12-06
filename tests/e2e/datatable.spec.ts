// The demo list as a server-side DataTable (DEMO-F01/F05 screen, second pass): the search, the page
// and the page size are the server's (the live subscription is reopened with them, never filtered
// in the browser); the columns, the page-size selector and the column chooser are there by default; a column
// the person sends under the row waits there behind the row's arrow; on a phone the same table keeps the name and
// what fits, and the end of the page brings the next rows.
import { type BrowserContext, type Page, expect, test } from '@playwright/test';

import { record, shot } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { createItem, listReady, rowNames } from './demo-items';
import { chooseColumn, columnHeaders, createItem, listReady, openRow, rowNames } from './demo-items';
import { decodeSubs } from './live-streams';
import { loadsMore, scrollToEnd } from './infinite-scroll-helpers';

const COUNT = 12;
// Rows the search must leave out: «the search really narrowed something» holds on a fresh database
// too, without the rows other specs leave behind.
const OUTSIDE = 2;

type Sub = { op: string; params: Record<string, unknown> };

/** Every `/api/live` the page opens, with its subscriptions decoded. */
function trackSubscriptions(page: Page): Sub[][] {
  const opened: Sub[][] = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/live')) opened.push(decodeSubs(req.url()) as Sub[]);
  });
  return opened;
}

const listParams = (opened: Sub[][]) => opened.at(-1)?.find((s) => s.op === 'demo.item.list')?.params;

async function seed(context: BrowserContext, prefix: string, count = COUNT): Promise<string[]> {
  const names: string[] = [];
  for (let i = 1; i <= count; i += 1) {
    const name = `${prefix} ${String(i).padStart(2, '0')}`;
    await createItem(context, A, name);
    names.push(name);
  }
  return names;
}

async function cleanup(context: BrowserContext, prefix: string): Promise<void> {
  const found = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/demo/items?limit=100&search=${encodeURIComponent(prefix)}`);
  for (const row of found.data.rows) await api(context, A, 'POST', '/demo/items/delete', { id: row.id });
}

const rows = (page: Page) => shown(page).locator('[data-testid=demo-items-row]');

test('server-side search, page size 10 with prev/next, a column sent under the row, columns and choosers by default', async ({ page, context }) => {
  await login(page, A);
  const prefix = `DT${Date.now().toString(36)}`;
  const outside = `DO${Date.now().toString(36)}`;
  try {
    await seed(context, outside, OUTSIDE);
    const names = await seed(context, prefix);
    const opened = trackSubscriptions(page);
    await page.goto('/demo/items');
    await listReady(page);
    const table = shown(page).locator('.data-table');

    // Columns, the page-size selector and the column chooser, visible by default (desktop).
    const headers = await columnHeaders(page);
    const pageSizeSelect = table.locator('ion-select.data-table__page-size-select');
    const columnsButton = shown(page).locator('[data-testid=demo-items-columns]');
    await expect(pageSizeSelect).toBeVisible();
    await expect(columnsButton).toBeVisible();
    const defaultPageSize = await pageSizeSelect.evaluate((el) => (el as HTMLElement & { value?: unknown }).value);
    const totalAll = (await api<{ total: number }>(context, A, 'GET', '/demo/items?limit=1')).data.total;

    // Search: the subscription is reopened with `search`; only the seeded rows come back.
    await shown(page).locator('[data-testid=demo-items-search] input').fill(prefix);
    await expect.poll(() => listParams(opened)?.search).toBe(prefix);
    await expect(rows(page)).toHaveCount(COUNT);
    const searched = await rowNames(page);
    await page.screenshot({ path: shot('datatable--search') });

    // Page size 10: 10 rows, the subscription asks for limit 10; next → the 2 oldest; prev → back.
    await pageSizeSelect.click();
    await page.locator('ion-popover ion-radio').filter({ hasText: /^\s*10\s*$/ }).click();
    await expect.poll(() => listParams(opened)?.limit).toBe(10);
    await expect(rows(page)).toHaveCount(10);
    const page1 = await rowNames(page);
    const next = shown(page).locator('[data-testid=demo-items-page-next]');
    const prev = shown(page).locator('[data-testid=demo-items-page-prev]');
    await expect(prev).toHaveAttribute('disabled', /.*/);
    await next.click();
    await expect.poll(() => listParams(opened)?.offset).toBe(10);
    await expect(rows(page)).toHaveCount(COUNT - 10);
    const page2 = await rowNames(page);
    const pagerInfo = (await table.locator('.data-table__pager-info').innerText()).trim();
    await page.screenshot({ path: shot('datatable--page-2-of-size-10') });
    await prev.click();
    await expect.poll(() => listParams(opened)?.offset).toBe(0);
    await expect(rows(page)).toHaveCount(10);

    // «Columns»: «Updated» goes under the row, where its arrow shows it; «Automatic» puts it back in the table.
    await chooseColumn(page, 'updated_at');
    const withoutUpdated = await columnHeaders(page);
    const underRow = await openRow(page, rows(page).first());
    await capture(page, 'datatable--column-under-row');
    await chooseColumn(page, 'automatic');
    await expect(table.locator('.data-table__expand')).toHaveCount(0);

    record('datatable', {
      headers,
      defaultPageSize,
      totalAll,
      searchedCount: searched.length,
      subscriptions: opened.map((subs) => subs.map((s) => s.params)),
      page1,
      page2,
      pagerInfo,
      withoutUpdated,
      underRow,
    });
    expect(headers).toEqual(['Name', 'Status', 'Lines', 'Updated']); // WORKBOOK «Elementos» order
    expect(defaultPageSize).toBe(50);
    expect(totalAll).toBeGreaterThan(COUNT); // the search really narrowed something
    expect([...searched].sort()).toEqual([...names].sort());
    expect(page1).toEqual([...names].reverse().slice(0, 10)); // most recently changed first
    expect(page2).toEqual([...names].reverse().slice(10));
    expect(withoutUpdated).toEqual(['Name', 'Status', 'Lines']);
    expect(underRow).toEqual(['Updated']);
  } finally {
    await cleanup(context, prefix);
    await cleanup(context, outside);
  }
});

test('phone: the same table keeps the name and what fits, and the end of the page brings the next rows below', async ({ page, context }) => {
  await login(page, A);
  const prefix = `DM${Date.now().toString(36)}`;
  const names = await seed(context, prefix);
  try {
    const opened = trackSubscriptions(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/demo/items');
    await listReady(page);
    const table = shown(page).locator('.data-table');
    await shown(page).locator('[data-testid=demo-items-search] input').fill(prefix);
    await expect(rows(page)).toHaveCount(COUNT);
    const phoneHeaders = await columnHeaders(page);
    const underRow = await openRow(page, rows(page).first());
    await capture(page, 'datatable--phone-row-open');
    // The page size is not offered on a phone: 50 per «page», so 12 fit and the end asks for nothing more.
    const loadMoreWith50 = await loadsMore(page);

    // Back on desktop pick 10 per page, then on the phone the end of the page must add the last 2 below.
    await page.setViewportSize({ width: 1280, height: 860 });
    await table.locator('ion-select.data-table__page-size-select').click();
    await page.locator('ion-popover ion-radio').filter({ hasText: /^\s*10\s*$/ }).click();
    await expect(rows(page)).toHaveCount(10);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => loadsMore(page)).toBe(true);
    await page.screenshot({ path: shot('datatable--phone-load-more') });
    await scrollToEnd(page);
    // One live window from the first row: the subscription asks for 2 pages from offset 0.
    await expect.poll(() => listParams(opened)).toEqual({ search: prefix, limit: 20, offset: 0 });
    await page.waitForTimeout(1500);
    const afterLoadMore = await rowNames(page);
    const loadMoreLeft = await loadsMore(page);
    await page.screenshot({ path: shot('datatable--phone-after-load-more') });

    record('datatable-phone', { phoneHeaders, underRow, loadMoreWith50, afterLoadMore, loadMoreLeft, windowParams: listParams(opened) });
    expect(phoneHeaders[0]).toBe('Name');
    expect(underRow.length, 'a phone sends some columns under the row').toBeGreaterThan(0);
    expect([...phoneHeaders, ...underRow], 'every column is in the table or under the row, in its order').toEqual(['Name', 'Status', 'Lines', 'Updated']);
    expect(loadMoreWith50).toBe(false);
    expect(afterLoadMore, 'the end of the page replaced the first 10 rows instead of adding 2 below them').toEqual([...names].reverse());
    expect(loadMoreLeft, 'every row is shown: nothing more to load').toBe(false);
  } finally {
    await cleanup(context, prefix);
  }
});
