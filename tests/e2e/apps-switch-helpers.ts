// The switch that turns an app on or off in Apps, in a column of its own that stays in the row at every width, how a
// person flips it, and the app's state with the reason its switch cannot move (or what went wrong). On a phone the
// «Status» column may wait under the row: there the state and the reason are read in the opened row.
import { expect, type Locator, type Page } from '@playwright/test';

import { openedRow } from './opened-row';
import { shown } from './page-on-view';

/** `id`'s row in the Apps screen. */
export const appRow = (page: Page, id: string): Locator => shown(page).locator(`[data-testid="apps-row"][data-id="${id}"]`);

/** What of `id`'s row holds `selector`: the row, or the opened row under it. */
const inRowOrUnder = (page: Page, id: string, selector: string): Locator =>
  shown(page).locator(`[data-testid="apps-row"][data-id="${id}"] ${selector}, [id$="-${id}-detail"] ${selector}`).first();

/** The `ion-toggle` of `id`'s row: in the row itself, never under it. */
export const appSwitch = (page: Page, id: string): Locator => appRow(page, id).locator('ion-toggle');

/** Why `id`'s switch cannot move, or what went wrong: with its state. */
export const appNote = (page: Page, id: string): Locator => inRowOrUnder(page, id, '[data-testid="apps-why"]');

/** Opens `id`'s row when its state waits under it. */
async function reachState(page: Page, id: string): Promise<void> {
  await openedRow(page, appRow(page, id));
}

/** Flips `id`'s switch as a person does: a tap on it, in the row. */
export async function flipApp(page: Page, id: string): Promise<void> {
  await appSwitch(page, id).click();
}

/** `id`'s switch shows `checked` and can (or cannot) move, and its state says `note` when one is given. */
export async function expectSwitch(page: Page, id: string, state: { checked: boolean; disabled: boolean; note?: string }): Promise<void> {
  await expect(appSwitch(page, id)).toHaveJSProperty('checked', state.checked);
  await expect(appSwitch(page, id)).toHaveJSProperty('disabled', state.disabled);
  if (state.note === undefined) return;
  await reachState(page, id);
  await expect(appNote(page, id)).toHaveText(state.note);
}

/** `id`'s row reads `text` as its state, in the row or, where its column does not fit, under it. */
export async function expectAppState(page: Page, id: string, text: string): Promise<void> {
  await reachState(page, id);
  await expect(inRowOrUnder(page, id, '[data-testid="apps-state"]')).toHaveText(text);
}
