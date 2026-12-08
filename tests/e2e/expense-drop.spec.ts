// EXPENSE-F01 by dragging: invoices dragged from the computer and dropped anywhere on the list of Expenses, with rows,
// empty and below the table, one or two at a time; the page shows it takes them while they are dragged, and a drop
// outside the list is not left for Chrome to open.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { capture } from './captures';
import { documentPdf } from './expense-helpers';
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

const zone = (page: Page) => page.getByTestId('expense-drop-zone');
const table = (page: Page) => shown(page).locator('.data-table');
const row = (page: Page, name: string) => shown(page).getByTestId('expense-table-row').filter({ hasText: name }).first();

async function snap(page: Page, name: string): Promise<void> {
  await settled(page);
  await capture(page, name);
}

/** Drags `files` to `point`, checks the whole list says it takes them, captures it as `name` and drops them there. */
async function dropAt(page: Page, files: DraggedFile[], point: Point, name: string): Promise<void> {
  const drag = await dragFiles(page, files, point);
  await expect(zone(page)).toBeVisible();
  await expect(zone(page)).toContainText(DROP_TEXT);
  const content = await shown(page).locator('ion-content').boundingBox();
  const highlighted = await zone(page).boundingBox();
  expect(highlighted?.height).toBeGreaterThanOrEqual((content?.height ?? 0) - 1);
  await snap(page, name);
  const done = uploaded(page, files.length);
  await drag.drop();
  await done;
  await expect(zone(page)).toHaveCount(0);
}


test('PROBE: what dragging does today', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, LIST);
  context.setDefaultTimeout(30_000);
  try {
    const done = uploaded(page, 1);
    await shown(page).getByTestId('expense-file-input').setInputFiles({ name: 'probe-seed.pdf', mimeType: 'application/pdf', buffer: await documentPdf(context, 'probe-seed.pdf') });
    await done;
    await expect(row(page, 'probe-seed.pdf')).toBeVisible();
    const drops = await watchDrops(page);
    let requested = 0;
    page.on('request', (request) => { if (request.url().includes('/api/expense/expenses/upload')) requested += 1; });
    const target = await page.getByTestId('expense-drop-target').filter({ visible: true }).boundingBox();
    console.log('PROBE drop target box', JSON.stringify(target));
    const files = await pdfs(context, ['probe-a.pdf']);
    for (const [where, locator] of [['row', row(page, 'probe-seed.pdf')], ['table', table(page)], ['upload button', shown(page).getByTestId('expense-upload')], ['header', shown(page).locator('ion-header')]] as const) {
      const before = requested;
      const drag = await dragFiles(page, files, await middleOf(locator));
      const shownZone = await zone(page).isVisible();
      const zoneBox = shownZone ? await zone(page).boundingBox() : null;
      await capture(page, `probe-today-${where.replace(' ', '-')}`);
      await drag.drop();
      await page.waitForTimeout(1500);
      const seen = await drops();
      console.log(`PROBE ${where}: zone shown=${shownZone} box=${JSON.stringify(zoneBox)} dragover taken=${seen.filter((s) => s.type === 'dragover').map((s) => s.taken).join(',')} drop events=${JSON.stringify(seen.filter((s) => s.type === 'drop'))} uploads=${requested - before} url=${page.url()}`);
      await page.evaluate(() => { (window as unknown as { e2eDrops: unknown[] }).e2eDrops.length = 0; });
    }
  } finally {
    await context.close();
  }
});

async function expectRead(page: Page): Promise<void> {
  await relayPassAndWait('a');
  await expect(table(page).getByText('Leyendo', { exact: true })).toHaveCount(0);
  await expect(table(page).getByText('Por revisar', { exact: true }).first()).toBeVisible();
}

test('EXPENSE-F01: a document dropped on the empty list is uploaded and read', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, EMPTY_LIST);
  context.setDefaultTimeout(30_000);
  try {
    await page.emulateMedia({ colorScheme: 'light' });
    const empty = shown(page).locator('.empty-state');
    await expect(empty).toContainText('Suelta aquí un PDF o una imagen');
    await snap(page, 'expense-drop-empty-1280-light');
    await dropAt(page, await pdfs(context, ['expense-drop-empty.pdf']), await middleOf(empty), 'expense-drop-empty-dragging-1280-light');
    await expect(row(page, 'expense-drop-empty.pdf')).toContainText('Leyendo');
    await expectRead(page);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F01: the list with rows takes a drop on a row and below the table, at 1280 and 820', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, LIST);
  context.setDefaultTimeout(30_000);
  try {
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
    const onRow = await middleOf(row(page, 'Iberdrola Clientes'));
    const darkDrag = await dragFiles(page, await pdfs(context, ['unused.pdf']), onRow);
    await expect(zone(page)).toBeVisible();
    await snap(page, 'expense-drop-rows-dragging-1280-dark');
    await darkDrag.cancel();
    await expect(zone(page)).toHaveCount(0);
    await page.emulateMedia({ colorScheme: 'light' });
    await dropAt(page, await pdfs(context, ['expense-drop-row.pdf']), onRow, 'expense-drop-rows-dragging-1280-light');
    await expect(row(page, 'expense-drop-row.pdf')).toContainText('Leyendo');
    await expectRead(page);

    await page.setViewportSize({ width: 820, height: 1180 });
    await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
    const below = await table(page).boundingBox();
    const content = await shown(page).locator('ion-content').boundingBox();
    const hollow = { x: (below?.x ?? 0) + 40, y: Math.min((below?.y ?? 0) + (below?.height ?? 0) + 60, (content?.y ?? 0) + (content?.height ?? 0) - 20) };
    expect(hollow.y).toBeGreaterThan((below?.y ?? 0) + (below?.height ?? 0));
    await dropAt(page, await pdfs(context, ['expense-drop-below.pdf']), hollow, 'expense-drop-rows-dragging-820-light');
    await expect(table(page)).toContainText('expense-drop-below.pdf');
    await snap(page, 'expense-drop-rows-820-light');
    await expectRead(page);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F01: two documents dropped at once are both uploaded', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, LIST);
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

test('EXPENSE-F01: a document dropped outside the list is neither uploaded nor left for the browser to open', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, LIST);
  context.setDefaultTimeout(30_000);
  try {
    await expect(row(page, 'Iberdrola Clientes')).toBeVisible();
    const drops = await watchDrops(page);
    let requested = 0;
    page.on('request', (request) => { if (request.url().includes('/api/expense/expenses/upload')) requested += 1; });
    const drag = await dragFiles(page, await pdfs(context, ['expense-drop-outside.pdf']), await middleOf(shown(page).locator('ion-header')));
    await expect(zone(page)).toHaveCount(0);
    await drag.drop();
    expect((await drops()).filter((seen) => seen.type === 'dragover').every((seen) => seen.taken)).toBe(true);
    await settled(page);
    expect(requested).toBe(0);
    expect(new URL(page.url()).pathname).toBe('/expense/expenses');
    await expect(table(page)).not.toContainText('expense-drop-outside.pdf');
  } finally {
    await context.close();
  }
});
