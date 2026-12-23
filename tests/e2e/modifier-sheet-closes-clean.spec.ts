// flow: MODIFIER-F04
// Closing a group's sheet leaves no uncaught error in the page: the sheet used to be taken out while Ionic was still
// putting it back where it was, and every close threw «Cannot read properties of null (reading 'insertBefore')»
// (hub#4057). Opened from its row and from its link, closed with «Close», with Back and with Escape, on hub `a` at 390,
// 834 and 1440: the sheet leaves the page, the screen underneath is given back and nothing is thrown. Its data are
// named `E2E Mod Close …` and `afterAll` deletes exactly them.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { painted, settled } from './still';

const GROUP = `E2E Mod Close ${Date.now().toString(36).toUpperCase()}`;

function cleanUp(): void {
  psql(
    [
      "delete from modifier_modifieroption where group_id in (select id from modifier_modifiergroup where name like 'E2E Mod Close %')",
      "delete from modifier_modifiergroup where name like 'E2E Mod Close %'",
    ].join('; '),
  );
}

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

const sheet = (page: Page) => page.locator('ion-modal[data-testid=modifier-sheet]');

for (const size of THREE_SIZES) {
  test(`MODIFIER-F04 at ${size.label}: closing the sheet of a group throws nothing`, async ({ page, context }) => {
    const thrown: string[] = [];
    page.on('pageerror', (error) => thrown.push(String(error)));
    await page.setViewportSize(size);
    await login(page, A, '/modifier/groups');
    const group = await api<{ id: string }>(context, A, 'POST', '/modifier/groups', { name: `${GROUP} ${size.label}` });
    expect(group.status).toBe(201);
    const { id } = group.data;
    expect((await api(context, A, 'POST', '/modifier/options', { group_id: id, name: 'Mayo', price_delta: 0 })).status).toBe(201);

    const fromRow = async () => {
      await shown(page).locator('[data-testid=modifier-groups-search] input').fill(`${GROUP} ${size.label}`);
      await shown(page).locator(`[data-testid=modifier-groups-row][data-id="${id}"] > th`).click();
    };
    const fromLink = async () => {
      await page.goto(`${A}/modifier/groups?open=${id}&modal=record`);
    };
    const button = () => sheet(page).locator('[data-testid=modifier-sheet-close]').click();
    const ways: [string, () => Promise<unknown>, () => Promise<unknown>][] = [
      ['from its row, with «Close»', fromRow, button],
      ['from its row, with Back', fromRow, () => page.goBack()],
      ['from its row, with Escape', fromRow, () => page.keyboard.press('Escape')],
      ['from its link, with «Close»', fromLink, button],
    ];
    for (const [way, open, close] of ways) {
      await open();
      await expect(sheet(page).locator('[data-testid=modifier-sheet-options-row]'), way).toHaveCount(1);
      // Escape does nothing to a window that is still coming in.
      await settled(page);
      await close();
      await expect(sheet(page), `${way}: the sheet leaves the page`).toHaveCount(0);
      // Ionic finishes closing after the sheet has gone: what it throws comes by the next paint.
      await painted(page);
      expect(thrown, `${way}: nothing is thrown`).toEqual([]);
      await expect(page.locator('ion-app ion-router-outlet').first(), `${way}: the screen is given back`).not.toHaveAttribute('aria-hidden', 'true');
    }
  });
}
