// flow: REPORTS-F05 REPORTS-F07
// The answer of «Duplicate» lost on its way in Chrome, the connection cut after the server made the copy: the notice says
// that it could not be confirmed, and duplicating again leaves one copy of the report, or of the block.
import { expect, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { loseTheAnswer } from './lost-answer';
import { shown, testid } from './page-on-view';
import { psql } from './psql';
import { answerBlock } from './reports-blocks';
import { inBusinessA, localOwner } from './reports-local-auth';
import { capturedAtSizes, REVIEW_SIZES } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const TAG = `E2E Lost report ${Date.now()}`;
const DESK = { width: 1440, height: 900 };

const forget = () => {
  psql(`delete from reports_block where report_id in (select id from reports_report where title like '%${TAG}%')`);
  psql(`delete from reports_report where title like '%${TAG}%'`);
};
test.afterAll(forget);

/** A saved report with one block, calculated. */
function savedReport(title: string): { report: string; block: string } {
  return inBusinessA(
    [
      'import json',
      'from django.utils import timezone',
      'from apps.reports.models import Block, Report',
      `report = Report.objects.create(title="${title}", saved_at=timezone.now())`,
      'block = Block.objects.create(report=report, position=1, request="Sales this month", code="show.text(1)", status="done")',
      'print(json.dumps({"report": str(report.pk), "block": str(block.pk)}))',
    ].join('; '),
  );
}

test('REPORTS-F07: «Duplicar» a report after a lost answer leaves one copy', async ({ browser }) => {
  const title = `${TAG} list`;
  const { report } = savedReport(title);
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const duplicate = shown(page).locator(`[data-testid=reports-list-row-${report}-duplicate]`);
    const answer = await loseTheAnswer(page, '/reports/reports/duplicate');
    await duplicate.click();
    const said = toastSaying(page, 'No hemos podido confirmar si el informe se duplicó. Si vuelves a duplicarlo no se hará otra copia.');
    await expect(said).toBeVisible();
    expect(answer().status).toBe(201);
    await capturedAtSizes(page, 'lost-answer-report-copy', REVIEW_SIZES, async () => {
      await expect(said).toBeInViewport();
    });
    await page.setViewportSize(DESK);
    await afterADoubleTap(page);
    await duplicate.click();
    await expect(toastSaying(page, 'Informe duplicado')).toBeVisible();
    expect(psql(`select count(*) from reports_report where title like '%${title}'`)).toBe('2');
  } finally {
    await context.close();
  }
});

test('REPORTS-F05: «Duplicar» a block after a lost answer leaves one copy, right below', async ({ browser }) => {
  const { report, block } = savedReport(`${TAG} notebook`);
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    // The isolated function that calculates is not part of this stack: each block answers a fixed result.
    await page.route('**/api/reports/blocks/recalculate', async (route) => {
      const { id } = route.request().postDataJSON() as { id: string };
      await route.fulfill({ json: { ...answerBlock(report), id } });
    });
    await page.goto(`${A}/reports/reports/${report}`);
    const duplicate = async () => {
      await testid(page, `block-${block}-menu`).click();
      await page.locator(`ion-popover:not(.overlay-hidden) [data-testid="block-${block}-duplicate"]`).click();
    };
    const menus = shown(page).locator('[data-testid^="block-"][data-testid$="-menu"]');
    const answer = await loseTheAnswer(page, '/reports/blocks/duplicate');
    await duplicate();
    const said = toastSaying(page, 'No hemos podido confirmar si el bloque se duplicó. Si vuelves a duplicarlo no se hará otra copia.');
    await expect(said).toBeVisible();
    expect(answer().status).toBe(201);
    await capturedAtSizes(page, 'lost-answer-block-copy', REVIEW_SIZES, async () => {
      await expect(said).toBeInViewport();
    });
    await page.setViewportSize(DESK);
    await expect(menus).toHaveCount(1);
    await duplicate();
    await expect(menus).toHaveCount(2);
    expect(psql(`select count(*) from reports_block where report_id = '${report}'`)).toBe('2');
  } finally {
    await context.close();
  }
});
