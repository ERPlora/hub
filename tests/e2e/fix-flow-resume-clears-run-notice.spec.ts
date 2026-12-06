// flow: FLOW-F15 FLOW-F24
// «Run now» stops for a missing permission and the editor says above «It ran and stopped by an error: …». Once the
// permission is granted and History resumes that run, the run says «Finished well» and that notice is gone without
// reloading: the screen never says at once that the run finished well and that it stopped. The owner of hub `a`
// runs a manual automation that creates a task, at 390, 834 and 1440 px; each size leaves its captures. Its
// automations and their tasks are deleted however the test ends.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { confirmDialog, expectInWords, ownerOnAutomations, runWithoutPermission } from './flow-helpers';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';
import { toastSaying } from './toast-helpers';

const KEY = 'FIX-HUB-FLOW-RESUME-CLEARS-RUN-NOTICE';
const TAG = 'E2E FlowResumeNotice';
const STOPPED = 'It ran and stopped by an error: It tried to do something you have not allowed it to do (“Create a task”), so it stopped.';

function cleanUp(): void {
  const flows = `select id from flow_flow where name like '${TAG}%'`;
  psql(
    [
      `delete from flow_flowrun where flow_id in (${flows})`,
      `delete from flow_flow where id in (${flows})`,
      `delete from task_task where title like '${TAG}%'`,
    ].join('; '),
  );
}

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

for (const viewport of VIEWPORTS) {
  test(`FLOW-F24 resuming the run «Run now» stopped takes the editor's notice of it away, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const stage = await ownerOnAutomations(browser, viewport, TAG);
    const { context, page } = stage;
    try {
      await runWithoutPermission(stage, `${TAG} follow-up`);
      const notice = shown(page).locator('[data-testid=flow-editor-error]');
      await expect(notice).toContainText(STOPPED);

      await shown(page).locator('[data-testid=flow-editor-tab-permissions]').click();
      await shown(page).locator('[data-testid=flow-perm-grantall]').click();
      await expect(toastSaying(page, 'Permissions updated.')).toBeVisible();

      await shown(page).locator('[data-testid=flow-editor-tab-history]').click();
      const stopped = shown(page).locator('[data-testid^=flow-run-]').filter({ hasText: 'Stopped by an error' }).first();
      const runId = (await stopped.getAttribute('data-testid'))!;
      await stopped.locator('[data-testid^=flow-run-retry-]').click();
      await confirmDialog(page, 'Resume it from the step that failed?');
      await expect(toastSaying(page, 'Resumed: it finished well.')).toBeVisible();
      await expect(shown(page).locator(`[data-testid=${runId}]`)).toContainText('Finished well');
      await expect(notice).toHaveCount(0);
      expect(psql(`select count(*) from task_task where title = '${TAG} follow-up'`).trim()).not.toBe('0');

      await expectInWords(page, context);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `${KEY}-${viewport.label}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}
