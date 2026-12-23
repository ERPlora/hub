// flow: e2e-text-cut — the measure of a button that leaves the row it is laid in (button-out.ts), which `cutTexts` adds to
// the texts it finds: each case puts a small page together.
import { expect, type Page, test } from '@playwright/test';

import { type CutText, cutTexts } from './text-cut';

/** What `cutTexts` finds in a row 200px wide, with `style`, that holds `buttons`. */
async function rowOf(page: Page, buttons: string, style = 'display: flex'): Promise<CutText[]> {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.setContent(`<!doctype html><html lang="es"><body style="margin: 0"><div style="width: 200px; ${style}">${buttons}</div></body></html>`);
  return cutTexts(page);
}

const button = (name: string, style = '') => `<button aria-label="${name}" style="flex: none; width: 90px; height: 44px; ${style}"></button>`;
const THREE = button('Copy') + button('PNG') + button('SVG');
const OUT: CutText[] = [{ kind: 'out', box: 'button', text: 'SVG' }];

test('e2e-text-cut: a button past the edge of its row is out of it; in another line of the row, it is not', async ({ page }) => {
  expect(await rowOf(page, THREE)).toEqual(OUT);
  expect(await rowOf(page, THREE, 'display: flex; flex-wrap: wrap')).toEqual([]);
});

test('e2e-text-cut: a button wrapped in a box with no size of its own is measured against the row', async ({ page }) => {
  expect(await rowOf(page, `<div style="display: contents">${THREE}</div>`)).toEqual(OUT);
});

test('e2e-text-cut: a button of a row that scrolls, one placed over a corner on purpose and a hidden one are left alone', async ({ page }) => {
  expect(await rowOf(page, THREE, 'display: flex; overflow-x: auto')).toEqual([]);
  expect(await rowOf(page, `<div style="display: flex">${THREE}</div>`, 'overflow-x: auto')).toEqual([]);
  expect(await rowOf(page, button('Close', 'position: absolute; left: 180px'))).toEqual([]);
  expect(await rowOf(page, button('Copy') + button('PNG') + button('SVG', 'visibility: hidden'))).toEqual([]);
});
