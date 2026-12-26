// flow: FLOW-F14 FLOW-F26
// A saved automation left through «Mis apps» with its changes discarded opens again as saved: Ionic keeps the page of the
// automation under the screens opened after it, and opening that automation again from the list shows that same page.
// Its new name and a secret half typed in «Secretos» of its call are gone, as the owner of `a`, in Spanish, at the
// fleet's three sizes. The automations carry the run's tag and go away around the file.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { deleteFlowsNamed } from './flow-helpers';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';
import { openFromMyApps } from './topbar';
import { question } from './unsaved-back-helpers';

const TAG = 'E2E left saved flow';
const CALL = { id: 's1', kind: 'http', method: 'GET', url: 'https://example.com/', headers: {}, body: '', timeout: 10 };

appsOnForTheFile(['flow', 'tax']);
test.beforeAll(() => deleteFlowsNamed(TAG));
test.afterAll(() => deleteFlowsNamed(TAG));

const nameField = (page: Page) => shown(page).locator('[data-testid=flow-editor-name] input');
const secretName = (page: Page) => shown(page).locator('[data-testid=flow-http-secrets-s1-name] input');

/** Through «Mis apps» to Taxes, the changes discarded on the way out, and back to the automation from the list. */
async function awayAndBackTo(page: Page, { id, name }: { id: string; name: string }): Promise<void> {
  await openFromMyApps(page, 'Impuestos');
  await question(page).locator('.ep-form-modal__submit').click();
  await page.waitForURL(/\/tax\//);
  await openFromMyApps(page, 'Automatizaciones');
  await page.waitForURL(/\/flow\/automations$/);
  await shown(page).locator('[data-testid=flow-list-search] input').fill(name);
  await expect(shown(page).locator('[data-testid=flow-list-row]')).toHaveCount(1);
  // The row may lie where «Automatizaciones» was tapped in «Mis apps» a moment ago: sooner, the shell takes it for a repeat.
  await afterADoubleTap(page);
  await shown(page).locator(`[data-testid=flow-list-row][data-id="${id}"] strong`).first().click();
  await page.waitForURL(new RegExp(`/flow/automations/${id}$`));
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`FLOW-F14 a saved automation discarded on the way out opens again as saved, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const name = `${TAG} ${label} ${Date.now().toString(36)}`;
    const { context, page } = await signedInSpanish(browser, size, '/flow/automations');
    await saveSessionForTheSweep(context);
    const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name, trigger: { kind: 'manual' }, steps: [CALL] });
    expect(created.status, JSON.stringify(created.data)).toBe(201);
    const automation = { id: created.data.id, name };
    await page.goto(`${A}/flow/automations/${automation.id}`);
    await expect(nameField(page)).toHaveValue(name);

    await nameField(page).fill(`${name} cambiada`);
    await awayAndBackTo(page, automation);
    await expect(nameField(page)).toHaveValue(name);

    await shown(page).locator('[data-testid=flow-step-open-s1]').click();
    await secretName(page).fill('STRIPE_KEY');
    await awayAndBackTo(page, automation);
    await expect(nameField(page)).toHaveValue(name);
    await shown(page).locator('[data-testid=flow-step-open-s1]').click();
    await expect(secretName(page)).toHaveValue('');
    await capture(page, `flow-saved-after-discard-${label}`);
    await context.close();
  });
}
