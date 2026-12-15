// flow: e2e-table-columns — the e2e's reading of how a DataTable list shares its width (table-columns.ts). Each case puts
// a small table together, as the DataTable paints it, and expects `steady` to say which cells a person cannot read whole.
import { expect, type Page, test } from '@playwright/test';

import { steady } from './table-columns';

const ELLIPSIS = 'position: relative; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap';
/** How the DataTable keeps a text for screen readers only, as a day does once it gives way to figures. */
const CLIPPED_AWAY = 'position: absolute; inset-inline-start: 0; clip-path: inset(50%)';

/** A list of one row, its second column `width` px wide holding `cell`, in the font of the Hub's pages. */
async function listOf(page: Page, width: number, cell: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(`<!doctype html><html lang="es"><body style="margin: 0; font: 14px/1.25 sans-serif">
    <div class="data-table"><div class="data-table__scroll" style="overflow-x: auto">
      <table class="data-table__table" style="table-layout: fixed; border-collapse: collapse; width: ${120 + width}px">
        <thead><tr>
          <th class="data-table__cell--header" style="width: 120px; padding: 0"><span>Categoría</span></th>
          <th class="data-table__cell--header" style="width: ${width}px; padding: 0"><span>Desde</span></th>
        </tr></thead>
        <tbody><tr class="data-table__row">
          <th class="data-table__cell" style="padding: 0"><div class="data-table__cell-content"><span>Comida</span></div></th>
          <td class="data-table__cell" style="padding: 0"><div class="data-table__cell-content"><span style="${ELLIPSIS}">${cell}</span></div></td>
        </tr></tbody>
      </table>
    </div></div></body></html>`);
  return steady(page.locator('.data-table'));
}

test.describe('steady: what a DataTable list paints, column by column', () => {
  test('e2e-table-columns: a text wider than its cell is cut; with room, whole', async ({ page }) => {
    const cut = await listOf(page, 50, '1 sept 2012');
    expect(cut.columns[1]).toMatchObject({ label: 'Desde', cut: ['1 sept 2012'] });
    expect((await listOf(page, 150, '1 sept 2012')).columns[1].cut).toEqual([]);
  });

  // A tablet held upright painted a rule's day in figures, «1/9/12», and the reading said its long form was cut.
  test('e2e-table-columns: a day in figures reads whole; its long form, kept for screen readers, does not count', async ({ page }) => {
    const gaveWay = (short: string) => `<span style="${CLIPPED_AWAY}">1 sept 2012</span><span>${short}</span>`;
    const figures = await listOf(page, 60, gaveWay('1/9/12'));
    expect(figures.columns[1]).toMatchObject({ cut: [] });
    expect(figures.columns[1].room).toBeGreaterThanOrEqual(0);
    expect((await listOf(page, 30, gaveWay('1/9/12'))).columns[1].cut, 'figures wider than the cell are cut too').toEqual(['1/9/12']);
  });

  // The tablets draw the Hub in Roboto, and Taxes › Rules cut a day only in Roboto: read in the machine's font, it fitted.
  test('e2e-table-columns: the list is read as a tablet paints it, in Roboto from the package, whatever fonts the machine has', async ({ page }) => {
    await listOf(page, 150, '1 sept 2012');
    const font = await page.evaluate(() => ({
      hub: document.documentElement.style.getPropertyValue('--ion-font-family'),
      loaded: [...document.fonts].some((face) => face.family.replace(/"/g, '') === 'Roboto' && face.status === 'loaded'),
    }));
    expect(font).toEqual({ hub: expect.stringMatching(/^Roboto\b/), loaded: true });
  });
});
