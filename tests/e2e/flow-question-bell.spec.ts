// Whoever may answer a question an automation waits on is told by the bell on whatever screen they are, end to end in the
// three sizes: the owner is on Home when an automation stops to ask the employees; the bell gains it live, says «1
// automation is waiting for your answer» as the server does, in English and in Spanish, and leads to «Waiting for your
// answer», where they answer it and the bell forgets it. An employee's bell counts the one asked of employees and not
// the one asked of whoever runs the business.
// flow: FLOW-F40 FLOW-F29
import { expect, test } from '@playwright/test';

import { actionBell, expectTheServersWords, featureNotice, noticeButton, serverCounter } from './action-center';
import { capture } from './captures';
import { manualFlow, signedIn } from './flow-helpers';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const TAG = 'E2E FlowBell';
const KEY = 'flow.waiting_for_you';

function cleanUp(): void {
  const flows = `select id from flow_flow where name like '${TAG}%'`;
  psql(
    [
      `delete from flow_question where flow_id in (${flows})`,
      `delete from flow_flowrun where flow_id in (${flows})`,
      `delete from flow_flow where id in (${flows})`,
    ].join('; '),
  );
}

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

for (const viewport of VIEWPORTS) {
  test(`FLOW-F40 the bell tells whoever may answer that an automation waits, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedIn(browser, '/', viewport);
    const asks = async (title: string, role: string): Promise<void> => {
      const id = await manualFlow(context, `${TAG} ${title} ${viewport.label}`, [{ id: 's1', kind: 'ask', title, role }], []);
      expect((await api(context, A, 'POST', '/flow/flows/run', { id })).status).toBe(200);
    };
    try {
      const before = (await serverCounter(context, KEY))?.count ?? 0;
      expect(before, 'nothing else waits in this business').toBe(0);
      await expect(actionBell(page)).toBeVisible();

      // An automation stops to ask while the owner is on Home: their bell gains it by itself.
      await asks('May we refund Ana?', 'employee');
      const featured = await featureNotice(page, '1 automation is waiting for your answer');
      const counter = await serverCounter(context, KEY);
      expect(counter).toMatchObject({ count: 1, severity: 'warning' });
      await expectTheServersWords(featured, counter!);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `FLOW-F40-bell-${viewport.label}`);

      // The employee hears only of what is asked of employees.
      await asks('May we close early?', '');
      expect((await serverCounter(context, KEY))?.count).toBe(2);
      const employee = await signedIn(browser, '/', viewport, EMPLOYEE);
      try {
        expect((await serverCounter(employee.context, KEY))?.count).toBe(1);
      } finally {
        await employee.context.close();
      }

      // In Spanish, two of them; its button leads to «Esperan tu respuesta».
      await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
      await page.reload();
      const enEspanol = await featureNotice(page, '2 automatizaciones esperan tu respuesta');
      await capture(page, `FLOW-F40-bell-es-${viewport.label}`);
      await noticeButton(enEspanol, 'Contestar ahora').click();
      await page.waitForURL(/\/flow\/automations$/);
      const inbox = shown(page).locator('[data-testid=flow-inbox]');
      await expect(inbox).toBeInViewport();
      await expect(inbox.locator('article')).toHaveCount(2);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `FLOW-F40-inbox-${viewport.label}`);

      // Answered, the bell forgets them.
      for (const left of [1, 0]) {
        await inbox.locator('[data-testid^=flow-question-reject-]').first().click();
        await expect(toastSaying(page, 'Contestada que no.').first()).toBeVisible();
        await expect(inbox.locator('article')).toHaveCount(left);
      }
      await expect.poll(async () => serverCounter(context, KEY)).toBeUndefined();
      await page.goto('/');
      await expect(actionBell(page)).toBeVisible();
      await expect(actionBell(page)).not.toHaveAccessibleName(/automatizaci/);
    } finally {
      cleanUp();
      await context.close();
    }
  });
}
