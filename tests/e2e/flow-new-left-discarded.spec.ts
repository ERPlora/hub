// flow: FLOW-F09 FLOW-F18
// A new automation left through «Mis apps» with its changes discarded is gone when a new one is opened again: Ionic keeps
// the page of the new automation under the screens opened after it, and opening it again shows that same page. It starts
// blank, or with the assistant's draft its address names as the assistant wrote it, as the owner of `a`, in Spanish, at
// the fleet's three sizes. The drafts carry the run's tag and go away around the file.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { openFromMyApps } from './topbar';
import { question } from './unsaved-back-helpers';

const TAG = 'E2E left new flow';

const forget = () => psql(`delete from flow_draft where name like '${TAG}%'; delete from flow_flow where name like '${TAG}%'`);
test.beforeAll(forget);
test.afterAll(forget);

const nameField = (page: Page) => shown(page).locator('[data-testid=flow-editor-name] input');

/** Through «Mis apps» to Taxes, its changes discarded on the way out, and back to the list of Automations. */
async function awayAndBackToTheList(page: Page): Promise<void> {
  await openFromMyApps(page, 'Impuestos');
  await question(page).locator('.ep-form-modal__submit').click();
  await page.waitForURL(/\/tax\//);
  await openFromMyApps(page, 'Automatizaciones');
  await page.waitForURL(/\/flow\/automations$/);
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`FLOW-F09 a new automation discarded on the way out starts blank when opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/flow/automations/new');
    await saveSessionForTheSweep(context);
    await nameField(page).fill(`${TAG} ${label}`);

    await awayAndBackToTheList(page);
    await shown(page).locator('[data-testid=flow-new]').click();
    await page.waitForURL(/\/flow\/automations\/new$/);

    await expect(nameField(page)).toHaveValue('');
    await capture(page, `flow-new-after-discard-${label}`);
    await context.close();
  });

  test(`FLOW-F18 a draft discarded on the way out comes back as the assistant wrote it, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/flow/automations');
    const definition = { trigger: { kind: 'manual' }, steps: [{ id: 's1', kind: 'delay', seconds: 60 }] };
    const drafted = async (name: string) => {
      const draft = await api<{ id: string }>(context, A, 'POST', '/flow/drafts', { name, definition, notes: [] });
      expect(draft.status, JSON.stringify(draft.data)).toBe(201);
      return draft.data.id;
    };
    const first = await drafted(`${TAG} ${label} first`);
    const second = await drafted(`${TAG} ${label} second`);

    await page.goto(`${A}/flow/automations/new?draft=${first}`);
    await expect(nameField(page)).toHaveValue(`${TAG} ${label} first`);
    await nameField(page).fill(`${TAG} ${label} changed`);
    await awayAndBackToTheList(page);
    await shown(page).locator(`[data-testid=flow-draft-review-${first}]`).click();
    await expect(nameField(page)).toHaveValue(`${TAG} ${label} first`);

    await nameField(page).fill(`${TAG} ${label} changed again`);
    await awayAndBackToTheList(page);
    await shown(page).locator(`[data-testid=flow-draft-review-${second}]`).click();
    await expect(nameField(page)).toHaveValue(`${TAG} ${label} second`);
    await capture(page, `flow-draft-after-discard-${label}`);
    await context.close();
  });
}
