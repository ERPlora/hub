// flow: FLOW-F10, FLOW-F18
// An automation that starts every Sunday read «Todos los domingo a las 9:00», and every Saturday «Todos los sábado»:
// the sentence took the day as the «Day of the week» list says it. Each day now has its own whole sentence, in English
// and in Spanish. At each size and in each language, the owner of hub `a` reviews a draft of the assistant that starts
// every Sunday and reads «When this happens…»; then builds one that starts every Saturday in the editor, saves it and
// reads the same sentence under its name in the list. Each size and language leaves its captures.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { choose, idFromUrl, newAutomationIn, signedIn } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { FLEET_SIZES, horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

const KEY = 'FIX-HUB-FLOW-WEEKDAY-EVERY-WEEK';
const TAG = 'E2E every week';
const LANGUAGES = [
  { code: 'en', schedule: 'On a schedule', everyWeek: 'Every week', saturday: 'Saturday', sundays: 'Every Sunday at 9:00 AM', saturdays: 'Every Saturday at 9:00 AM' },
  { code: 'es', schedule: 'Según un horario', everyWeek: 'Todas las semanas', saturday: 'sábado', sundays: 'Todos los domingos a las 9:00', saturdays: 'Todos los sábados a las 9:00' },
] as const;
const SUNDAY_DRAFT = { trigger: { kind: 'schedule', every: 'week', weekday: 6, time: '09:00' }, steps: [{ id: 's1', kind: 'delay', seconds: 60 }] };

const forget = () => psql(`delete from flow_draft where name like '${TAG}%'; delete from flow_flow where name like '${TAG}%'`);
test.beforeAll(forget);
test.afterAll(forget);

/** «When this happens…» of the editor, the sentence it starts with under it. */
const whenItStarts = (page: Page): Locator => shown(page).locator('[data-testid=flow-trigger-open]');

async function noSidewaysScroll(page: Page): Promise<void> {
  expect(await horizontalOverflow(page), 'no sideways scroll').toBeLessThanOrEqual(0);
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;
  for (const language of LANGUAGES) {
    test(`FLOW-F10, F18: a weekly automation names its day as ${language.code} says it every week, at ${label}`, async ({ browser }) => {
      const { context, page } = await signedIn(browser, '/', size);
      const name = `${TAG} ${language.code} ${label} ${Date.now().toString(36)}`;
      try {
        const draft = await api<{ id: string }>(context, A, 'POST', '/flow/drafts', { name: `${name} draft`, definition: SUNDAY_DRAFT, notes: [] });
        expect(draft.status, JSON.stringify(draft.data)).toBe(201);
        await newAutomationIn(page, language.code);
        await page.goto(`${A}/flow/automations`);
        await shown(page).locator(`[data-testid=flow-draft-review-${draft.data.id}]`).click();
        await expect(whenItStarts(page)).toContainText(language.sundays);
        await noSidewaysScroll(page);
        await capture(page, `${KEY}-sunday-draft-${language.code}-${label}`);

        const editor = await newAutomationIn(page, language.code);
        await editor.locator('[data-testid=flow-editor-name] input').fill(name);
        await whenItStarts(page).click();
        await choose(page, 'flow-trigger-kind', language.schedule);
        await choose(page, 'flow-trigger-every', language.everyWeek);
        await choose(page, 'flow-trigger-weekday', language.saturday);
        await expect(whenItStarts(page)).toContainText(language.saturdays);
        await noSidewaysScroll(page);
        await capture(page, `${KEY}-saturday-editor-${language.code}-${label}`);
        await editor.locator('[data-testid=flow-editor-add-delay]').click();
        await editor.locator('[data-testid=flow-editor-save]').click();
        await page.waitForURL(/\/flow\/automations\/[0-9a-f-]+$/);
        const id = idFromUrl(page);

        await page.goto(`${A}/flow/automations`);
        await shown(page).locator('[data-testid=flow-list-search] input').fill(name);
        const row = shown(page).locator('[data-testid=flow-list-row]').filter({ hasText: name });
        await expect(row).toHaveCount(1);
        await expect(row.locator('.flow-list__name .flow-list__when')).toHaveText(language.saturdays);
        await noSidewaysScroll(page);
        await capture(page, `${KEY}-saturday-list-${language.code}-${label}`);
        expect(psql(`select schedule->>'weekday' from flow_flow where id = '${id}'`).trim()).toBe('5');
        await saveSessionForTheSweep(context);
      } finally {
        await context.close();
      }
    });
  }
}
