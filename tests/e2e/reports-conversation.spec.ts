// flow: REPORTS-F09 REPORTS-F02
// Each report keeps its own conversation with the assistant: a notebook opened with «Analyze» starts empty with its
// suggested questions, what is asked in it is not in the other report, nor the other way round, nor in the assistant's
// panel, also after a reload. The assistant's turn is played by the spec.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { shown, testid } from './page-on-view';
import { playedTurn, says } from './played-turn';
import { askNotebook, newNotebook } from './reports-blocks';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots } from './reports-shots';
import { A } from './stack';
import { openAssistant, pressBarAction } from './topbar';

const FIRST = ['How much did I sell this month?', 'You sold €120.00 this month.'];
const SECOND = ['At what hours do I sell most?', 'You sell most at 1 pm.'];

/** The bubbles of the notebook's conversation, beside its blocks. */
const conversation = (page: Page) => shown(page).locator('.notebook__conversation .notebook__bubble');

async function save(page: Page): Promise<void> {
  await pressBarAction(page, 'notebook-save');
  await page.locator('[data-testid="notebook-save-modal-submit"]:visible').click();
  await expect(page.locator('[data-testid="notebook-save-modal"]')).toBeHidden();
}

appsOnForTheFile(['sale', 'reports']);
test.beforeAll(prepareReportShots);

test('REPORTS-F09 — a notebook opened with «Analyze» has its own conversation, apart from another report and from the panel', async ({ browser }) => {
  const { context, page } = await localOwner(browser, { width: 1440, height: 900 });
  try {
    const existing = await api<{ rows: { id: string }[] }>(context, A, 'GET', '/reports/reports?limit=50');
    for (const row of existing.data.rows) await api(context, A, 'POST', '/reports/reports/delete', { id: row.id });
    const turn = playedTurn(page);
    const first = await newNotebook(page);
    turn.script.push(says(FIRST[1]));
    await askNotebook(page, FIRST[0]);
    await expect(conversation(page)).toHaveText(FIRST);
    await save(page);

    await page.goto(`${A}/sale/sales`);
    const analyze = page.getByRole('button', { name: 'Analyze', exact: true });
    await expect(analyze).toBeVisible();
    await analyze.click();
    await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
    expect(page.url()).not.toContain(first);
    await expect(testid(page, 'notebook-suggestion-0')).toBeVisible();
    await expect(conversation(page)).toHaveCount(0);
    await captureReports(page, 'conversation-analyze-1440', 'light');
    turn.script.push(says(SECOND[1]));
    await askNotebook(page, SECOND[0]);
    await expect(conversation(page)).toHaveText(SECOND);
    expect(turn.bodies.at(-1)?.messages).toEqual([{ role: 'user', content: SECOND[0] }]);

    await page.goto(`${A}/reports/reports/${first}`);
    await expect(conversation(page)).toHaveText(FIRST);
    await page.reload();
    await expect(conversation(page)).toHaveText(FIRST);
    await captureReports(page, 'conversation-first-1440', 'light');

    const panel = await openAssistant(page);
    await expect(panel.locator('[data-testid="assistant-empty"]')).toBeVisible();
    await expect(panel).not.toContainText(FIRST[0]);
    await expect(panel).not.toContainText(SECOND[0]);
  } finally {
    await context.close();
  }
});
