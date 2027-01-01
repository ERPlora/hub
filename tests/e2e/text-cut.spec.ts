// flow: e2e-text-cut — the e2e's measure of a text cut by its box (screens-text-fits.spec.ts walks the screens with it).
// Each case puts a small page together and expects `cutTexts` to name what a person cannot read whole: a text cut
// with no «…», one that ends in «…» with no title to read it, and a short word split over two lines; and to leave
// alone what is whole, what one press opens whole, what scrolls, what is hidden on purpose and a form field's value.
import { expect, type Page, test } from '@playwright/test';

import { inRoboto, measureInOneFont } from './one-font';
import { type CutText, cutTexts } from './text-cut';

// In Chrome, as the walk measures: it lays out a field otherwise than Playwright's own Chromium.
test.use({ channel: 'chrome' });

/** A page of `body` at 390 × 844, in the font of the Hub's pages; inside `whole`, every text must read whole. */
async function pageOf(page: Page, body: string, whole?: string): Promise<CutText[]> {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(`<!doctype html><html lang="es"><body style="margin: 0; font: 16px/1.25 sans-serif">${body}</body></html>`);
  return cutTexts(page, whole);
}

const LONG = 'María del Carmen Fernández-Villaverde';
const NOWRAP = 'white-space: nowrap; overflow: hidden';
/** Longer than a table's column grows, 20 rem: a description, which the table shortens. */
const DESCRIPTION = 'Reservas de la terraza cubierta para grupos y celebraciones de empresa';

test.describe('cutTexts: the texts a person cannot read whole', () => {
  test('e2e-text-cut: a text cut by its box with no «…» is cut; the same box with room is not', async ({ page }) => {
    expect(await pageOf(page, `<div data-testid="who" style="width: 60px; ${NOWRAP}">${LONG}</div>`)).toEqual([
      { kind: 'cut', box: 'div[data-testid=who]', text: LONG },
    ]);
    expect(await pageOf(page, `<div style="width: 360px; ${NOWRAP}">${LONG}</div>`)).toEqual([]);
    const titled = await pageOf(page, `<div data-testid="who" title="${LONG}" style="width: 60px; ${NOWRAP}">${LONG}</div>`);
    expect(titled, 'with no «…» nothing says there is more: a title does not make it whole').toEqual([
      { kind: 'cut', box: 'div[data-testid=who]', text: LONG },
    ]);
  });

  test('e2e-text-cut: a text in a box two levels up, and a flex box that cannot draw «…», are cut', async ({ page }) => {
    const nested = await pageOf(page, `<button class="slot" style="width: 50px; ${NOWRAP}"><strong>Lucía Gómez</strong></button>`);
    expect(nested).toEqual([{ kind: 'cut', box: 'button.slot', text: 'Lucía Gómez' }]);
    const flex = await pageOf(page, `<div class="chip" style="display: flex; width: 70px; ${NOWRAP}; text-overflow: ellipsis">Productos de venta</div>`);
    expect(flex).toEqual([{ kind: 'cut', box: 'div.chip', text: 'Productos de venta' }]);
  });

  test('e2e-text-cut: «…» is cut short, a title that gives the text whole or not: a tablet and a phone show none', async ({ page }) => {
    const ellipsis = `${NOWRAP}; text-overflow: ellipsis; width: 80px`;
    expect(await pageOf(page, `<h1 class="title" style="${ellipsis}">Automatizaciones</h1>`)).toEqual([
      { kind: 'ellipsis', box: 'h1.title', text: 'Automatizaciones' },
    ]);
    expect(await pageOf(page, `<h1 title="Automatizaciones" style="${ellipsis}">Automatizaciones</h1>`)).toEqual([
      { kind: 'ellipsis', box: 'h1', text: 'Automatizaciones' },
    ]);
    // «Mejores clientes» of the income report and the faces of «¿Quién se pone?» passed the walk by their title.
    expect(await pageOf(page, `<button title="10:00 ${LONG} — Corte"><span style="display: block; ${ellipsis}">${LONG}</span></button>`)).toEqual([
      { kind: 'ellipsis', box: 'span', text: LONG },
    ]);
  });

  test('e2e-text-cut: what one press opens whole, a tile of the till or a step of an automation, may end in «…» with its title', async ({ page }) => {
    const short = (box: string, title: string) =>
      `<button title="${title}"><span class="${box}" style="display: block; ${NOWRAP}; text-overflow: ellipsis; width: 80px">${LONG}</span></button>`;
    for (const box of ['pos-tile__name', 'flow-card__excerpt']) {
      expect(await pageOf(page, short(box, LONG))).toEqual([]);
      expect(await pageOf(page, short(box, 'Otra cosa')), 'with a title that says something else').toEqual([{ kind: 'ellipsis', box: `span.${box}`, text: LONG }]);
    }
  });

  // A table's day «1 sept 2012» a pixel wider than its cell read «1 sept 20…» on a tablet, and the measure said whole.
  test('e2e-text-cut: «…» the box draws for a text one or two pixels too wide is cut short; with room for it, whole', async ({ page }) => {
    const day = '1 sept 2012';
    await pageOf(page, `<span id="need" style="white-space: nowrap">${day}</span>`);
    const need = await page.locator('#need').evaluate((el) => el.getBoundingClientRect().width);
    const cell = (width: number) => `<div class="day" style="${NOWRAP}; text-overflow: ellipsis; width: ${width}px">${day}</div>`;
    expect(await pageOf(page, cell(Math.floor(need) - 1))).toEqual([{ kind: 'ellipsis', box: 'div.day', text: day }]);
    expect(await pageOf(page, cell(Math.ceil(need)))).toEqual([]);
    const twoTexts = `<div class="day" style="${NOWRAP}; text-overflow: ellipsis; width: ${Math.floor(need) - 1}px"><b>1 sept</b> 2012</div>`;
    expect(await pageOf(page, twoTexts), 'only the text that runs into the «…» is cut short').toEqual([
      { kind: 'ellipsis', box: 'div.day', text: '2012' },
    ]);
  });

  test('e2e-text-cut: a text clipped a few pixels past its box with no «…» is cut; one a pixel past is whole', async ({ page }) => {
    const name = 'Lucía Gómez';
    await pageOf(page, `<span id="need" style="white-space: nowrap">${name}</span>`);
    const need = await page.locator('#need').evaluate((el) => el.getBoundingClientRect().width);
    const box = (width: number) => `<div class="name" style="${NOWRAP}; width: ${width}px">${name}</div>`;
    expect(await pageOf(page, box(Math.floor(need) - 6))).toEqual([{ kind: 'cut', box: 'div.name', text: name }]);
    expect(await pageOf(page, box(Math.ceil(need) - 1))).toEqual([]);
  });

  test('e2e-text-cut: a line that pokes a pixel past its box is whole; one half hidden is cut', async ({ page }) => {
    const twoLines = (height: number) =>
      `<button class="tab" style="display: block; width: 70px; height: ${height}px; padding: 0; overflow: hidden; font: 13px/15px sans-serif">Lista de espera</button>`;
    expect(await pageOf(page, twoLines(29))).toEqual([]);
    expect(await pageOf(page, twoLines(22))).toEqual([{ kind: 'cut', box: 'button.tab', text: 'Lista de espera' }]);
  });

  test('e2e-text-cut: a field’s label drawn smaller, as a field with a value floats it, is cut short at the edge it is painted to', async ({ page }) => {
    const text = 'Cuánto esperar la respuesta (horas, hasta 720)';
    const floated = 'transform: translateY(-32%) scale(0.75); transform-origin: left top; max-width: calc(100% / 0.75)';
    // 336 px wide in Arial, 252 px once drawn smaller: past the 225 px a box of 300 is painted to, short of its 300 px.
    const field = (width: number) =>
      `<label class="field" style="display: block; width: ${width}px; font: 16px Arial"><div style="${floated}"><div class="label-text" style="${NOWRAP}; text-overflow: ellipsis">${text}</div></div></label>`;
    expect(await pageOf(page, field(300))).toEqual([{ kind: 'ellipsis', box: 'div.label-text', text }]);
    expect(await pageOf(page, field(460))).toEqual([]);
    // Downwards too: a line of 20 px is painted 15 px tall, 6 px past a box of 12 px painted 9 px tall, and whole in one of 20.
    const low = (height: number) =>
      `<div class="small" style="transform: scale(0.75); transform-origin: left top; width: 300px; height: ${height}px; overflow: hidden; font: 16px/20px Arial">Horas</div>`;
    expect(await pageOf(page, low(12))).toEqual([{ kind: 'cut', box: 'div.small', text: 'Horas' }]);
    expect(await pageOf(page, low(20))).toEqual([]);
  });

  test('e2e-text-cut: lines past a line clamp are cut short, with a title that gives them too', async ({ page }) => {
    const clamp = 'display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; width: 140px';
    const text = 'Corte de mujer con lavado, peinado y tratamiento de brillo';
    expect(await pageOf(page, `<p class="name" style="${clamp}">${text}</p>`)).toEqual([{ kind: 'ellipsis', box: 'p.name', text }]);
    expect(await pageOf(page, `<p title="${text}" style="${clamp}">${text}</p>`)).toEqual([{ kind: 'ellipsis', box: 'p', text }]);
  });

  // A tablet shows no title: «1 sept 20…» in a column of Taxes › Rules passed the walk because its cell held the day in one,
  // and so did «T3 (ZZA4-Te…» in the column Table of Reservations.
  test('e2e-text-cut: a text of a table cut short is cut even with a title; only one longer than a column grows reads by it', async ({ page }) => {
    const cell = (text: string) =>
      `<table style="width: 60px; table-layout: fixed"><tr><td class="data-table__cell" data-column="c"><div class="data-table__cell-content"><span class="data-table__text" title="${text}" style="display: block; ${NOWRAP}; text-overflow: ellipsis">${text}</span></div></td></tr></table>`;
    for (const text of ['12.345,99 €', '1 sept 2012', 'T3 (ZZA4-Terraza cubierta)', LONG]) {
      expect(await pageOf(page, cell(text))).toEqual([{ kind: 'ellipsis', box: 'span.data-table__text', text }]);
    }
    expect(await pageOf(page, cell(DESCRIPTION)), 'past 20 rem, a description: its title reads it').toEqual([]);
    const header = `<table style="width: 60px; table-layout: fixed"><thead><tr><th data-column="c"><span title="${LONG}" style="display: block; ${NOWRAP}; text-overflow: ellipsis">${LONG}</span></th></tr></thead></table>`;
    expect(await pageOf(page, header), 'a header too').toEqual([{ kind: 'ellipsis', box: 'span', text: LONG }]);
  });

  // Tariffs on a tablet held sideways: «Según el ne…» while the column Name was 57 px wider than its names.
  test('e2e-text-cut: a description of a table cut short is cut while the other columns are wider than their content by what it misses', async ({ page }) => {
    await pageOf(page, `<span id="probe" style="${NOWRAP}">${DESCRIPTION}</span>`);
    const textPx = Math.ceil(await page.locator('#probe').evaluate((el) => el.getBoundingClientRect().width));
    const table = (partyPx: number) =>
      `<style>[data-measuring] .data-table__cell-content { width: max-content }</style>` +
      `<table style="table-layout: fixed; border-collapse: collapse; width: ${textPx - 10 + partyPx}px"><colgroup><col style="width: ${textPx - 10}px"><col style="width: ${partyPx}px"></colgroup><tbody><tr>` +
      `<td class="data-table__cell" data-column="note" style="padding: 0"><div class="data-table__cell-content"><span class="data-table__text" title="${DESCRIPTION}" style="display: block; ${NOWRAP}; text-overflow: ellipsis">${DESCRIPTION}</span></div></td>` +
      `<td class="data-table__cell" data-column="party" style="padding: 0; text-align: right"><div class="data-table__cell-content"><span class="data-table__text">4</span></div></td>` +
      `</tr></tbody></table>`;
    expect(await pageOf(page, table(88))).toEqual([{ kind: 'ellipsis', box: 'span.data-table__text', text: DESCRIPTION }]);
    expect(await pageOf(page, table(14)), 'no column has the room it misses: its title reads it').toEqual([]);
  });

  // Tariffs › a tariff on a tablet held upright: its name in the bar read «ZZA1…» over «Terra…» beside «Edit», «Make
  // general» and «Deactivate», and a tablet shows no tooltip.
  test('e2e-text-cut: the bar’s title cut short beside buttons with words is cut even with its tooltip; beside icons alone, its tooltip reads it', async ({ page }) => {
    const name = 'Tarifa de grupos y celebraciones en la terraza cubierta';
    const clamp = 'display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; text-overflow: ellipsis';
    const words = '<ion-button data-testid="edit">Editar</ion-button>';
    const icon = '<ion-button class="button-has-icon-only" data-testid="bin"><span aria-hidden="true">🗑</span></ion-button>';
    const bar = (width: number, end: string) =>
      `<ion-header class="app-topbar"><ion-toolbar style="display: flex"><ion-title title="${name}" style="display: block; width: ${width}px"><span class="topbar-title" style="${clamp}">${name}</span></ion-title>` +
      `<ion-buttons slot="end">${end}</ion-buttons></ion-toolbar></ion-header>`;
    expect(await pageOf(page, bar(120, words + icon))).toEqual([{ kind: 'ellipsis', box: 'span.topbar-title', text: name }]);
    expect(await pageOf(page, bar(120, icon)), 'past its two lines beside icons alone, as the market’s bars end it').toEqual([]);
    expect(await pageOf(page, bar(380, words))).toEqual([]);
  });

  test('e2e-text-cut: inside what must read whole, «…» is cut short even in what one press opens whole', async ({ page }) => {
    const clamp = 'display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; overflow: hidden; overflow-wrap: break-word';
    const card = (width: number) =>
      `<button class="appointment" title="10:00 ${LONG} — Corte" style="width: ${width}px"><span class="pos-tile__name" style="${clamp}">${LONG}</span></button>`;
    expect(await pageOf(page, card(80)), 'elsewhere its title reads it').toEqual([]);
    expect(await pageOf(page, card(80), '.appointment')).toEqual([{ kind: 'ellipsis', box: 'span.pos-tile__name', text: LONG }]);
    expect(await pageOf(page, card(360), '.appointment')).toEqual([]);
  });

  // A code inside a text is a text of its own, kept whole (TextWithCodes): the cell is shortened for what it says in all.
  test('e2e-text-cut: a description a table shortens is right where its «…» falls on a code in it; a short text with one is not', async ({ page }) => {
    const cell = (before: string, width: number) =>
      `<table><tr><td data-column="what" title="${before} FACT-2026-000003."><div class="text" style="width: ${width}px; ${NOWRAP}; text-overflow: ellipsis">${before} <span>FACT-2026-000003</span>.</div></td></tr></table>`;
    expect(await pageOf(page, cell('Se ha corregido el registro de la venta a la que sustituye', 480)), 'longer than a column grows').toEqual([]);
    expect((await pageOf(page, cell('Anulación de', 150))).map(({ text }) => text), 'a column shows it whole').toContain('FACT-2026-000003');
  });

  // hub#5437: «Ajustar la propina de 20261231-» with «0005» alone below: a line may break after any hyphen.
  test('e2e-text-cut: a number or a code broken at its hyphen is split; whole on the next line, in words or in a long name, it is not', async ({ page }) => {
    const box = (width: number, text: string) => `<div class="head" style="width: ${width}px">${text}</div>`;
    const split = (text: string) => [{ kind: 'split-word', box: 'div.head', text }];
    expect(await pageOf(page, box(170, 'Propina de 20261231-0005')), 'it fits on a line of its own').toEqual(split('20261231-0005'));
    expect(await pageOf(page, box(170, 'Factura (TICKET-2026-000001)')), 'longer than a word, in brackets').toEqual(split('TICKET-2026-000001'));
    const padded = '<div class="head" style="width: 170px; padding: 0 60px; box-sizing: border-box">';
    expect(await pageOf(page, `${padded}20261231-0005</div>`), 'wider than the line its box leaves it: no other place to break').toEqual([]);
    expect(await pageOf(page, box(90, '20261231-0005')), 'wider than its line').toEqual([]);
    const cell = (width: number, text: string) => `<table><tr><td data-column="number"><div class="head" style="width: ${width}px">${text}</div></td><td>1</td></tr></table>`;
    expect(await pageOf(page, cell(90, 'FACT-2026-0004')), 'wider than its cell, beside the other columns').toEqual([]);
    expect(await pageOf(page, cell(170, 'Factura FACT-2026-0004')), 'it fits in its cell').toEqual(split('FACT-2026-0004'));
    expect(await pageOf(page, box(40, '20261231-0005').replace('width', 'overflow-wrap: anywhere; width')), 'a figure broken inside is still split').toEqual([...split('20261231'), ...split('0005')]);
    expect(await pageOf(page, box(120, 'Propina de 20261231-0005')), 'whole below').toEqual([]);
    expect(await pageOf(page, box(90, 'Fernández-Villaverde')), 'no figure').toEqual([]);
    expect(await pageOf(page, box(200, 'distribuciones-hosteleras-factura-0412')), 'the name of a file').toEqual([]);
  });

  test('e2e-text-cut: a short word split over two lines is split; a long token broken anywhere is not', async ({ page }) => {
    expect(await pageOf(page, '<div class="head" style="width: 40px; overflow-wrap: anywhere">Profesional</div>')).toEqual([
      { kind: 'split-word', box: 'div.head', text: 'Profesional' },
    ]);
    expect(await pageOf(page, '<div style="width: 60px; overflow-wrap: anywhere">https://erplora.com/p/salon-aurora/book</div>')).toEqual([]);
  });

  // «Transferencia» read «Transferenci / a» in the window that delivers a sales order, on a phone: thirteen letters, in a
  // button that asked for `hyphens: auto`, which breaks a word at a syllable only where the browser has the dictionary of
  // the text's language. Broken with no hyphen, a word is cut, however long it is.
  test('e2e-text-cut: a word of any length split with no hyphen is split, also in a box that asks for hyphens', async ({ page }) => {
    const box = (style: string, lang = '') => `<div class="pay" ${lang} style="width: 90px; overflow-wrap: anywhere; ${style}">Transferencia</div>`;
    const split = [{ kind: 'split-word', box: 'div.pay', text: 'Transferencia' }];
    expect(await pageOf(page, box(''))).toEqual(split);
    expect(await pageOf(page, box('hyphens: auto', 'lang="zxx"')), 'in a language no browser can hyphenate').toEqual(split);
    const hyphenates = await page.evaluate(() => {
      const probe = Object.assign(document.createElement('div'), { lang: 'es', textContent: 'Transferencia' });
      probe.style.cssText = 'width: 0; hyphens: auto; overflow-wrap: normal';
      document.body.append(probe);
      const range = document.createRange();
      range.selectNodeContents(probe);
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1;
    });
    expect(await pageOf(page, box('hyphens: auto')), `this browser ${hyphenates ? 'draws' : 'cannot draw'} its hyphen`).toEqual(hyphenates ? [] : split);
    expect(await pageOf(page, '<div style="width: 90px">Transferencia</div>'), 'one line past its box is not a split').toEqual([]);
    const answer = `<div class="assistant-md" lang="zxx"><table><tr><td style="width: 40px; hyphens: auto; overflow-wrap: anywhere">Transferencia</td></tr></table></div>`;
    expect(await pageOf(page, answer), 'a table of the assistant’s answer shares its bubble out, breaking its words').toEqual([]);
  });

  // A table's names beside their last column on a phone carry a soft hyphen at each syllable, where any browser breaks the
  // word and draws its hyphen; Chrome counts that hyphen in the rects of the syllable that starts the next line.
  test('e2e-text-cut: a word broken at its soft hyphens reads whole; broken at a letter between them it is split', async ({ page }) => {
    const soft = (text: string) => text.replaceAll('·', '­');
    const name = (width: number, text: string) =>
      `<div class="name" style="width: ${width}px; font-weight: 650; overflow-wrap: break-word">${soft(text)}</div>`;
    expect(await pageOf(page, name(73, 'Dis·tri·bu·cio·nes Hos·te·le·ras del Me·di·te·rrá·neo SA'))).toEqual([]);
    expect(await pageOf(page, name(73, 'Kaf·fee·mas·chi·nen Mü·ller GmbH'))).toEqual([]);
    const narrow = `<div class="name" style="width: 30px; overflow-wrap: anywhere">${soft('Trans·fe·ren·cia')}</div>`;
    expect(await pageOf(page, narrow), 'a syllable wider than its box breaks at a letter after all').toEqual([
      { kind: 'split-word', box: 'div.name', text: 'Trans' },
    ]);
    // Its soft hyphens take it past the 16 characters of a token that may break anywhere; its letters do not.
    const marked = narrow.replace(soft('Trans·fe·ren·cia'), soft('Trans·fe·ren·cia·les'));
    expect(await pageOf(page, marked), 'the soft hyphens of a word do not count in its length').toEqual([
      { kind: 'split-word', box: 'div.name', text: 'Trans' },
    ]);
  });

  // The till's tile of a service of variable pricing squeezed its duration beside «Variable · 60,00 €».
  test('e2e-text-cut: a figure and its unit, alone in their box, over two lines are split; in a sentence or an answer of the assistant they may wrap', async ({ page }) => {
    const box = (width: number, text: string) => `<div style="width: ${width}px; font: 11px Arial"><span>${text}</span></div>`;
    expect(await pageOf(page, box(26, '120 min'))).toEqual([{ kind: 'split-word', box: 'div', text: '120 min' }]);
    expect(await pageOf(page, box(60, '120 min'))).toEqual([]);
    expect(await pageOf(page, box(50, '≈ 1.177,61\u00A0€'))).toEqual([{ kind: 'split-word', box: 'div', text: '≈ 1.177,61 €' }]);
    expect(await pageOf(page, box(50, '≈\u00A01.177,61\u00A0€')), 'one word: it runs past a box that clips nothing').toEqual([]);
    expect(await pageOf(page, box(60, 'Dura unos 120 min'))).toEqual([]);
    expect(await pageOf(page, `<div class="assistant-md">${box(26, '120 min')}</div>`)).toEqual([]);
  });

  // «9:00 AM» read «9:00 A» in the opening hours of the website, on a phone.
  test('e2e-text-cut: a date or time field has room for the widest day or time, whatever it holds', async ({ page }) => {
    const field = (width: number, value: string, kind: 'date' | 'time') =>
      `<div class="ep-picker-field"><ion-input data-testid="when"><input id="f" readonly value="${value}" style="box-sizing: border-box; width: ${width}px; padding: 0; border: 0; font: 16px Arial"></ion-input><ion-popover class="ep-picker-field__popover--${kind}"></ion-popover></div>`;
    const cut = (text: string) => [{ kind: 'cut', box: 'input#f in when', text }];
    expect(await pageOf(page, field(35, '9:00', 'time'))).toEqual(cut('12:00'));
    expect(await pageOf(page, field(60, '', 'date'))).toEqual(cut('22/12/2026'));
    expect(await pageOf(page, field(60, '9:00', 'time'))).toEqual([]);
    expect(await pageOf(page, field(90, '22/12/2026', 'date'))).toEqual([]);
  });

  test('e2e-text-cut: what scrolls, what is hidden on purpose and a folded box are not cut', async ({ page }) => {
    const scroller = `<div style="width: 80px; overflow-x: auto; white-space: nowrap"><span>${LONG}</span></div>`;
    const srOnly = `<span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)">${LONG}</span>`;
    const folded = `<div style="height: 0; overflow: hidden"><p>${LONG}</p></div>`;
    const off = `<div style="display: none; width: 40px; ${NOWRAP}">${LONG}</div>`;
    expect(await pageOf(page, scroller + srOnly + folded + off)).toEqual([]);
  });

  test('e2e-text-cut: a text past the edge of the screen, which Ionic’s body clips, is cut there', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.setContent(
      `<!doctype html><html><body style="margin: 0; overflow: hidden; font: 16px sans-serif"><div style="width: 480px">${LONG} ${LONG}</div></body></html>`,
    );
    expect(await cutTexts(page)).toEqual([{ kind: 'cut', box: 'body', text: `${LONG} ${LONG}` }]);
  });

  // The till's cart button on a phone counts its items on its corner: the round button left a white sliver of the count.
  test('e2e-text-cut: a text on the corner of a round box that clips is cut by its curve; beside the box, or inside it, it is whole', async ({ page }) => {
    const count = '<b class="count" style="position: absolute; top: -6px; right: -4px; width: 21px; font: 11.5px/21px sans-serif; text-align: center">2</b>';
    const pill = (style: string, inside: string) =>
      `<div style="position: relative; width: 128px; margin: 20px"><div class="pill" style="position: relative; height: 58px; border-radius: 999px; text-align: center; line-height: 58px; ${style}">25,00 €${inside}</div>`;
    const cut = [{ kind: 'cut', box: 'div.pill', text: '2' }];
    expect(await pageOf(page, `${pill('overflow: hidden', count)}</div>`)).toEqual(cut);
    expect(await pageOf(page, `${pill('contain: strict', count)}</div>`), 'paint containment clips too, whatever its overflow says').toEqual(cut);
    expect(await pageOf(page, `${pill('contain: content', count)}</div>`)).toEqual(cut);
    expect(await pageOf(page, `${pill('', count)}</div>`), 'a box that clips nothing').toEqual([]);
    expect(await pageOf(page, `${pill('overflow: hidden', '')}${count}</div>`), 'the count beside the button, over its corner').toEqual([]);
    const card = '<div style="width: 200px; padding: 4px 6px; border-radius: 12px; overflow: hidden">Corte y peinado</div>';
    const tag = '<span style="display: inline-block; padding: 0 5px; border-radius: 999px; overflow: hidden; font: 11px/13px sans-serif">Pagada</span>';
    expect(await pageOf(page, card + tag), 'texts that a rounded box holds with its air').toEqual([]);
    // The Hub's page: a panel with round corners that clips, and its content scrolling inside.
    const panel = (more: string) =>
      `<div class="panel" style="width: 200px; height: 120px; border-radius: 24px; overflow: hidden"><div style="height: 100%; overflow-y: auto; scrollbar-width: none"><p style="margin: 0; padding-top: 98px">Vence hoy</p>${more}</div></div>`;
    expect(await pageOf(page, panel('')), 'nothing to scroll').toEqual([{ kind: 'cut', box: 'div.panel', text: 'Vence hoy' }]);
    expect(await pageOf(page, panel('<div style="height: 200px"></div>')), 'the person scrolls it out of the corner').toEqual([]);
  });

  // At 320 the five sections of Inventory slid along the foot of the screen and «Categorías» showed cut by its edge.
  test('e2e-text-cut: a strip of up to five tabs whose edge runs through a tab cuts it; one made to scroll, or of six, slides by design', async ({
    page,
  }) => {
    const labels = ['Panel', 'Productos', 'Movimientos', 'Categorías', 'Ajustes', 'Informes'];
    const strip = (width: number, count = 5, more = '') =>
      `<ion-segment class="tabbar ${more}" style="display: flex; width: ${width}px; overflow-x: auto; scrollbar-width: none; font: 11px/1.1 sans-serif">${labels
        .slice(0, count)
        .map((label) => `<ion-segment-button style="flex: 0 0 82px; display: block; text-align: center"><ion-label>${label}</ion-label></ion-segment-button>`)
        .join('')}</ion-segment>`;
    expect(await pageOf(page, strip(300))).toEqual([{ kind: 'cut', box: 'ion-segment.tabbar', text: 'Categorías' }]);
    expect(await pageOf(page, strip(410)), 'with room for its five tabs').toEqual([]);
    expect(await pageOf(page, strip(300, 5, 'segment-scrollable')), 'a strip the screen made to scroll, as the till’s categories').toEqual([]);
    expect(await pageOf(page, strip(300, 6)), 'six tabs never fit a phone: the strip slides as its last resort').toEqual([]);
  });

  test('e2e-text-cut: a text for screen readers only is not cut, whatever its box measures', async ({ page }) => {
    const clipped = `display: flex; width: 16px; min-height: 44px; ${NOWRAP}`;
    const inset = `<span style="position: absolute; ${clipped}; clip-path: inset(50%)">${LONG}</span>`;
    const rect = `<span style="position: absolute; ${clipped}; clip: rect(0 0 0 0)">Acciones</span>`;
    expect(await pageOf(page, inset + rect)).toEqual([]);
    expect(await pageOf(page, `<span data-testid="who" style="position: absolute; ${clipped}">${LONG}</span>`), 'the same box, painted').toEqual([
      { kind: 'cut', box: 'span[data-testid=who]', text: LONG },
    ]);
  });

  test('e2e-text-cut: a field’s hint longer than the field is cut, «…» or not; a hint that fits or a field with a value is not', async ({ page }) => {
    const hint = 'Buscar nº, cliente, teléfono, servicio…';
    const field = (width: number, more = '') =>
      `<input class="search" placeholder="${hint}" ${more} style="box-sizing: border-box; width: ${width}px; padding: 0 8px 0 30px; font: 17px Arial; text-overflow: ellipsis">`;
    expect(await pageOf(page, field(200))).toEqual([{ kind: 'ellipsis', box: 'input.search', text: hint }]);
    expect(await pageOf(page, field(200).replace('; text-overflow: ellipsis', ''))).toEqual([{ kind: 'cut', box: 'input.search', text: hint }]);
    expect(await pageOf(page, field(380))).toEqual([]);
    expect(await pageOf(page, field(200, 'value="Ana"')), 'with a value, the hint does not show').toEqual([]);
  });

  test('e2e-text-cut: a field’s hint is measured against the room its padding leaves, to the pixel', async ({ page }) => {
    const hint = 'Buscar nº, cliente, teléfono, servicio…';
    const wide = await page.evaluate((text) => {
      const pen = document.createElement('canvas').getContext('2d');
      if (!pen) throw new Error('no canvas to measure the hint');
      pen.font = '17px Arial';
      return Math.ceil(pen.measureText(text).width);
    }, hint);
    const field = (room: number) =>
      `<input class="search" placeholder="${hint}" style="box-sizing: border-box; width: ${room + 38}px; padding: 0 8px 0 30px; border: 0; font: 17px Arial; text-overflow: ellipsis">`;
    expect(await pageOf(page, field(wide)), 'a hint as wide as the room its padding leaves').toEqual([]);
    expect(await pageOf(page, field(wide - 6))).toEqual([{ kind: 'ellipsis', box: 'input.search', text: hint }]);
  });

  test('e2e-text-cut: what a field holds reads whole only where the screen must show it, in a line or over its lines', async ({ page }) => {
    const text = '¡Feliz cumpleaños de parte de todo el equipo!';
    const inLine = (width: number) => `<div class="value"><input class="part" value="${text}" style="width: ${width}px; font: 16px Arial"></div>`;
    expect(await pageOf(page, inLine(120)), 'a field scrolls to its cursor: elsewhere its value is the person’s').toEqual([]);
    expect(await pageOf(page, inLine(120), '.value')).toEqual([{ kind: 'cut', box: 'input.part', text }]);
    expect(await pageOf(page, inLine(380), '.value')).toEqual([]);
    const overLines = (height: number) =>
      `<div class="value"><textarea class="part" style="width: 120px; height: ${height}px; font: 16px/20px Arial; overflow: hidden">${text}</textarea></div>`;
    expect(await pageOf(page, overLines(20), '.value')).toEqual([{ kind: 'cut', box: 'textarea.part', text }]);
    expect(await pageOf(page, overLines(140), '.value')).toEqual([]);
  });

  // The check of an appointment at the till read «Lucía Martín · APT-20261223-(» on a phone: its title is a field with no box.
  test('e2e-text-cut: a title the person edits in place, a field drawn as text, reads whole on any screen', async ({ page }) => {
    const title = 'Lucía Fernández · APT-20261223-0014';
    const field = (width: number, style = 'border: 0; background: transparent') =>
      `<input class="title" value="${title}" style="width: ${width}px; font: 16px Arial; ${style}">`;
    expect(await pageOf(page, field(120))).toEqual([{ kind: 'cut', box: 'input.title', text: title }]);
    expect(await pageOf(page, field(380))).toEqual([]);
    expect(await pageOf(page, field(120, 'border: 1px solid')), 'a field in its box scrolls to its cursor').toEqual([]);
    expect(await pageOf(page, `<ion-input>${field(120)}</ion-input>`), 'Ionic draws the box around its field').toEqual([]);
    const lines = (height: number) =>
      `<textarea class="title" style="width: 120px; height: ${height}px; border: 0; padding: 0; background: transparent; overflow: hidden; font: 16px/20px Arial">${title}</textarea>`;
    expect(await pageOf(page, lines(20))).toEqual([{ kind: 'cut', box: 'textarea.title', text: title }]);
    expect(await pageOf(page, lines(120))).toEqual([]);
  });

  test('e2e-text-cut: what was chosen in a picker reads whole, on any screen; «…» is right only where the field gives it room', async ({ page }) => {
    const picker = (width: number, more = '', style = '') =>
      `<ion-input><input class="picker" role="combobox" ${more} value="${LONG}" style="box-sizing: border-box; width: ${width}px; border: 0; padding: 0 16px; font: 16px Arial; ${style}"></ion-input>`;
    const dots = 'text-overflow: ellipsis';
    expect(await pageOf(page, picker(120)), 'cut with no «…»').toEqual([{ kind: 'cut', box: 'input.picker', text: LONG }]);
    expect(await pageOf(page, picker(260)), 'cut with no «…», with room').toEqual([{ kind: 'cut', box: 'input.picker', text: LONG }]);
    expect(await pageOf(page, picker(120, '', dots)), '«…» in a field squeezed').toEqual([{ kind: 'ellipsis', box: 'input.picker', text: LONG }]);
    expect(await pageOf(page, picker(260, '', dots)), '«…» in a field with room for a name and its last names').toEqual([]);
    expect(await pageOf(page, picker(380))).toEqual([]);
    expect(await pageOf(page, picker(120, 'aria-expanded="true"')), 'while its list is open, the person is typing').toEqual([]);
  });

  test('e2e-text-cut: measured within a part of the page, only the texts inside it count; a part not there fails', async ({ page }) => {
    const cut = (id: string) => `<div data-testid="${id}" style="width: 60px; ${NOWRAP}">${LONG}</div>`;
    await pageOf(page, `<aside data-testid="panel">${cut('inside')}</aside>${cut('outside')}`);
    expect(await cutTexts(page, '', '[data-testid=panel]')).toEqual([{ kind: 'cut', box: 'div[data-testid=inside]', text: LONG }]);
    await expect(cutTexts(page, '', '[data-testid=gone]'), 'never a pass on nothing').rejects.toThrow('[data-testid=gone]');
  });

  test('e2e-text-cut: a frame of the page, such as a preview, is measured on its own page', async ({ page }) => {
    const button = '<a class="btn" style="display: inline-block; overflow-wrap: anywhere">Entrar</a>';
    await pageOf(page, `<iframe data-testid="preview" style="width: 40px; height: 200px; border: 0" srcdoc='${button}'></iframe>`);
    const preview = await (await page.locator('[data-testid=preview]').elementHandle())?.contentFrame();
    if (!preview) throw new Error('the preview holds no page');
    await expect(preview.locator('a.btn')).toHaveCount(1);
    expect(await cutTexts(page), 'the page around it does not look inside the frame').toEqual([]);
    expect(await cutTexts(preview)).toEqual([{ kind: 'split-word', box: 'a.btn', text: 'Entrar' }]);
  });

  test('e2e-text-cut: a text slotted into a web component is named through its host', async ({ page }) => {
    await pageOf(page, '<x-title data-testid="topbar">Automatizaciones</x-title>');
    await page.evaluate(() => {
      const host = document.querySelector('x-title') as HTMLElement;
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML = '<div class="toolbar-title" style="width: 70px; white-space: nowrap; overflow: hidden"><slot></slot></div>';
    });
    expect(await cutTexts(page)).toEqual([{ kind: 'cut', box: 'x-title[data-testid=topbar] >> div.toolbar-title', text: 'Automatizaciones' }]);
  });

  test('e2e-text-cut: the value an ion-select shows is the field’s, read whole by opening it', async ({ page }) => {
    await pageOf(page, '<x-select></x-select>');
    await page.evaluate((long) => {
      const host = document.querySelector('x-select') as HTMLElement;
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML = `<div part="text" style="width: 60px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${long}</div>`;
    }, LONG);
    expect(await cutTexts(page), 'a field that is not an ion-select is measured').toHaveLength(1);
    await page.evaluate(() => {
      const old = document.querySelector('x-select') as HTMLElement;
      const select = document.createElement('ion-select');
      select.attachShadow({ mode: 'open' }).innerHTML = old.shadowRoot?.innerHTML ?? '';
      old.replaceWith(select);
    });
    expect(await cutTexts(page)).toEqual([]);
  });
});

/** How the page draws «Número de factura (opcional)» in the Hub's font: the face it found, and its width beside the
 *  same text in Roboto and in Arial named outright. */
const drawn = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    const widthIn = (font: string): number => {
      const span = document.createElement('span');
      span.style.cssText = `font: 16px ${font}; white-space: nowrap`;
      span.textContent = 'Número de factura (opcional)';
      document.body.append(span);
      const width = span.getBoundingClientRect().width;
      span.remove();
      return width;
    };
    return {
      loaded: [...document.fonts].some((face) => face.family.replace(/"/g, '') === 'Roboto' && face.status === 'loaded'),
      hub: widthIn('var(--ion-font-family)'),
      roboto: widthIn('Roboto'),
      arial: widthIn('Arial'),
    };
  });

// The tablets draw the Hub in Roboto, and a cut that only Roboto makes (a day of Taxes › Rules) passed the measure in Arial.
test('e2e-text-cut: every page and frame of the measure, also after it reloads itself, is drawn in Roboto from the package, whatever fonts the machine has', async ({
  browser,
}) => {
  const context = await browser.newContext();
  try {
    await measureInOneFont(context);
    const page = await context.newPage();
    await page.goto('data:text/html,<!doctype html><html><body>Agenda<iframe srcdoc="Agenda"></iframe></body></html>');
    const seen = await drawn(page);
    expect(seen.loaded, 'Roboto loaded from the package, not looked up among the machine’s fonts').toBe(true);
    expect(seen.hub, 'the Hub’s font is Roboto').toBe(seen.roboto);
    expect(seen.hub, 'and not Arial').not.toBe(seen.arial);
    const frame = page.frames()[1];
    expect(await frame.evaluate(() => [...document.fonts].some((face) => face.family.replace(/"/g, '') === 'Roboto')), 'a frame such as the website’s preview').toBe(true);
    await page.reload();
    expect((await drawn(page)).hub, 'after the page reloads itself').toBe(seen.roboto);
  } finally {
    await context.close();
  }
});

// The walk checks each screen's font before it measures: a page whose policy refused Roboto would be measured in another.
test('e2e-text-cut: a page that refuses Roboto is said to, not taken as drawn in it', async ({ page }) => {
  await page.goto(`data:text/html,<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="font-src 'none'"></head><body>Agenda</body></html>`);
  expect(await inRoboto(page)).toBe(false);
});
