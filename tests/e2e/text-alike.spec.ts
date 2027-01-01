// flow: e2e-text-cut — the e2e's measure of the rows of a list that their «…» leaves alike (text-alike.ts), which `cutTexts`
// adds to the texts a person cannot read whole.
import { expect, type Page, test } from '@playwright/test';

import { type CutText, cutTexts } from './text-cut';

// In Chrome, as the walk measures.
test.use({ channel: 'chrome' });

async function pageOf(page: Page, body: string): Promise<CutText[]> {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(`<!doctype html><html lang="en"><body style="margin: 0; font: 16px/20px Arial">${body}</body></html>`);
  return (await cutTexts(page)).filter((cut) => cut.kind === 'alike');
}

const DOTS = 'white-space: nowrap; overflow: hidden; text-overflow: ellipsis';
/** A row of a list of files: the name as wide as `width`, its extension after it, then `rest`. */
const file = (stem: string, width: number, { before = '', extension = '.pdf', rest = '' } = {}) =>
  `<li style="display: flex">${before}<span class="name" title="${stem}${extension}" style="display: flex; width: ${width}px"><span class="stem" style="${DOTS}">${stem}</span><span>${extension}</span></span>${rest}</li>`;
const list = (...rows: string[]) => `<ul style="list-style: none; margin: 0; padding: 0">${rows.join('')}</ul>`;
const [FIRST, SECOND] = ['supplier-invoice-0412 (1)', 'supplier-invoice-0413 (1)'];
const ALIKE = { kind: 'alike', box: 'span.stem', text: `${FIRST} = ${SECOND}` };

test.describe('cutTexts: the rows a list’s «…» leaves alike', () => {
  test('e2e-text-alike: two names that differ only past their «…» are alike, a title or not; with room for them, not', async ({ page }) => {
    expect(await pageOf(page, list(file(FIRST, 180), file(SECOND, 180)))).toEqual([ALIKE]);
    expect(await pageOf(page, list(file(FIRST, 300), file(SECOND, 300)))).toEqual([]);
  });

  test('e2e-text-alike: names that differ before their «…», or that are the same, are told apart or have nothing to tell', async ({ page }) => {
    expect(await pageOf(page, list(file('north-supplier-invoice-0412', 180), file('south-supplier-invoice-0412', 180)))).toEqual([]);
    expect(await pageOf(page, list(file(FIRST, 180), file(FIRST, 180)))).toEqual([]);
    expect(await pageOf(page, list(file(FIRST, 180), file(SECOND, 180, { extension: '.jpg' }))), 'the extension tells them apart').toEqual([]);
  });

  test('e2e-text-alike: a row already told apart by what it says before is not alike; what it says after does not name it', async ({ page }) => {
    const [one, two] = ['<b>F-0412&nbsp;</b>', '<b>F-0413&nbsp;</b>'];
    expect(await pageOf(page, list(file(FIRST, 180, { before: one }), file(SECOND, 180, { before: two })))).toEqual([]);
    expect(await pageOf(page, list(file(FIRST, 180, { rest: '<i>12 KB</i>' }), file(SECOND, 180, { rest: '<i>14 KB</i>' })))).toEqual([ALIKE]);
  });

  test('e2e-text-alike: the rows of a table and the lines of a clamp are measured too', async ({ page }) => {
    const row = (name: string) => `<tr><td><div class="cell" style="width: 120px; ${DOTS}">${name}</div></td></tr>`;
    expect(await pageOf(page, `<table><tbody>${row(FIRST)}${row('Other')}${row(SECOND)}</tbody></table>`)).toEqual([{ ...ALIKE, box: 'div.cell' }]);
    const clamp = 'display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; width: 120px';
    const long = (last: string) => `<li><p class="clamp" style="margin: 0; ${clamp}">Order of the covered terrace for the group of ${last}</p></li>`;
    expect((await pageOf(page, list(long('Monday'), long('Tuesday')))).map((cut) => cut.box)).toEqual(['p.clamp']);
  });

  test('e2e-text-alike: two texts of one row, or of two lists, are not rows of the same list', async ({ page }) => {
    const one = `<span style="display: inline-block; width: 100px; ${DOTS}">${FIRST}</span>`;
    const two = one.replace(FIRST, SECOND);
    expect(await pageOf(page, `<li>${one}${two}</li>`)).toEqual([]);
    expect(await pageOf(page, `<section><h2>Sent</h2>${list(file(FIRST, 180))}</section><section><h2>Received</h2>${list(file(SECOND, 180))}</section>`)).toEqual([]);
  });
});
