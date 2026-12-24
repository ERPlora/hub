// flow: REPORTS-F13
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Browser, type BrowserContext, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { horizontalOverflow, testid } from './page-on-view';
import { A } from './stack';
import { painted } from './still';
import { SALES_SOURCE } from './reports-blocks';
import { inBusinessA, localOwner } from './reports-local-auth';
import { toastSaying } from './toast-helpers';

const SHOTS = '/tmp/reports-home-shots';
const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1112 },
  { width: 1280, height: 900 },
] as const;
const TITLE = 'Home panel review';
const OUTPUTS = [
  { type: 'text', text: 'Sales reached €1,200.50 this month.' },
  { type: 'figure', label: 'Sales', value: 1200.5, format: 'currency' },
  { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue', 'Wed'], values: [400, 500, 300.5], format: 'number' },
];

interface Seeded {
  report: string;
  block: string;
}

/** A saved report with one block its owner calculated: what «Put on Home» is offered on. */
function seed(): Seeded {
  const python = [
    'import json',
    'from django.contrib.auth import get_user_model',
    'from django.utils import timezone',
    'from apps.reports.models import Block, Report',
    'from base.services.sessions import ensure_hub_user',
    'person = ensure_hub_user(get_user_model().objects.get(username="reports-e2e-owner"))',
    `Report.objects.filter(title=${JSON.stringify(TITLE)}).delete()`,
    `report = Report.objects.create(title=${JSON.stringify(TITLE)}, saved_at=timezone.now(), saved_by=person, created_by=person, period="this_month")`,
    `block = Block.objects.create(report=report, position=1, request="Sales this month", code="show.text(1)", sources=[{"key": "sales", "params": {}}], status="done", outputs=json.loads(${JSON.stringify(JSON.stringify(OUTPUTS))}), calculated_at=timezone.now(), calculated_by=person)`,
    'print(json.dumps({"report": str(report.pk), "block": str(block.pk)}))',
  ].join('\n');
  return inBusinessA<Seeded>(python);
}

/** The isolated function does not run in the e2e stack: every calculation of the block answers what it drew. */
async function calculated(context: BrowserContext, seeded: Seeded, pinned: () => boolean): Promise<void> {
  await context.route(/\/api\/reports\/blocks\/recalculate$/, async (route) => {
    const body = {
      id: seeded.block,
      report_id: seeded.report,
      position: 1,
      request: 'Sales this month',
      sources: [SALES_SOURCE],
      chart: '',
      pinned: pinned(),
      result: {
        status: 'done',
        outputs: OUTPUTS,
        error: null,
        duration_ms: 12,
        corrected: false,
        calculated_at: '2026-12-05T10:00:00Z',
      },
    };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

async function chooseInMenu(page: Page, seeded: Seeded, label: string): Promise<void> {
  await testid(page, `block-${seeded.block}-menu`).click();
  const item = page.locator(`ion-popover:not(.overlay-hidden) [data-testid="block-${seeded.block}-home"]`);
  await expect(item).toHaveText(label);
  await item.click();
  await expect(page.locator('ion-popover:not(.overlay-hidden)')).toHaveCount(0);
}

const panelOn = (page: Page, seeded: Seeded): Locator =>
  testid(page, 'widget-board').locator(`[data-key="reports.block.${seeded.block}"]`);

async function shoot(page: Page, panel: Locator, width: number): Promise<void> {
  await panel.scrollIntoViewIfNeeded();
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await painted(page);
    expect(await horizontalOverflow(page), `${width}: no horizontal overflow`).toBeLessThanOrEqual(0);
    writeFileSync(join(SHOTS, `home-panel-${width}-${scheme}.png`), await capture(page, `REPORTS-F13-home-${width}-${scheme}`));
  }
  await page.emulateMedia({ colorScheme: 'light' });
}

/** Another device of the business: its own board, which only offers the panel among the available ones. */
async function onAnotherDevice(browser: Browser, owner: BrowserContext, seeded: Seeded, width: number): Promise<void> {
  const context = await browser.newContext({ baseURL: A, viewport: { width, height: 900 } });
  try {
    await context.addCookies(await owner.cookies());
    await calculated(context, seeded, () => true);
    const page = await context.newPage();
    await page.goto(`${A}/`);
    await expect(testid(page, 'widget-board').locator('[data-testid="widget"]').first()).toBeVisible();
    await expect(panelOn(page, seeded)).toHaveCount(0);
    await testid(page, 'widgets-customize').click();
    const picker = page.locator('ion-modal[data-testid="widgets-picker"]:not(.overlay-hidden)');
    await expect(picker.locator(`[data-testid="widgets-available-item"][data-key="reports.block.${seeded.block}"]`)).toContainText(TITLE);
  } finally {
    await context.close();
  }
}

async function homeFlow(browser: Browser, size: (typeof SIZES)[number]): Promise<void> {
  const { context, page } = await localOwner(browser, size);
  try {
    const seeded = seed();
    let pinned = false;
    await calculated(context, seeded, () => pinned);
    await page.goto(`${A}/reports/reports/${seeded.report}`);
    await expect(page.locator(`[data-block-id="${seeded.block}"] .ep-chart[data-kind="line"]`)).toBeVisible();

    await chooseInMenu(page, seeded, 'Put on Home');
    pinned = true;
    await expect(toastSaying(page, 'Put on Home')).toBeVisible();
    await page.goto(`${A}/`);
    const panel = panelOn(page, seeded);
    await expect(panel).toContainText(TITLE);
    await expect(panel).toContainText('Sales this month');
    await expect(panel).toContainText('€1,200.50');
    await expect(panel.locator('.ep-chart[data-kind="line"]')).toBeVisible();
    await shoot(page, panel, size.width);

    await onAnotherDevice(browser, context, seeded, size.width);

    await panel.click();
    await expect(page).toHaveURL(`${A}/reports/reports/${seeded.report}`);
    await expect(page.locator(`[data-block-id="${seeded.block}"] .ep-chart`)).toBeVisible();
    await chooseInMenu(page, seeded, 'Remove from Home');
    pinned = false;
    await expect(toastSaying(page, 'Removed from Home')).toBeVisible();
    await page.goto(`${A}/`);
    await expect(testid(page, 'widget-board').locator('[data-testid="widget"]').first()).toBeVisible();
    await expect(panelOn(page, seeded)).toHaveCount(0);
  } finally {
    await context.close();
  }
}

test.beforeAll(() => mkdirSync(SHOTS, { recursive: true }));

for (const size of SIZES) {
  test(`REPORTS-F13 — a block goes on the Home, opens its report and comes off at ${size.width}`, async ({ browser }) => {
    test.setTimeout(180_000);
    await homeFlow(browser, size);
  });
}
