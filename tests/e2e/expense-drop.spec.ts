// EXPENSE-F01 by dragging: invoices dragged from the computer and dropped anywhere on the page of Expenses, with rows or
// empty, one or two at a time: while they are dragged the whole screen darkens behind a card that says so. One dropped
// alone opens its review while it is read; two stay in the list. A list that takes no files leaves drags alone, and on
// a touch phone the card never shows.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { capture } from './captures';
import { documentPdfs, expectReviewFilledByReading, expectReviewWhileReading, forgetDocuments, uploaded } from './expense-helpers';
import { type DraggedFile, dragFiles, middleOf, type Point, watchDrops } from './file-drop';
import { hostPage, login, signedInSpanish } from './login';
import { relayPassAndWait } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { seededProvider } from './provider-helpers';
import { A } from './stack';
import { settled } from './still';

const LIST = '/expense/expenses?period=all';
// A month with no expenses: the list is empty whatever other specs left in the business.
const EMPTY_LIST = '/expense/expenses?period=2020-01';
const DROP_TEXT = 'Suelta aquí tus facturas y tiques';
const turnedOn: string[] = [];
let provider: Provider | undefined;
const wipe = () => forgetDocuments('expense-drop-%.pdf');

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  provider = await seededProvider();
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
  wipe();
});

test.afterAll(async ({ browser }) => {
  try {
    wipe();
    const { context } = await hostPage(browser, A);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  } finally {
    await provider?.close();
  }
});

// The notice lies on the body, out of the page: it is found in the whole document.
const notice = (page: Page) => page.getByTestId('expense-table-file-drop');
const table = (page: Page) => shown(page).locator('.data-table');
const row = (page: Page, name: string) => shown(page).getByTestId('expense-table-row').filter({ hasText: name }).first();
const stored = (name: string) => psql(`select count(*) from expense_expense where file_name = '${name}'`);

async function snap(page: Page, name: string): Promise<void> {
  await settled(page);
  await capture(page, name);
}

/** The notice darkens the whole window and its card sits in the middle. */
async function expectPageNotice(page: Page): Promise<void> {
  await expect(notice(page)).toBeVisible();
  await expect(notice(page)).toContainText(DROP_TEXT);
  await expect(notice(page)).toContainText('PDF o imágenes, hasta 25 MB cada uno');
  const screen = page.viewportSize();
  const backdrop = await notice(page).boundingBox();
  const card = await notice(page).locator('.file-drop__card').boundingBox();
  if (!screen || !backdrop || !card) throw new Error('expectPageNotice: the notice is not on screen');
  expect([Math.round(backdrop.width), Math.round(backdrop.height)]).toEqual([screen.width, screen.height]);
  expect(Math.abs(card.x + card.width / 2 - screen.width / 2)).toBeLessThan(2);
  expect(Math.abs(card.y + card.height / 2 - screen.height / 2)).toBeLessThan(2);
}

/** Drags `files` to `point`, checks the whole screen says it takes them, captures it as `name` and drops them there. */
async function dropAt(page: Page, files: DraggedFile[], point: Point, name: string): Promise<void> {
  const drag = await dragFiles(page, files, point);
  await expectPageNotice(page);
  await snap(page, name);
  const done = uploaded(page, files.length);
  await drag.drop();
  await done;
  await expect(notice(page)).toHaveCount(0);
  for (const file of files) expect(stored(file.name)).toBe('1');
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

const VIEWS = [{ width: 1280, height: 1000 }, { width: 820, height: 1180 }] as const;
const SCHEMES = ['light', 'dark'] as const;

test('EXPENSE-F01: a document dropped on the empty list or below it is uploaded, at 1280 and 820 in both themes', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, VIEWS[0], EMPTY_LIST);
  context.setDefaultTimeout(30_000);
  try {
    for (const view of VIEWS) {
      for (const scheme of SCHEMES) {
        await page.setViewportSize(view);
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(EMPTY_LIST);
        const empty = shown(page).locator('.empty-state');
        await expect(empty).toContainText('Suelta aquí un PDF o una imagen');
        const where = scheme === 'dark' ? await belowTheTable(page) : await middleOf(empty);
        const name = `expense-drop-empty-${view.width}-${scheme}`;
        await dropAt(page, await documentPdfs(context, [`${name}.pdf`]), where, `${name}-dragging`);
        await expectReviewWhileReading(page, `${name}.pdf`);
        await snap(page, `${name}-review-reading`);
      }
    }
    await expectReviewFilledByReading(page);
    await snap(page, 'expense-drop-empty-820-dark-review-read');
  } finally {
    await context.close();
  }
});

test('EXPENSE-F01: the list with rows takes a drop on a row, on its header, on the top bar and on the app’s menu', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, VIEWS[0], LIST);
  context.setDefaultTimeout(30_000);
  const spots = [
    { view: VIEWS[0], scheme: 'dark', at: () => middleOf(row(page, 'Iberdrola Clientes')) },
    { view: VIEWS[0], scheme: 'light', at: () => middleOf(page.locator('ion-split-pane ion-menu').first()) },
    { view: VIEWS[1], scheme: 'light', at: () => middleOf(table(page).locator('thead th').first()) },
    { view: VIEWS[1], scheme: 'dark', at: () => middleOf(shown(page).locator('ion-header')) },
  ] as const;
  try {
    for (const spot of spots) {
      await page.setViewportSize(spot.view);
      await page.emulateMedia({ colorScheme: spot.scheme });
      await page.goto(LIST);
      await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
      const name = `expense-drop-rows-${spot.view.width}-${spot.scheme}`;
      await dropAt(page, await documentPdfs(context, [`${name}.pdf`]), await spot.at(), `${name}-dragging`);
      await expectReviewWhileReading(page, `${name}.pdf`);
    }
  } finally {
    await context.close();
  }
});

test('EXPENSE-F01: two documents at once stay in the list, dropped on a computer or picked with the button on a phone', async ({ browser }) => {
  test.setTimeout(240_000);
  for (const size of [...VIEWS, { width: 390, height: 844 }]) {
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

test('EXPENSE-F01: a list that takes no files leaves a drag alone', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await signedInSpanish(browser, VIEWS[0], '/expense/suppliers');
  context.setDefaultTimeout(30_000);
  try {
    await expect(table(page)).toBeVisible();
    const drops = await watchDrops(page);
    let requested = 0;
    page.on('request', (request) => { if (request.url().includes('/api/expense/expenses/upload')) requested += 1; });
    const drag = await dragFiles(page, await documentPdfs(context, ['expense-drop-suppliers.pdf']), await middleOf(table(page)));
    await settled(page);
    await expect(page.locator('.file-drop')).toHaveCount(0);
    await drag.drop();
    await settled(page);
    const seen = await drops();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.some((drop) => drop.taken)).toBe(false);
    expect(requested).toBe(0);
  } finally {
    await context.close();
  }
});

async function touchPhone(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: A, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'es-ES' });
  const page = await context.newPage();
  await login(page, A, LIST);
  return { context, page };
}

test('EXPENSE-F01: on a touch phone the notice never shows, and the table’s own buttons stay in reach', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await touchPhone(browser);
  context.setDefaultTimeout(30_000);
  try {
    await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
    await shown(page).getByTestId('expense-table-filters-toggle').tap();
    await expect(page.getByTestId('expense-table-filters-panel')).toBeVisible();
    await expect(page.locator('.file-drop')).toHaveCount(0);
  } finally {
    await context.close();
  }
});
