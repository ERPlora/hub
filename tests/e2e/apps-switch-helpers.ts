// The switch that turns an app on or off in Apps, its row's note (why it cannot move, or what went wrong) and how a
// person flips it. On a phone the «Status» column, with the switch, may wait under the row: there it is read and
// flipped in the opened row.
import { expect, type Locator, type Page } from '@playwright/test';

import { openedRow } from './opened-row';
import { shown } from './page-on-view';

/** `id`'s row in the Apps screen. */
export const appRow = (page: Page, id: string): Locator => shown(page).locator(`[data-testid="apps-row"][data-id="${id}"]`);

/** What of `id`'s row holds `selector`: the row, or the opened row under it. */
const inRowOrUnder = (page: Page, id: string, selector: string): Locator =>
  shown(page).locator(`[data-testid="apps-row"][data-id="${id}"] ${selector}, [id$="-${id}-detail"] ${selector}`).first();

/** The `ion-toggle` of `id`'s row. */
export const appSwitch = (page: Page, id: string): Locator => inRowOrUnder(page, id, 'ion-toggle');

/** Why `id`'s switch cannot move, or what went wrong: under the switch. */
export const appNote = (page: Page, id: string): Locator => inRowOrUnder(page, id, '.data-table__cell-note');

/** Opens `id`'s row when its switch waits under it. */
async function reachSwitch(page: Page, id: string): Promise<void> {
  await openedRow(page, appRow(page, id));
}

/** Flips `id`'s switch as a person does: a tap on it. */
export async function flipApp(page: Page, id: string): Promise<void> {
  await reachSwitch(page, id);
  await appSwitch(page, id).click();
}

/** `id`'s switch shows `checked` and can (or cannot) move, and its row says `note` when one is given. */
export async function expectSwitch(page: Page, id: string, state: { checked: boolean; disabled: boolean; note?: string }): Promise<void> {
  await reachSwitch(page, id);
  await expect(appSwitch(page, id)).toHaveJSProperty('checked', state.checked);
  await expect(appSwitch(page, id)).toHaveJSProperty('disabled', state.disabled);
  if (state.note !== undefined) await expect(appNote(page, id)).toHaveText(state.note);
}

/** `id`'s row reads `text` as its state, in the row or, where its column does not fit, under it. */
export async function expectAppState(page: Page, id: string, text: string): Promise<void> {
  await reachSwitch(page, id);
  await expect(inRowOrUnder(page, id, '[data-testid="apps-state"]')).toHaveText(text);
}
