// flow: e2e-text-cut — the e2e's measure of a text under something else (text-covered.ts), which `cutTexts` adds to the texts
// a person cannot read whole. Each case lays a small page out and expects the covered text named, and left alone what
// is laid over on purpose: a count on its icon, a label on its own background, a bar the page scrolls under.
import { expect, type Page, test } from '@playwright/test';

import { type CutText, cutTexts } from './text-cut';

// In Chrome, as the walk measures.
test.use({ channel: 'chrome' });

/** A page of `body` at 390 × 844, in a font of known widths. */
async function pageOf(page: Page, body: string): Promise<CutText[]> {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(`<!doctype html><html lang="en"><body style="margin: 0; font: 16px/20px Arial; background: #fff">${body}</body></html>`);
  return cutTexts(page);
}

const LABEL = 'How did you hear about us';
const ARROW = '<svg viewBox="0 0 18 18" width="18" height="18" style="display: block"><path d="M2 6l7 7 7-7z" /></svg>';
/** A field 200 px wide with its arrow at its end and its label over it, `room` px short of the end. */
const field = (room: number, label = '') =>
  `<div class="field" style="position: relative; width: 200px; height: 40px">
    <div style="position: absolute; right: 0; top: 11px">${ARROW}</div>
    <div class="label" style="position: absolute; left: 0; top: 10px; max-width: calc(100% - ${room}px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; ${label}">${LABEL}</div>
  </div>`;

test.describe('cutTexts: the texts under something else', () => {
  test('e2e-text-covered: a label drawn over the arrow of its field is covered, whichever is in front; short of it, it is not', async ({ page }) => {
    const covered = { kind: 'covered', box: 'svg', text: LABEL };
    expect(await pageOf(page, field(0, 'max-width: none'))).toEqual([covered]);
    expect(await pageOf(page, field(0, 'max-width: none; z-index: -1')), 'the arrow in front').toEqual([covered]);
    expect(await pageOf(page, field(0, 'max-width: none; pointer-events: none')), 'a label no press lands on').toEqual([covered]);
    const tall = field(0, 'max-width: none').replace('height="18"', 'height="56"').replace('top: 11px', 'top: -8px');
    expect(await pageOf(page, tall), 'an arrow as tall as its field, as Ionic draws it').toEqual([covered]);
    expect((await pageOf(page, field(24))).filter((cut) => cut.kind === 'covered')).toEqual([]);
  });

  test('e2e-text-covered: a label in the light of a web component under the arrow in its shadow is covered', async ({ page }) => {
    await pageOf(page, '<x-field></x-field>');
    await page.evaluate(
      ([label, arrow]) => {
        const host = document.querySelector('x-field') as HTMLElement;
        host.style.cssText = 'display: block; position: relative; width: 190px; height: 40px';
        host.attachShadow({ mode: 'open' }).innerHTML = `
          <div style="pointer-events: none; white-space: nowrap; position: absolute; top: 10px"><slot></slot></div>
          <x-icon style="position: absolute; right: 0; top: 11px"></x-icon>`;
        host.textContent = label;
        host.shadowRoot!.querySelector('x-icon')!.attachShadow({ mode: 'open' }).innerHTML = arrow;
      },
      [LABEL, ARROW],
    );
    expect(await cutTexts(page)).toEqual([{ kind: 'covered', box: 'x-field >> x-icon >> svg', text: LABEL }]);
  });

  test('e2e-text-covered: a text under an opaque box, a picture or another text is covered; under a see-through one, not', async ({ page }) => {
    const over = (css: string, inside = '') =>
      `<div style="position: relative; height: 40px"><span>${LABEL}</span><div class="over" style="position: absolute; left: 60px; top: 0; width: 40px; height: 20px; ${css}">${inside}</div></div>`;
    expect(await pageOf(page, over('background: #eee'))).toEqual([{ kind: 'covered', box: 'div.over', text: LABEL }]);
    expect(await pageOf(page, over('background: rgba(0, 0, 0, 0.08)')), 'a press painted on it').toEqual([]);
    expect(await pageOf(page, over('background: #eee; opacity: 0')), 'one not painted').toEqual([]);
    expect(await pageOf(page, over('border: 1px solid')), 'the outline of a field').toEqual([]);
    expect(await pageOf(page, over('', '<img alt="" width="40" height="20" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">'))).toEqual([
      { kind: 'covered', box: 'img', text: LABEL },
    ]);
    expect(await pageOf(page, over('', 'Total'))).toEqual([
      { kind: 'covered', box: 'div.over', text: LABEL },
      { kind: 'covered', box: 'span', text: 'Total' },
    ]);
  });

  test('e2e-text-covered: a count on its icon, a label on its own background and the text of a drawing are laid so on purpose', async ({ page }) => {
    const count = `<div style="position: relative; width: 40px; height: 40px">${ARROW.replaceAll('18"', '40"')}<b style="position: absolute; top: 4px; left: 12px; background: #c00">12</b></div>`;
    expect(await pageOf(page, count)).toEqual([]);
    expect(await pageOf(page, `<button style="position: relative"><i style="position: absolute; inset: 0; background: #cfc; z-index: -1"></i>${LABEL}</button>`)).toEqual([]);
    expect(await pageOf(page, '<svg width="40" height="40"><rect width="40" height="40" /><text x="4" y="24">12</text></svg>')).toEqual([]);
  });

  test('e2e-text-covered: what a bar or a floating button covers until the page scrolls is not; with nothing to scroll, it is', async ({ page }) => {
    const list = (height: number) =>
      `<div style="position: relative; height: 60px; width: 200px"><div style="height: 60px; overflow-y: auto"><p style="margin: 0; height: ${height}px; padding-top: 35px">${LABEL}</p></div>
        <button class="fab" style="position: absolute; right: 60px; bottom: 0; height: 30px; background: #06c; border: 0">+</button></div>`;
    expect(await pageOf(page, list(300))).toEqual([]);
    expect(await pageOf(page, list(20))).toEqual([{ kind: 'covered', box: 'button.fab', text: LABEL }]);
    const sticky = `<div style="height: 60px; overflow-y: auto"><div style="position: sticky; top: 0; background: #fff">Bar</div><p style="margin: -10px 0 300px">${LABEL}</p></div>`;
    expect(await pageOf(page, sticky)).toEqual([]);
  });

  test('e2e-text-covered: the screen under an open window of Ionic, laid over it with no fixed position, is not covered', async ({ page }) => {
    const window = '<ion-modal style="position: absolute; inset: 0; display: block; background: #fff">Total</ion-modal>';
    expect(await pageOf(page, `<main>${LABEL}</main>${window}`)).toEqual([]);
  });

  test('e2e-text-covered: a panel opened over the screen hides what is under it on purpose, also what lies under its edge', async ({ page }) => {
    const under = `<p style="margin: 0">${LABEL}</p><p style="margin: 0 0 0 100px">Total</p>`;
    const drawer = '<aside style="position: absolute; inset: 0 0 0 80px; background: #fff">One line<b style="position: absolute; left: 20px; top: 0; width: 30px; height: 20px; background: #eee"></b></aside>';
    expect(await pageOf(page, `<div style="position: relative">${under}${drawer}</div>`)).toEqual([]);
  });

  test('e2e-text-covered: a text further down, reached by scrolling, is measured too, and the page is left where it was', async ({ page }) => {
    const found = await pageOf(page, `<div style="height: 1500px"></div>${field(0, 'max-width: none')}`);
    expect(found).toEqual([{ kind: 'covered', box: 'svg', text: LABEL }]);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('e2e-text-covered: a text folded away in a closed panel under others is hidden, not covered', async ({ page }) => {
    const folded = `<div style="position: relative"><div style="height: 0; overflow: hidden"><p style="margin: 0">${LABEL}</p></div><p style="margin: 0; background: #fff">Total</p></div>`;
    expect(await pageOf(page, folded)).toEqual([]);
  });
});
