// EXPENSE-F01 by dragging: invoices dragged from the computer and dropped anywhere on the table of Expenses, with rows,
// empty and on its header, one or two at a time; the whole table shows it takes them while they are dragged, one
// dropped alone opens its review while two stay in the list, and a drop beside the table or on the app's menu is not
// left for Chrome to open.
import { expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { capture } from './captures';
import { documentPdfs, expectReviewFilledByReading, expectReviewWhileReading, uploaded } from './expense-helpers';
import { type DraggedFile, dragFiles, middleOf, type Point, watchDrops } from './file-drop';
import { hostPage, signedInSpanish } from './login';
import { relayPassAndWait } from './outbox-relay';
import { shown } from './page-on-view';
import { seededProvider } from './provider-helpers';
import { A } from './stack';
import { settled } from './still';

const LIST = '/expense/expenses?period=all';
// A month with no expenses: the list is empty whatever other specs left in the business.
const EMPTY_LIST = '/expense/expenses?period=2020-01';
const DROP_TEXT = 'Suelta aquí tus facturas y tiques';
const turnedOn: string[] = [];
let provider: Provider | undefined;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  provider = await seededProvider();
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  try {
    const { context } = await hostPage(browser, A);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  } finally {
    await provider?.close();
  }
});

const zone = (page: Page) => shown(page).getByTestId('expense-table-file-drop');
const table = (page: Page) => shown(page).locator('.data-table');
const row = (page: Page, name: string) => shown(page).getByTestId('expense-table-row').filter({ hasText: name }).first();

async function snap(page: Page, name: string): Promise<void> {
  await settled(page);
  await capture(page, name);
}

/** Drags `files` to `point`, checks the whole table says it takes them, captures it as `name` and drops them there. */
async function dropAt(page: Page, files: DraggedFile[], point: Point, name: string): Promise<void> {
  const drag = await dragFiles(page, files, point);
  await expect(zone(page)).toBeVisible();
  await expect(zone(page)).toContainText(DROP_TEXT);
  await expect(zone(page)).toContainText('PDF o imágenes, hasta 25 MB cada uno');
  const whole = await table(page).boundingBox();
  const highlighted = await zone(page).boundingBox();
  expect(highlighted?.height).toBeGreaterThanOrEqual((whole?.height ?? 0) - 2);
  expect(highlighted?.width).toBeGreaterThanOrEqual((whole?.width ?? 0) - 2);
  await snap(page, name);
  const done = uploaded(page, files.length);
  await drag.drop();
  await done;
  await expect(zone(page)).toHaveCount(0);
}


/** A point of the page's content under the table, outside it. */
async function belowTheTable(page: Page): Promise<Point> {
  const box = await table(page).boundingBox();
  const content = await shown(page).locator('ion-content').boundingBox();
  if (!box || !content) throw new Error('belowTheTable: the table or the content is not on screen');
  const point = { x: box.x + 40, y: Math.min(box.y + box.height + 60, content.y + content.height - 20) };
  expect(point.y, 'room under the table').toBeGreaterThan(box.y + box.height);
  return point;
}

async function expectRead(page: Page): Promise<void> {
  await relayPassAndWait('a');
  await expect(table(page).getByText('Leyendo', { exact: true })).toHaveCount(0);
  await expect(table(page).getByText('Por revisar', { exact: true }).first()).toBeVisible();
}

/** The review of `name` opened by its drop alone fills in by itself; back in the list, it is there to review. */
async function reviewedAlone(page: Page, name: string, list: string): Promise<void> {
  await expectReviewWhileReading(page, name);
  await expectReviewFilledByReading(page);
  await page.goto(list);
  await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
}

test('EXPENSE-F01: a document dropped on the empty list is uploaded and opens its review while it is read', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, EMPTY_LIST);
  context.setDefaultTimeout(30_000);
  try {
    await page.emulateMedia({ colorScheme: 'light' });
    const empty = shown(page).locator('.empty-state');
    await expect(empty).toContainText('Suelta aquí un PDF o una imagen');
    await snap(page, 'expense-drop-empty-1280-light');
    await dropAt(page, await documentPdfs(context, ['expense-drop-empty.pdf']), await middleOf(empty), 'expense-drop-empty-dragging-1280-light');
    await expectReviewWhileReading(page, 'expense-drop-empty.pdf');
    await snap(page, 'expense-drop-review-reading-1280-light');
    await expectReviewFilledByReading(page);
    await snap(page, 'expense-drop-review-read-1280-light');

    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto(EMPTY_LIST);
    await expect(empty).toContainText('Suelta aquí un PDF o una imagen');
    await snap(page, 'expense-drop-empty-820-light');
    await dropAt(page, await documentPdfs(context, ['expense-drop-empty-820.pdf']), await middleOf(empty), 'expense-drop-empty-dragging-820-light');
    await reviewedAlone(page, 'expense-drop-empty-820.pdf', LIST);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F01: the list with rows takes a drop on a row and on its header, at 1280 and 820', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, LIST);
  context.setDefaultTimeout(30_000);
  try {
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
    const onRow = await middleOf(row(page, 'Iberdrola Clientes'));
    await dropAt(page, await documentPdfs(context, ['expense-drop-row.pdf']), onRow, 'expense-drop-rows-dragging-1280-dark');
    await reviewedAlone(page, 'expense-drop-row.pdf', LIST);
    await page.emulateMedia({ colorScheme: 'light' });

    await page.setViewportSize({ width: 820, height: 1180 });
    await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
    const header = await middleOf(table(page).locator('thead th').first());
    await dropAt(page, await documentPdfs(context, ['expense-drop-header.pdf']), header, 'expense-drop-rows-dragging-820-light');
    await reviewedAlone(page, 'expense-drop-header.pdf', LIST);
    await snap(page, 'expense-drop-rows-820-light');
  } finally {
    await context.close();
  }
});

test('EXPENSE-F01: two documents at once stay in the list, dropped on a computer or picked with the button on a phone', async ({ browser }) => {
  test.setTimeout(240_000);
  const sizes = [{ width: 1280, height: 1000 }, { width: 820, height: 1180 }, { width: 390, height: 844 }];
  for (const size of sizes) {
    const { context, page } = await signedInSpanish(browser, size, LIST);
    context.setDefaultTimeout(30_000);
    try {
      await page.emulateMedia({ colorScheme: 'light' });
      await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
      const names = [`expense-drop-two-${size.width}-1.pdf`, `expense-drop-two-${size.width}-2.pdf`];
      const files = await documentPdfs(context, names);
      if (size.width === 390) {
        const kept = uploaded(page, files.length);
        await shown(page).getByTestId('expense-file-input').setInputFiles(files);
        await kept;
      } else {
        await dropAt(page, files, await middleOf(table(page)), `expense-drop-two-dragging-${size.width}-light`);
      }
      expect(new URL(page.url()).pathname).toBe('/expense/expenses');
      for (const name of names) await expect(row(page, name)).toBeVisible();
      await snap(page, `expense-two-list-${size.width}-light`);
      // On a phone the list keeps the supplier and the total: the status waits under each row.
      if (size.width === 390) await relayPassAndWait('a');
      else await expectRead(page);
      expect(new URL(page.url()).pathname).toBe('/expense/expenses');
    } finally {
      await context.close();
    }
  }
});

test('EXPENSE-F01: a document dropped below the table or on the app’s menu is neither uploaded nor left for the browser to open', async ({ browser }) => {
  test.setTimeout(120_000);
  // The empty list leaves room under the table, whatever other specs left in the business.
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, EMPTY_LIST);
  context.setDefaultTimeout(30_000);
  try {
    await expect(shown(page).locator('.empty-state')).toBeVisible();
    const drops = await watchDrops(page);
    let requested = 0;
    page.on('request', (request) => { if (request.url().includes('/api/expense/expenses/upload')) requested += 1; });
    const below = await belowTheTable(page);
    const files = await documentPdfs(context, ['expense-drop-outside.pdf']);
    for (const point of [below, await middleOf(page.locator('ion-split-pane ion-menu').first())]) {
      const drag = await dragFiles(page, files, point);
      await expect(zone(page)).toHaveCount(0);
      await drag.drop();
    }
    const overs = (await drops()).filter((seen) => seen.type === 'dragover');
    expect(overs.length).toBeGreaterThan(0);
    expect(overs.every((seen) => seen.taken)).toBe(true);
    await settled(page);
    expect(requested).toBe(0);
    expect(new URL(page.url()).pathname).toBe('/expense/expenses');
    await expect(table(page)).not.toContainText('expense-drop-outside.pdf');
  } finally {
    await context.close();
  }
});
