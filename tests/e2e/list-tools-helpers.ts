// The tools of a list's toolbar as a person uses them: the funnel that opens the filters panel, «Download» in a format
// and «Import» of a file. On a phone (or a toolbar with no room) «Download» and «Import» fold into «List actions», whose
// menu lists them.
import { type Download, expect, type Page } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { shown } from './page-on-view';
import { untilStill } from './still';

export type ListFormat = 'xlsx' | 'pdf' | 'csv';

/** Where a spec keeps the files it downloads and its captures, to be looked at. */
export const LIST_FILES = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
export const DESK = { width: 1280, height: 900 };
export const LIST_SIZES = [{ width: 390, height: 844 }, { width: 820, height: 1180 }, DESK] as const;

/** The filters panel of the list whose table is `table`, open from its funnel (if it was not) and still. Opened from the
 *  funnel, it waits as long as a double tap lasts: on a phone a field of the panel can lie where the funnel was, and the
 *  table swallows a tap there that comes sooner, taking it for the second tap of a double tap on the funnel. */
export async function openFilters(page: Page, table: string): Promise<void> {
  const panel = shown(page).locator(`[data-testid=${table}-filters-panel]`);
  if (!(await panel.isVisible())) {
    await shown(page).locator(`[data-testid=${table}-filters-toggle]`).click();
    await afterADoubleTap(page);
  }
  await expect(panel).toBeVisible();
  await untilStill(page);
}

/** «Download» of the list whose table is `table` in `format`, and the file the browser receives. */
export async function downloadFrom(page: Page, table: string, format: ListFormat): Promise<Download> {
  const own = page.locator(`[data-testid="${table}-download"]:visible`);
  const folded = page.locator(`[data-testid="${table}-list-actions"]:visible`);
  await expect(own.or(folded).first()).toBeVisible();
  const opener = (await own.count()) ? own : folded;
  await expect(opener).toBeEnabled();
  const downloaded = page.waitForEvent('download');
  await opener.click();
  await page.locator(`[data-testid="${table}-download-${format}"]:visible`).click();
  return downloaded;
}

/** «Import» of `path` into the list whose table is `table`: the file its picker hands over. */
export async function importInto(page: Page, table: string, path: string): Promise<void> {
  await page.locator(`[data-testid="${table}-import-file"]`).setInputFiles(path);
}

/** The piece of the project named `name` on the toolbar of the table `table` («Analizar»), pressed: its own button, or
 *  its row in «List actions» where the tools fold. */
export async function pressPiece(page: Page, table: string, name: string): Promise<void> {
  const own = page.getByRole('button', { name, exact: true });
  const folded = page.locator(`[data-testid="${table}-list-actions"]:visible`);
  await expect(own.or(folded).first()).toBeVisible();
  if (await own.isVisible()) {
    await own.click();
    return;
  }
  await folded.click();
  await page.locator('ion-popover ion-item', { hasText: name }).click();
}
