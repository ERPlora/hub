// EXPENSE-F01 by dragging: invoices dragged from the computer and dropped anywhere on the page of Expenses, with rows or
// empty, one or two at a time: while they are dragged the whole screen darkens behind a card that says so. A list that
// takes no files leaves drags alone, and on a touch phone the card never shows.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { capture } from './captures';
import { documentPdf } from './expense-helpers';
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

async function pdfs(context: BrowserContext, names: string[]): Promise<DraggedFile[]> {
  return Promise.all(names.map(async (name) => ({ name, buffer: await documentPdf(context, name) })));
}

/** Resolves once `count` uploads have been answered with a 200. */
function uploaded(page: Page, count: number): Promise<void> {
  let answered = 0;
  return new Promise((resolve) => {
    page.on('response', (response) => {
      if (!response.url().includes('/api/expense/expenses/upload') || response.status() !== 200) return;
      answered += 1;
      if (answered === count) resolve();
    });
  });
}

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
        await dropAt(page, await pdfs(context, [`${name}.pdf`]), where, `${name}-dragging`);
      }
    }
    await relayPassAndWait('a');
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
      await dropAt(page, await pdfs(context, [`${name}.pdf`]), await spot.at(), `${name}-dragging`);
    }
  } finally {
    await context.close();
  }
});

test('EXPENSE-F01: two documents dropped at once are both uploaded and read', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, VIEWS[0], LIST);
  context.setDefaultTimeout(30_000);
  try {
    await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
    const files = await pdfs(context, ['expense-drop-two-1.pdf', 'expense-drop-two-2.pdf']);
    await dropAt(page, files, await middleOf(table(page)), 'expense-drop-two-dragging-1280-light');
    await expect(table(page)).toContainText('expense-drop-two-1.pdf');
    await expect(table(page)).toContainText('expense-drop-two-2.pdf');
    await snap(page, 'expense-drop-rows-1280-light');
    await expectRead(page);
  } finally {
    await context.close();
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
    const drag = await dragFiles(page, await pdfs(context, ['expense-drop-suppliers.pdf']), await middleOf(table(page)));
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
