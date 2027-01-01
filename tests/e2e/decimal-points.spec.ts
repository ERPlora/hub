// flow: e2e-decimal-points — the e2e's measure of a number written with a decimal point in Spanish (numbers-in-language.spec.ts
// walks the screens with it). Each case puts a small page together and expects `pointedDecimals` to name the text a
// person reads with a point, wherever it sits, and to leave alone what is written right or is no decimal number.
import { expect, type Page, test } from '@playwright/test';

import { pointedDecimals } from './decimal-points';

async function pageOf(page: Page, body: string): Promise<string[]> {
  await page.setContent(`<!doctype html><html lang="es"><body>${body}</body></html>`);
  return pointedDecimals(page);
}

test('e2e-decimal-points: a figure with a decimal point is named, in a text, a field, a hint, a title or a label', async ({ page }) => {
  expect(await pageOf(page, '<table><tr><td>Queso</td><td>6.5</td></tr></table>')).toEqual(['6.5']);
  expect(await pageOf(page, '<p>Quedan 0.750 kg de gambas.</p>')).toEqual(['Quedan 0.750 kg de gambas.']);
  expect(await pageOf(page, '<span>×2.25</span><span>12.50 €</span><span>-0.5%</span>')).toEqual(['×2.25', '12.50 €', '-0.5%']);
  expect(await pageOf(page, '<input value="3.2"><textarea>1.5 kg</textarea>')).toEqual(['3.2', '1.5 kg']);
  expect(await pageOf(page, '<input placeholder="0.00"><button title="Suma 4.5" aria-label="Suma 4,5">+</button>')).toEqual(['0.00', 'Suma 4.5']);
  expect(await pageOf(page, '<div style="display: contents"><b>7.25</b></div>')).toEqual(['7.25']);
});

test('e2e-decimal-points: a figure inside the shadow of a component is named', async ({ page }) => {
  await page.setContent('<div id="host"></div>');
  await page.locator('#host').evaluate((host) => {
    host.attachShadow({ mode: 'open' }).innerHTML = '<span>8.75</span>';
  });
  expect(await pointedDecimals(page)).toEqual(['8.75']);
});

test('e2e-decimal-points: a figure in a frame of the page is named', async ({ page }) => {
  expect(await pageOf(page, '<iframe srcdoc="<p>0.75 kg</p>"></iframe>')).toEqual(['0.75 kg']);
});

test('e2e-decimal-points: a comma, thousands, a version, a date, an address, a document sent and what is hidden are left alone', async ({ page }) => {
  const right = ['6,5', '0,750 kg', '1.234', '12.345.678,90 €', '1.234,50 €', 'v1.2', '1.2.3', '23.12.2026', '192.168.1.40', 'Son 5. Y 6.', '3.º izquierda', 'https://example.com/qr?importe=24.34'];
  expect(await pageOf(page, right.map((text) => `<p>${text}</p>`).join(''))).toEqual([]);
  expect(await pageOf(page, '<p hidden>6.5</p><p style="visibility: hidden">6.5</p><script>const rate = 6.5;</script><pre>&lt;Tipo&gt;5.2&lt;/Tipo&gt;</pre>')).toEqual([]);
  expect(await pageOf(page, '<input type="number" step="0.1" value="6.5"><input type="hidden" value="6.5">')).toEqual([]);
});

test('e2e-decimal-points: a version its term names keeps its point; an amount beside it, or under another term, is named', async ({ page }) => {
  const declared = '<dl><dt>Versión del sistema de facturación <code>Version</code></dt><dd>2.0</dd><dt>Importe <code>ImporteTotal</code></dt><dd>5.90 €</dd></dl>';
  expect(await pageOf(page, declared)).toEqual(['5.90 €']);
  expect(await pageOf(page, '<dl><dt>Versión del sistema</dt><dd>5.90 €</dd><dt>Descuento</dt><dd>2.0</dd></dl>')).toEqual(['5.90 €', '2.0']);
  expect(await pageOf(page, '<dl><dt>Precio versión grande</dt><dd>6.5</dd><dt>Descuento <code>Version</code></dt><dd>2.5</dd></dl>')).toEqual(['6.5', '2.5']);
  expect(await pageOf(page, '<div>Versión 3 de la carta</div><p>7.5</p>')).toEqual(['7.5']);
  expect(await pageOf(page, '<table><tr><td>Versión</td><td>4.5</td></tr></table>')).toEqual(['4.5']);
});

test('e2e-decimal-points: only what `within` matches is read', async ({ page }) => {
  await page.setContent('<p>6.5</p><div class="window">3.2</div>');
  expect(await pointedDecimals(page, '.window')).toEqual(['3.2']);
});
