// The business is emptied first through the apps' own operations, as `clearItems` does with the demo's. «Reset the
// business» is never pressed, so the business stays for the other specs.
// flow: BASE-F37, BASE-F32
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { api } from './hub-api';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { ARTIFACTS } from './paths';
import { A } from './stack';
import { untilStill } from './still';
import { emptyOfTemplateData } from './business';

// A control that never comes fails in half a minute and says which, instead of eating the whole test.
test.use({ actionTimeout: 30_000 });

// Once the tests are over (a failed one included), `a` is emptied again of what the templates loaded here brought, as
// the run found it: every later spec uses the same business (hub#529: SALE-F12's «All» started with a service, and
// the website's catalogue showed six categories instead of two). template-data.test.ts keeps every such spec at it.
test.afterAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A, { next: '/' });
  try {
    await emptyOfTemplateData(context, A);
  } finally {
    await context.close();
  }
});

const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
} as const;

/** A .blueprint.zip with two products of Inventory, the second with a price no app takes: it loads in part. */
function partialFile(stamp: string): string {
  mkdirSync(ARTIFACTS, { recursive: true });
  const path = join(ARTIFACTS, `partial-${stamp}.blueprint.zip`);
  const manifest = {
    format: 'erplora.blueprint',
    format_version: 1,
    name: `E2E partial ${stamp}`,
    language: 'en',
    country: 'ES',
    purpose: 'template',
    created_at: new Date().toISOString(),
    vertical: 'restaurant',
    version: '',
    apps: ['inventory'],
  };
  const product = (name: string, sku: string, price: unknown) => ({
    name,
    sku,
    price,
    cost: 0,
    stock: '',
    low_stock_threshold: '0',
    unit: 'ud',
    ean13: '',
    description: '',
    tax_category_key: 'restaurant.food',
    categories: [],
    track_stock: false,
    is_active: true,
  });
  const products = [product(`E2E good ${stamp}`, `E2G-${stamp}`, 500), product(`E2E broken ${stamp}`, `E2B-${stamp}`, 'abc')];
  const script = [
    'import json, sys, zipfile',
    'path, manifest, products = sys.argv[1], sys.argv[2], sys.argv[3]',
    "with zipfile.ZipFile(path, 'w') as z:",
    "    z.writestr('manifest.json', manifest)",
    "    z.writestr('data/inventory.product.json', products)",
  ].join('\n');
  execFileSync('python3', ['-I', '-c', script, path, JSON.stringify(manifest), JSON.stringify(products)]);
  return path;
}

/** A .blueprint.zip with two categories of Inventory, the second with an order that is no number: it loads in part. */
function categoriesFile(stamp: string): string {
  mkdirSync(ARTIFACTS, { recursive: true });
  const path = join(ARTIFACTS, `categories-${stamp}.blueprint.zip`);
  const manifest = {
    format: 'erplora.blueprint',
    format_version: 1,
    name: `E2E categories ${stamp}`,
    language: 'es',
    country: 'ES',
    purpose: 'template',
    created_at: new Date().toISOString(),
    vertical: 'restaurant',
    version: '',
    apps: ['inventory'],
  };
  const category = (name: string, order: unknown) => ({ name, tax_category_key: 'restaurant.food', order });
  const categories = [category(`E2E good ${stamp}`, 1), category(`E2E order ${stamp}`, 'abc')];
  const script = [
    'import json, sys, zipfile',
    'path, manifest, categories = sys.argv[1], sys.argv[2], sys.argv[3]',
    "with zipfile.ZipFile(path, 'w') as z:",
    "    z.writestr('manifest.json', manifest)",
    "    z.writestr('data/inventory.category.json', categories)",
  ].join('\n');
  execFileSync('python3', ['-I', '-c', script, path, JSON.stringify(manifest), JSON.stringify(categories)]);
  return path;
}

/** The capture of a flow, once the screen settled and nothing scrolls sideways. */
async function snap(page: Page, flow: string, width: number): Promise<void> {
  await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
  await untilStill(page);
  const overflow = await horizontalOverflow(page);
  expect(overflow, `${flow} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: shot(`APP-BASE-2-${flow}-${width}`), fullPage: false });
}

const testid = (page: Page, id: string) => shown(page).locator(`[data-testid="${id}"]`);

async function section(page: Page, name: 'import' | 'export' | 'reset'): Promise<void> {
  await testid(page, `data-section-${name}`).click();
  await expect(page).toHaveURL(new RegExp(name === 'import' ? '/settings(\\?data=import)?#data$' : `data=${name}#data$`));
}

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`the templates card and Settings › Data at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await hostPage(browser, A, { viewport, next: '/' });
    await emptyOfTemplateData(context, A);

    // The Home's templates card in an empty business; the checklist before loading.
    await page.goto(`${A}/`);
    const card = testid(page, 'blueprint-card');
    await expect(card).toBeVisible();
    await expect(card.locator('[data-testid="blueprint-card-template"]').first()).toBeVisible();
    const progress = testid(page, 'setup-progress');
    await expect(progress).toBeVisible();
    const before = await progress.textContent();
    await snap(page, 'BASE-G131-card', width);
    await card.locator('[data-testid^="blueprint-card-use-"]').first().click();
    await expect(card.locator('[data-testid="blueprint-card-outcome"]')).toContainText('Your apps and your catalogue are ready');
    // The Home is up to date without a reload: the catalogue step counts as done.
    await expect(progress).not.toHaveText(before ?? '');
    await snap(page, 'BASE-G131', width);
    await card.locator('[data-testid="blueprint-card-continue"]').click();
    await expect(card).toHaveCount(0);

    // Settings › Data › Import: the catalogue.
    await page.goto(`${A}/settings#data`);
    await expect(testid(page, 'tab-data')).toBeVisible();
    const catalogue = testid(page, 'templates-row').first();
    await expect(catalogue).toBeVisible();
    await snap(page, 'BASE-G103', width);

    // Review a template, then load it again: what is there stays.
    await testid(page, 'templates-row').first().locator('[data-testid$="-use"]').click();
    const review = testid(page, 'review');
    await expect(review).toBeVisible();
    await snap(page, 'BASE-G105', width);
    await review.locator('[data-testid="review-import"]').click();
    const report = testid(page, 'report');
    await expect(report.locator('[data-testid="report-status"]')).toContainText('Everything went in.');
    const appStatus = (app: string) =>
      report.locator(`[data-testid="report-app"][data-id="${app}"] [data-testid="report-app-status"]`);
    // Inventory brings rows the first load already put here; Customers brings none, the template only turns it on.
    await expect(appStatus('inventory')).toContainText('You had it already');
    await expect(appStatus('customer')).toContainText('Nothing to copy');
    await snap(page, 'BASE-G106', width);

    // Export Inventory's data without its categories, as a file.
    await section(page, 'export');
    await expect(testid(page, 'export-app').first()).toBeVisible();
    await snap(page, 'BASE-G101', width);
    await testid(page, 'export-data-inventory').click();
    const tables = testid(page, 'export-tables-inventory');
    await expect(tables).toBeVisible();
    await tables.locator('[data-testid="export-table-inventory.category"]').click();
    await snap(page, 'BASE-G102', width);
    const [download] = await Promise.all([page.waitForEvent('download'), testid(page, 'export-submit').click()]);
    await expect(testid(page, 'export-done')).toContainText(`${download.suggestedFilename()} downloaded.`);
    const saved = join(ARTIFACTS, `export-${width}-${download.suggestedFilename()}`);
    await download.saveAs(saved);
    expect(readFileSync(saved).subarray(0, 2).toString('latin1')).toBe('PK');

    // A file by hand, with a row an app refuses: in part, and why.
    const stamp = `${width}-${Date.now().toString(36)}`;
    await section(page, 'import');
    await testid(page, 'import-file').setInputFiles(partialFile(stamp));
    await expect(testid(page, 'review')).toBeVisible();
    await snap(page, 'BASE-G104', width);
    await testid(page, 'review-import').click();
    await expect(testid(page, 'report-status')).toContainText('Not everything went in.');
    await expect(testid(page, 'report')).toContainText(`E2E broken ${stamp}`);

    // Back to Import: that report first, «Retry what is missing» off with why (it came by hand).
    await section(page, 'reset');
    await section(page, 'import');
    await expect(testid(page, 'report-unfinished')).toContainText(`E2E partial ${stamp}`);
    await expect(testid(page, 'report-retry')).toHaveJSProperty('disabled', true);
    await expect(testid(page, 'report-retry-blocked')).toContainText('uploaded by hand');
    await snap(page, 'BASE-G107', width);
    await testid(page, 'report-templates').click();
    await expect(testid(page, 'templates-row').first()).toBeVisible();

    // Undo that file's load: the product it created goes.
    const good = () =>
      api<{ rows: { name: string }[] }>(context, A, 'GET', `/inventory/products?limit=100&offset=0&search=${encodeURIComponent(`E2E good ${stamp}`)}`);
    expect((await good()).data.rows.map((row) => row.name)).toEqual([`E2E good ${stamp}`]);
    await section(page, 'reset');
    const undoRow = testid(page, 'undo-row').filter({ hasText: `E2E partial ${stamp}` });
    await expect(undoRow).toBeVisible();
    await undoRow.locator('ion-button').click();
    const confirm = page.locator('ion-modal[data-testid="undo-confirm"]');
    await expect(confirm).toBeVisible();
    await snap(page, 'BASE-G108-confirm', width);
    await confirm.locator('[data-testid="undo-confirm-submit"]').click();
    await expect(testid(page, 'undo-result')).toContainText('Inventory — 1 row removed');
    expect((await good()).data.rows).toEqual([]);
    await snap(page, 'BASE-G108', width);

    // Reset: the plan per section, a box each, and «Reset the business» off until one is ticked (never pressed).
    const first = testid(page, 'reset-section').first();
    await expect(first).toBeVisible();
    const submit = testid(page, 'reset-submit');
    await expect(submit).toHaveAttribute('disabled');
    const box = first.locator('ion-checkbox');
    await box.click();
    await expect(submit).not.toHaveAttribute('disabled');
    await box.click();
    await expect(submit).toHaveAttribute('disabled');
    await submit.scrollIntoViewIfNeeded();
    await snap(page, 'BASE-G109', width);

    // BASE-F37 — «Copies»: `a` was never reset, so it has none.
    await expect(testid(page, 'dumps-empty')).toContainText('No copies yet');
    await testid(page, 'dumps-card').scrollIntoViewIfNeeded();
    await snap(page, 'BASE-F37-copies', width);

    await context.close();
  });
}

// BASE-F32 — each figure of a part in singular for one row and in plural for more, in words that fit any part (hub#2596).
// The same file twice: the first time its good row is new, the second time it was already there; its broken row fails
// both times. Both loads are undone at the end.
const REPORT_SIZES = [
  { label: '375x667', width: 375, height: 667 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '1280x720', width: 1280, height: 720 },
] as const;

const COUNTS = {
  en: ['Products · 1 new row · 0 were already there · 1 failed', 'Products · 0 new rows · 1 was already there · 1 failed'],
  es: ['Productos · 1 fila nueva · 0 ya estaban · 1 con error', 'Productos · 0 filas nuevas · 1 ya estaba · 1 con error'],
} as const;

/** Each part's line of figures on the report: its words, and whether it shows whole inside the report's card. */
function countLines(page: Page) {
  return testid(page, 'report').locator('.report-dataset .data-row-detail').evaluateAll((lines) =>
    lines.map((line) => {
      const card = line.closest('[data-testid="report"]')?.getBoundingClientRect();
      const box = line.getBoundingClientRect();
      return {
        text: (line.textContent ?? '').replace(/\s+/g, ' ').trim(),
        cut: line.scrollWidth > line.clientWidth || line.scrollHeight > line.clientHeight,
        inside: !!card && box.left >= card.left && box.right <= card.right + 0.5,
      };
    }),
  );
}

/** Import, with nothing left of an earlier report in the way: «See the templates» leads to the file input. */
async function importFile(page: Page, file: string): Promise<void> {
  await section(page, 'import');
  await expect(testid(page, 'import-upload').or(testid(page, 'report'))).toBeVisible();
  if (await testid(page, 'report').isVisible()) await testid(page, 'report-templates').click();
  await testid(page, 'import-file').setInputFiles(file);
  await testid(page, 'review-import').click();
  await expect(testid(page, 'report')).toBeVisible();
}

for (const language of ['en', 'es'] as const) {
  test(`the import report says each figure in singular or plural, in ${language}`, async ({ browser }) => {
    const wide = REPORT_SIZES[2];
    const { context, page } =
      language === 'es'
        ? await signedInSpanish(browser, wide, '/settings#data')
        : await hostPage(browser, A, { next: '/settings#data', viewport: wide });
    await saveSessionForTheSweep(context);
    const stamp = `${language}-${Date.now().toString(36)}`;
    const file = partialFile(stamp);
    try {
      for (const [time, words] of COUNTS[language].entries()) {
        await page.setViewportSize(wide);
        await importFile(page, file);
        for (const size of REPORT_SIZES) {
          await page.setViewportSize(size);
          await testid(page, 'report').locator('.report-dataset').first().scrollIntoViewIfNeeded();
          expect(await countLines(page), `${size.label}, import ${time + 1}`).toEqual([{ text: words, cut: false, inside: true }]);
          expect(await horizontalOverflow(page), `${size.label}: no sideways scroll`).toBeLessThanOrEqual(0);
          await capture(page, `BASE-F32-counts-${language}-${time + 1}-${size.label}`);
        }
      }
    } finally {
      const imports = await api<{ imports: { id: string; name: string; undone: boolean }[] }>(context, A, 'GET', '/settings/data/imports');
      for (const load of imports.data.imports.filter((row) => row.name === `E2E partial ${stamp}` && !row.undone)) {
        expect((await api(context, A, 'POST', '/settings/data/imports/undo', { id: load.id })).status, 'undo').toBeLessThan(300);
      }
      await context.close();
    }
  });
}

// BASE-F32 — why a row did not go in is said in the person's language, the datum named as its screen names it, never
// the server's English message about the datum's code («order: Input should be a valid integer…»).
test('the import report says why a row did not go in, in Spanish and naming the datum', async ({ browser }) => {
  const wide = REPORT_SIZES[2];
  const { context, page } = await signedInSpanish(browser, wide, '/settings#data');
  const stamp = `reason-${Date.now().toString(36)}`;
  try {
    await importFile(page, categoriesFile(stamp));
    for (const size of REPORT_SIZES) {
      await page.setViewportSize(size);
      const problems = testid(page, 'report').locator('.data-problems li');
      await problems.first().scrollIntoViewIfNeeded();
      await expect(problems).toHaveText([`«E2E order ${stamp}»: Orden: Introduce un número entero.`]);
      expect(await horizontalOverflow(page), `${size.label}: no sideways scroll`).toBeLessThanOrEqual(0);
      await capture(page, `BASE-F32-reason-es-${size.label}`);
    }
  } finally {
    const imports = await api<{ imports: { id: string; name: string; undone: boolean }[] }>(context, A, 'GET', '/settings/data/imports');
    for (const load of imports.data.imports.filter((row) => row.name === `E2E categories ${stamp}` && !row.undone)) {
      expect((await api(context, A, 'POST', '/settings/data/imports/undo', { id: load.id })).status, 'undo').toBeLessThan(300);
    }
    await context.close();
  }
});
