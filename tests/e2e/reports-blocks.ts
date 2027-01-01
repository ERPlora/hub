// The notebook of Reports in a spec: a new one opened from «New report», the block its played turn answers with, and
// an item of that block's menu.
import { expect, type Page } from '@playwright/test';

import { testid } from './page-on-view';

/** Sales as a report or a block answers it. */
export const SALES_SOURCE = { key: 'sales', label: 'Sales', params: {}, shown: [], dates: [] };
/** The period a new report is opened with, as the Hub says a block counted it. */
export const THIS_MONTH = { period: 'this_month', period_from: null, period_to: null };

export function answerBlock(reportId: string) {
  return {
    id: 'e2e-block',
    report_id: reportId,
    position: 1,
    request: 'Sales this month',
    sources: [SALES_SOURCE],
    chart: '',
    result: {
      status: 'done',
      outputs: [
        { type: 'text', text: 'Sales reached €1,200.50 this month.' },
        { type: 'figure', label: 'Sales', value: 1200.5, format: 'currency' },
        { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue', 'Wed'], values: [400, 500, 300.5], format: 'currency' },
      ],
      error: null,
      duration_ms: 12,
      corrected: false,
      calculated_at: '2026-12-05T10:00:00Z',
    },
    told: '{"ok":true,"block_id":"e2e-block"}',
    report_period: THIS_MONTH,
  };
}

export async function newNotebook(page: Page): Promise<string> {
  // The list first: the empty one offers «New report» itself, and the table's «+» only comes with reports.
  await expect(testid(page, 'reports-empty').or(testid(page, 'reports-list-row').first())).toBeVisible();
  // The notebook offers the assistant its tools once it has read them: a request asked before goes without them.
  const tools = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/reports/tools');
  if (await testid(page, 'reports-empty-new').isVisible()) await testid(page, 'reports-empty-new').click();
  else await testid(page, 'reports-list-add').click();
  // «New report» opens the empty notebook at once: no data is chosen first.
  await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
  await tools;
  return page.url().split('/').at(-1)!;
}

// No wait for the menu to finish closing: opening it again at once, as a quick hand does, must work.
export async function openBlockItem(page: Page, action: string): Promise<void> {
  await testid(page, 'block-e2e-block-menu').click();
  await page.locator(`ion-popover:not(.overlay-hidden) [data-testid="block-e2e-block-${action}"]`).click();
}

/** Asks `text` in the notebook's box. */
export async function askNotebook(page: Page, text: string): Promise<void> {
  await testid(page, 'notebook-question').locator('input').fill(text);
  await testid(page, 'notebook-ask').click();
}
