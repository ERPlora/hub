// A screen beside the docked assistant, in Chrome: on a tablet (820 × 1180) the panel leaves the screen about 460 px, as
// narrow as a phone's, and the screen lays itself out as on a phone by its own width, not the window's. In Spanish, the
// sheet of a new quote or invoice reads its title («Nuevo presupuesto») whole on its bar, whose end folds into «⋮» with a
// name on every row, and its total and main button («Guardar», «Emitir factura») go to its foot; the Home folds «Mis apps» to its first four and puts the pill and
// «Configurar» of each step to set up under its text. Closed, the panel gives the width back and both screens are a
// tablet's again.
// flow: INVOICE-F36, INVOICE-F38, BASE-F92, BASE-F05, BASE-F01
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { untilStill } from './still';
import { compactBar, expectTitleWhole, openAssistant, topbarMore, topbarMoreMenu } from './topbar';

const TABLET = { width: 820, height: 1180 };

const panel = (page: Page) => page.locator('[data-testid=assistant-panel]');

async function closePanel(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
  await untilStill(page, 'the screen, the panel closed');
}

/** The words of each row of the bar's «⋮», open, captured as `shot`; closed after by a tap outside it. */
async function rowsOfMore(page: Page, shot: string): Promise<string[]> {
  await topbarMore(page).click();
  const rows = topbarMoreMenu(page).locator(':scope > *');
  await expect(rows.first()).toBeVisible();
  const words = (await rows.allInnerTexts()).map((text) => text.trim());
  await capture(page, shot);
  await page.mouse.click(40, 600);
  await expect(topbarMoreMenu(page)).toHaveCount(0);
  return words;
}

/** How many columns each of `rows` lays its pieces in. */
const tracksOf = (rows: Locator): Promise<number[]> =>
  rows.evaluateAll((all) => all.map((row) => getComputedStyle(row).gridTemplateColumns.split(' ').length));

let context: BrowserContext;

test.afterEach(async () => {
  await context?.close();
});

/** The two sheets of Invoicing: their paper, their total at the foot and their main button. */
const SHEETS = [
  { name: 'quote', address: '/invoice/quotes/new', main: 'quote-sheet-save' },
  { name: 'invoice', address: '/invoice/invoices/new', main: 'invoice-sheet-issue' },
] as const;

for (const sheet of SHEETS) {
  test(`beside the panel, the sheet of a new ${sheet.name} reads its title whole and keeps its total and main button at its foot`, async ({ browser }) => {
    let page: Page;
    ({ context, page } = await signedInSpanish(browser, TABLET, sheet.address));
    const foot = shown(page).locator(`[data-testid=${sheet.name}-sheet-foot-total]`);
    await expect(shown(page).locator(`[data-testid=${sheet.name}-sheet-paper]`)).toBeVisible();
    await expect(shown(page).locator(`[data-testid=${sheet.main}]`)).toBeVisible();
    await expect(foot).toHaveCount(0);
    expect(await compactBar(page), 'the bar of a tablet, compact').toBe(false);

    await openAssistant(page);
    await untilStill(page, 'the sheet beside the panel');
    await expect(topbarMore(page)).toBeVisible();
    expect(await compactBar(page), 'the bar beside the panel, compact').toBe(true);
    await expectTitleWhole(page, `the new ${sheet.name} beside the panel`);
    await expect(foot).toBeVisible();
    await expect(shown(page).locator(`[data-testid=${sheet.main}]`)).toBeVisible();
    await capture(page, `base-narrow-page-${sheet.name}-820-panel-es`);
    const rows = await rowsOfMore(page, `base-narrow-page-${sheet.name}-820-panel-more-es`);
    expect(rows.length, 'rows of «⋮»').toBeGreaterThan(0);
    expect(rows.filter((words) => words === ''), 'rows of «⋮» with no name').toEqual([]);
    await expect(panel(page)).toHaveAttribute('data-open', 'true');

    await closePanel(page);
    await expect(topbarMore(page)).toBeHidden();
    await expect(foot).toHaveCount(0);
    await expect(shown(page).locator(`[data-testid=${sheet.main}]`)).toBeVisible();
  });
}

test('beside the panel, the Home folds «Mis apps» to its first four, as on a phone', async ({ browser }) => {
  let page: Page;
  ({ context, page } = await signedInSpanish(browser, TABLET, '/'));
  await saveSessionForTheSweep(context);
  const tiles = shown(page).locator('[data-testid=home-my-app]');
  await expect(tiles.first()).toBeVisible();
  expect(await tiles.count(), 'apps of the business, enough to fold').toBeGreaterThanOrEqual(6);
  await expect(shown(page).locator('[data-testid=home-my-apps-all]')).toHaveCount(0);

  const steps = shown(page).locator('[data-testid=setup-row]');
  await expect(steps.first()).toBeAttached();
  expect(await tracksOf(steps), 'columns of each step to set up, beside its pill and «Configurar»').not.toContain(2);

  await openAssistant(page);
  await untilStill(page, 'the Home beside the panel');
  await expect(tiles).toHaveCount(4);
  await expect(shown(page).locator('[data-testid=home-my-apps-all]')).toBeVisible();
  expect(new Set(await tracksOf(steps)), 'columns of each step to set up, its pill and «Configurar» under it').toEqual(new Set([2]));
  await capture(page, 'base-narrow-page-home-820-panel-es');

  await closePanel(page);
  await expect(shown(page).locator('[data-testid=home-my-apps-all]')).toHaveCount(0);
  expect(await tracksOf(steps), 'columns of each step to set up, the panel closed').not.toContain(2);
});
