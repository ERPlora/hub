// flow: FLOW-F18
// A draft of the assistant turned on before «Save» left the screen empty with «That draft is no longer waiting.»: the
// save creates the automation and turns it on in a second request, and the list without the draft came in between. Now
// its automation opens with «Saved.»; if it could not be turned on, it opens saying so and «Save» tries again on it.
import { type BrowserContext, expect, type Page, type Route, test } from '@playwright/test';

import { capture } from './captures';
import { onAutomations } from './flow-helpers';
import { api } from './hub-api';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

const TAG = 'E2E draft on';
const TURN_ON = '**/api/flow/flows/set_enabled';

const forget = () => psql(`delete from flow_draft where name like '${TAG}%'; delete from flow_flow where name like '${TAG}%'`);
test.beforeAll(forget);
test.afterAll(forget);

/** A draft named `name` reviewed, switched on and saved. The request that turns it on goes to `turnOn` once the list of
 *  drafts, open in another page of the owner, has come without it. */
async function savedSwitchedOn(context: BrowserContext, page: Page, name: string, turnOn: (route: Route) => Promise<void>): Promise<void> {
  const definition = { trigger: { kind: 'manual' }, steps: [{ id: 's1', kind: 'delay', seconds: 60 }] };
  const draft = await api<{ id: string }>(context, A, 'POST', '/flow/drafts', { name, definition, notes: [] });
  expect(draft.status, JSON.stringify(draft.data)).toBe(201);
  const elsewhere = await context.newPage();
  await elsewhere.goto(`${A}/flow/automations`);
  const waiting = shown(elsewhere).locator(`[data-testid=flow-draft-${draft.data.id}]`);
  await expect(waiting).toBeVisible();
  await page.route(TURN_ON, async (route) => {
    await expect(waiting).toHaveCount(0);
    // The page that saves hears of it on a stream of its own, and nothing on it shows that it has.
    await page.waitForTimeout(1_000);
    await turnOn(route);
  });
  await shown(page).locator(`[data-testid=flow-draft-review-${draft.data.id}]`).click();
  await shown(page).locator('[data-testid=flow-editor-enabled]').click();
  await expect(shown(page).locator('[data-testid=flow-editor-state]')).toContainText('Active');
  await shown(page).locator('[data-testid=flow-editor-save]').click();
  await page.waitForURL(/\/flow\/automations\/[0-9a-f-]+$/, { timeout: 30_000 });
}

/** Whether each automation called `name` is on, as the business has it saved. */
const made = (name: string) => psql(`select enabled from flow_flow where name = '${name}'`).trim();

for (const size of FLEET_SIZES) {
  const viewport = { ...size, label: `${size.width}x${size.height}` };

  test(`FLOW-F18 a draft turned on and saved opens its automation at ${viewport.label}`, async ({ browser }) => {
    await onAutomations(browser, viewport, TAG, async ({ context, page, name }) => {
      await savedSwitchedOn(context, page, name, (route) => route.continue());
      await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Saved.');
      await expect(shown(page).locator('[data-testid=flow-editor-state]')).toContainText('Active');
      await capture(page, `flow-draft-saved-${viewport.label}`);
      expect(made(name)).toBe('t');
    });
  });

  test(`FLOW-F18 one that could not be turned on opens saying so, and «Save» turns it on at ${viewport.label}`, async ({ browser }) => {
    await onAutomations(browser, viewport, TAG, async ({ context, page, name }) => {
      await savedSwitchedOn(context, page, name, (route) => route.abort());
      await expect(shown(page).locator('[data-testid=flow-editor-error]')).toContainText('It could not be done right now.');
      await capture(page, `flow-draft-not-on-${viewport.label}`);
      expect(made(name)).toBe('f');

      await page.unroute(TURN_ON);
      await shown(page).locator('[data-testid=flow-editor-save]').click();
      await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Saved.');
      expect(made(name)).toBe('t');
    });
  });
}
