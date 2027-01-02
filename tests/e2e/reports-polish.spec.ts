// flow: REPORTS-F02 REPORTS-F07 REPORTS-F08
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Browser, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { expectRowShows } from './opened-row';
import { horizontalOverflow, testid } from './page-on-view';
import { A } from './stack';
import { asks, call, playedTurn, says } from './played-turn';
import { SALES_SOURCE, THIS_MONTH } from './reports-blocks';
import { inBusinessA, localOwner } from './reports-local-auth';

const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1112 },
  { width: 1280, height: 900 },
] as const;
type Size = (typeof SIZES)[number];

const SHOTS = '/tmp/reports-polish-shots';
const PHONE = 640;
const COMPOSER_FOOT = 48;
const REQUEST = 'Sales this month grouped by payment method, customer and business day, from smallest to largest amount';

function tableBlock(reportId: string, id: string, position: number) {
  return {
    id,
    report_id: reportId,
    position,
    request: REQUEST,
    sources: [SALES_SOURCE],
    chart: '',
    pinned: false,
    result: {
      status: 'done',
      outputs: [{
        type: 'table',
        columns: ['Number', 'Business day', 'Customer name', 'Payment method', 'Salesperson', 'Tax', 'Total', 'Notes'],
        rows: [['20261205-0009', '2026-12-05', 'Bar Pepe SL', 'Card', 'Ana', 21, 121, 'Lunch and drinks']],
        formats: { Tax: 'currency', Total: 'currency' },
      }],
      error: null,
      duration_ms: 12,
      corrected: false,
      calculated_at: '2026-12-05T10:00:00Z',
    },
    told: '{"ok":true}',
  };
}

function answeredBlock(reportId: string) {
  const base = tableBlock(reportId, 'added', 3);
  const outputs = [
    { type: 'text', text: 'Sales reached €471.30.' },
    { type: 'figure', label: 'Sales', value: 471.3, format: 'currency' },
    { type: 'chart', kind: 'line', title: 'Sales by hour', labels: ['18:00', '19:00', '20:00'], values: [100, 200, 171.3], format: 'number' },
  ];
  const told = '{"ok":true,"block_id":"added"}';
  return { ...base, request: 'Total sales', result: { ...base.result, outputs }, told, report_period: THIS_MONTH };
}

function detail(reportId: string) {
  return {
    id: reportId,
    title: 'Sales review',
    saved: true,
    sources: [SALES_SOURCE],
    period: 'this_month',
    period_from: null,
    period_to: null,
    updated_at: '2026-12-05T10:01:00Z',
    blocks: [tableBlock(reportId, 'wide', 1), tableBlock(reportId, 'previous', 2)],
  };
}

/** A saved report whose only block was calculated just now. */
function createCalculatedReport(): string {
  return inBusinessA<string>([
    'import json',
    'from django.utils import timezone',
    'from apps.reports.models import Report, Block',
    'from django.contrib.auth import get_user_model',
    'from base.services.sessions import ensure_hub_user',
    'user, _ = get_user_model().objects.get_or_create(username="reports-e2e-owner", defaults={"email": "reports@example.com", "first_name": "Reports"})',
    'user = ensure_hub_user(user)',
    'report = Report.objects.create(title="Calculated today", saved_at=timezone.now(), saved_by=user, created_by=user, sources=[{"key":"sales","params":{}}], period="this_month")',
    'Block.objects.create(report=report, position=1, request="Sales today", sources=[{"key":"sales","params":{}}], status="done", outputs=[{"type":"figure","label":"Sales","value":10,"format":"number"}], calculated_at=timezone.now(), calculated_by=user)',
    'print(json.dumps(str(report.id)))',
  ].join('; '));
}

async function shot(page: Page, point: string, width: number): Promise<void> {
  const png = await capture(page, `REPORTS-polish-${point}-${width}`);
  writeFileSync(join(SHOTS, `${point}-${width}.png`), png);
  expect(await horizontalOverflow(page), `${point} at ${width}: no page overflow`).toBeLessThanOrEqual(0);
}

async function expectComposerAtFoot(page: Page, size: Size, when: string): Promise<void> {
  const composer = await testid(page, 'notebook-question').boundingBox();
  expect(size.height - (composer!.y + composer!.height), `the composer sits at the foot ${when}`).toBeLessThan(COMPOSER_FOOT);
}

async function expectInside(inner: Locator, outer: Locator, what: string): Promise<void> {
  const [box, frame] = [await inner.boundingBox(), await outer.boundingBox()];
  expect(box!.x, `${what}: left edge`).toBeGreaterThanOrEqual(frame!.x - 0.5);
  expect(box!.x + box!.width, `${what}: right edge`).toBeLessThanOrEqual(frame!.x + frame!.width + 0.5);
}

async function rowSaysTheTimeOnly(page: Page, size: Size, reportId: string): Promise<void> {
  await page.goto(`${A}/reports/reports`);
  await expectRowShows(page, 'reports-list', reportId, /\d{1,2}:\d{2}\s?[AP]M/);
  await expect(testid(page, 'reports-list-row').and(page.locator(`[data-id="${reportId}"]`))).not.toContainText('2026');
  await shot(page, '05-row', size.width);
}

async function titleWrapsBeforeClipping(page: Page, size: Size): Promise<void> {
  const block = page.locator('[data-block-id="wide"]');
  const title = block.locator('.report-block__request span');
  const measured = await title.evaluate((element) => {
    const style = getComputedStyle(element);
    const head = element.closest('.report-block__head')!.getBoundingClientRect();
    const request = element.closest('.report-block__request')!.getBoundingClientRect();
    return { height: element.getBoundingClientRect().height, line: parseFloat(style.lineHeight), head: head.width, request: request.width };
  });
  expect(measured.height, 'the long title takes a second line').toBeGreaterThan(measured.line * 1.5);
  expect(measured.height, 'and is clipped after the second one').toBeLessThanOrEqual(measured.line * 2.5);
  if (size.width <= PHONE) expect(measured.request, 'on a phone the actions leave the title the whole row').toBeGreaterThanOrEqual(measured.head - 1);
  await shot(page, '04-title', size.width);
}

async function amountsCarryTheirCurrency(page: Page, size: Size): Promise<void> {
  const region = page.locator('[data-block-id="wide"]').getByTestId('block-output-table');
  const cells = region.locator('td');
  await expect(cells.nth(5)).toHaveText('€21.00');
  await expect(cells.nth(6)).toHaveText('€121.00');
  await expect(cells.nth(6)).toHaveClass(/is-number/);
  await cells.nth(6).scrollIntoViewIfNeeded();
  await shot(page, '03-amounts', size.width);
  await region.evaluate((element) => element.scrollTo({ left: 0 }));
}

async function tableScrollsInsideItsBlock(page: Page, size: Size): Promise<void> {
  const block = page.locator('[data-block-id="wide"]');
  const region = block.getByTestId('block-output-table');
  await expectInside(region, block, 'the table region stays in its block');
  expect(await region.evaluate((element) => element.scrollWidth > element.clientWidth), 'the wide table scrolls').toBe(true);
  await region.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => region.evaluate((element) => element.scrollLeft), { message: 'the keyboard scrolls it' }).toBeGreaterThan(0);
  await expectInside(region.locator('caption'), region, 'its caption wraps in sight while the rows scroll');
  await shot(page, '03-table', size.width);
}

async function askWithoutReloading(page: Page, size: Size, reportId: string): Promise<void> {
  const turn = playedTurn(page);
  let calculated = () => {};
  const held = new Promise<void>((resolve) => (calculated = resolve));
  await page.route('**/api/reports/blocks/run', async (route) => {
    await held;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answeredBlock(reportId)) });
  });
  turn.script.push(
    asks(call('run-polish', 'run_block', { request: 'Total sales', sources: [{ key: 'sales', params: {} }] })),
    says('The total is **€471.30**.'),
  );
  await page.evaluate(() => (document.documentElement.dataset.polish = 'not-reloaded'));
  // The assistant's first round waits, as when the model takes its time to decide what to calculate.
  let decided = () => {};
  let deciding = true;
  await page.route('**/api/assistant/browser/turn', async (route) => {
    if (!deciding) return route.fallback();
    deciding = false;
    await new Promise<void>((resolve) => (decided = resolve));
    return route.fallback();
  });
  await testid(page, 'notebook-question').locator('input').fill('Total sales');
  await testid(page, 'notebook-ask').click();
  await expect(testid(page, 'notebook-writing'), 'the assistant waits before any block is calculated').toBeVisible();
  await expect(testid(page, 'notebook-pending'), 'no block steps until its calculation starts').toHaveCount(0);
  await testid(page, 'notebook-writing').scrollIntoViewIfNeeded();
  await shot(page, '00-waiting', size.width);
  decided();
  await expect(testid(page, 'notebook-pending')).toBeVisible();
  await expect(testid(page, 'notebook-writing')).toHaveCount(0);
  await expect(page.locator('.notebook__bubble', { hasText: 'Total sales' }), 'the answer never repeats the question').toHaveCount(1);
  await expectComposerAtFoot(page, size, 'while the block is calculated');
  calculated();
  const added = page.locator('[data-block-id="added"]');
  await expect(added).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-polish', 'not-reloaded');
  await added.scrollIntoViewIfNeeded();
  await expectComposerAtFoot(page, size, 'after the block arrives');
  await expectInside(added, page.locator('.notebook__blocks'), 'the new block fits its column');
  const [title, actions] = [await added.locator('.report-block__request').boundingBox(), await added.locator('.report-block__actions').boundingBox()];
  expect(actions!.y, 'a short title shares its row with the actions').toBeLessThan(title!.y + title!.height);
  const blocks = await page.locator('.notebook__blocks').boundingBox();
  const composer = await page.locator('.notebook__ask').boundingBox();
  expect(composer!.y - (blocks!.y + blocks!.height), 'the blocks reach down to the box').toBeLessThan(24);
  await shot(page, '01-composer', size.width);
}

async function answerShowsItsFormat(page: Page, size: Size): Promise<void> {
  const conversation = page.locator('.notebook__conversation');
  await expect(conversation.locator('strong')).toHaveText('€471.30');
  await expect(conversation).not.toContainText('**');
  await shot(page, '02-conversation', size.width);
}

async function polishFlow(browser: Browser, size: Size): Promise<void> {
  // A phone is worked with a finger: Ionic then pads the content for its on-screen keyboard.
  const { context, page } = await localOwner(browser, size, { hasTouch: size.width <= PHONE });
  const reportId = createCalculatedReport();
  try {
    await rowSaysTheTimeOnly(page, size, reportId);
    await page.route(/\/api\/reports\/reports\/detail(?:\?.*)?$/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(detail(reportId)) }));
    await page.route('**/api/reports/blocks/recalculate', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(tableBlock(reportId, 'wide', 1)) }));
    await page.goto(`${A}/reports/reports/${reportId}`);
    await expect(page.locator('[data-block-id="wide"]')).toBeVisible();
    await titleWrapsBeforeClipping(page, size);
    await amountsCarryTheirCurrency(page, size);
    await tableScrollsInsideItsBlock(page, size);
    await askWithoutReloading(page, size, reportId);
    await answerShowsItsFormat(page, size);
  } finally {
    await api(context, A, 'POST', '/reports/reports/delete', { id: reportId });
    await context.close();
  }
}

test.beforeAll(() => mkdirSync(SHOTS, { recursive: true }));

for (const size of SIZES) {
  test(`REPORTS-F02 — the notebook keeps its box at the foot, formats answers and fits wide blocks at ${size.width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    await polishFlow(browser, size);
  });
}
