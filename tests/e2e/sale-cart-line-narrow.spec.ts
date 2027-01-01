// flow: SALE-F16, SALE-F01 — hub#5013: a line of the check gives its words and its buttons each their own room on a
// phone, also with «Interface size» of My profile at 120 %, where the page keeps about 300 px of a 360 px phone. There,
// the professional under a line («Concepción Fernández Rodríguez») lay over the quantity's «−», «Marta» ran past its
// column, and a product's long word lay over the discount's icon. At 375 and 360, at 100 % and at 120 %, no word of a
// line touches its amount, its icons or its quantity, nothing runs past the line, and the line reads whole as the walk
// of whole texts reads it; its amount stays on the row of its name and its buttons at its right edge, under it, as on a
// tablet. At 834 and 1440, where there was room, the buttons stay beside the words, as they were.
// In Spanish and in Roboto, as an Android phone draws it, with a screenshot at each size. What a run creates, its
// products `E2E-CARTLINE-<run>`, its check and its two professionals, is deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { api } from './hub-api';
import { createProduct, type Product } from './inventory-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanTill, drawerOff, openTillCart, stamp } from './sale-helpers';
import { interfaceSize } from './screen';
import { A } from './stack';
import { settled } from './still';
import { inRoboto, measureInOneFont } from './one-font';
import { cutTexts } from './text-cut';

appsOnForTheFile(['staff']);

const RUN = stamp();

interface Size {
  label: string;
  width: number;
  height: number;
  zoom: number;
}

/** The phones, at 100 % and at the largest interface; then a tablet and a desk, which had room. */
const PHONES: readonly Size[] = [
  { label: '375x667-120', width: 375, height: 667, zoom: 120 },
  { label: '360x800-120', width: 360, height: 800, zoom: 120 },
  { label: '375x667', width: 375, height: 667, zoom: 100 },
  { label: '360x800', width: 360, height: 800, zoom: 100 },
];
const WIDE: readonly Size[] = [
  { label: '834x1112', width: 834, height: 1112, zoom: 100 },
  { label: '1440x900', width: 1440, height: 900, zoom: 100 },
];

/** A salon's product whose name has a long word, and the professional's name as long as a real one. */
const LONG = { product: 'Tratamiento hidronutritivo', first: 'Concepción', last: 'Fernández Rodríguez' };
const SHORT = { product: 'Corte de pelo', first: 'Marta', last: 'Gil' };

let check: string;
const lines: string[] = [];
const people: string[] = [];

/** A fraction of a pixel of rounding between two boxes that touch. */
const EDGE = 0.5;

test.describe.configure({ mode: 'serial' });

async function person(context: BrowserContext, first: string, last: string): Promise<string> {
  const made = await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: first, last_name: last });
  expect(made.status, `${first} in Staff`).toBe(201);
  people.push(made.data.id);
  return made.data.id;
}

async function lineOf(context: BrowserContext, product: Product, staff: string): Promise<void> {
  const added = await api<{ lines: { id: string; product_id: string | null }[] }>(context, A, 'POST', '/sale/orders/add_line', {
    order_id: check,
    product_id: product.id,
    quantity: '1',
  });
  expect(added.status, `${product.name} on the check`).toBe(200);
  const line = added.data.lines.find((row) => row.product_id === product.id)!.id;
  const set = await api(context, A, 'POST', '/sale/orders/set_line_staff', { order_id: check, line_id: line, staff_id: staff });
  expect(set.status, `${product.name} served by its professional`).toBe(200);
  lines.push(line);
}

test.beforeAll(async ({ browser }) => {
  const { context } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/sale/pos');
  try {
    await drawerOff(context);
    const long = await createProduct(context, { name: LONG.product, sku: `E2E-CARTLINE-${RUN}-L`, price: 4500 });
    const short = await createProduct(context, { name: SHORT.product, sku: `E2E-CARTLINE-${RUN}-S`, price: 1800 });
    const opened = await api<{ id: string }>(context, A, 'POST', '/sale/orders', {});
    expect(opened.status, 'the check').toBe(201);
    check = opened.data.id;
    await lineOf(context, long, await person(context, LONG.first, LONG.last));
    await lineOf(context, short, await person(context, SHORT.first, SHORT.last));
  } finally {
    await context.close();
  }
});

test.afterAll(() => {
  try {
    cleanTill();
  } finally {
    if (people.length) psql(`delete from staff_member where id in (${people.map((id) => `'${id}'`).join(', ')})`);
  }
});

/** The till with the run's check at `size`, its check open (on a phone, its drawer), drawn as «My profile» draws it. */
async function tillAt(page: Page, size: Size): Promise<Locator> {
  await page.setViewportSize({ width: size.width, height: size.height });
  await interfaceSize(page, size.zoom);
  await openTillCart(page);
  const first = shown(page).locator(`[data-testid=pos-line-${lines[0]}]`);
  await expect(first.locator(`[data-testid=pos-line-${lines[0]}-staff]`)).toHaveText(`${LONG.first} ${LONG.last}`);
  await expect(shown(page).locator(`[data-testid=pos-line-${lines[1]}-staff]`)).toHaveText(`${SHORT.first} ${SHORT.last}`);
  await settled(page);
  return first;
}

interface Layout {
  /** «<word> over <button>» for each word of the line that shares pixels with one of its buttons or its amount. */
  over: string[];
  /** What of the line runs past its box. */
  out: string[];
  /** Whether the buttons sit beside the words, on the same row. */
  beside: boolean;
  /** Whether the amount sits on the row of the name. */
  amountByName: boolean;
  /** Whether the amount and the last button end at the same right edge. */
  rightAligned: boolean;
}

/** Where the words of the line `id` lie against its amount and its buttons (each icon, «−», the quantity, «+»). */
function layoutOf(page: Page, id: string): Promise<Layout> {
  return page.evaluate(
    ({ id, edge }) => {
      const line = document.querySelector(`.ion-page:not(.ion-page-hidden) [data-testid=pos-line-${id}]`)!;
      const label = line.querySelector('.pos-line__label')!;
      const end = line.querySelector('.pos-line__end')!;
      const words: { text: string; box: DOMRect }[] = [];
      const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent!.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const box of range.getClientRects()) if (box.width > 0) words.push({ text: node.textContent!.trim(), box });
      }
      for (const icon of label.querySelectorAll('ion-icon')) words.push({ text: 'the professional’s icon', box: icon.getBoundingClientRect() });
      const nameOf = (el: Element): string => el.getAttribute('data-testid') ?? el.className;
      const buttons = [end.querySelector('.pos-line__amount')!, ...end.querySelectorAll('ion-button, input')].map((el) => ({
        name: nameOf(el),
        box: el.getBoundingClientRect(),
      }));
      const touches = (a: DOMRect, b: DOMRect): boolean =>
        a.left < b.right - edge && a.right > b.left + edge && a.top < b.bottom - edge && a.bottom > b.top + edge;
      const over = words.flatMap((word) => buttons.filter((button) => touches(word.box, button.box)).map((button) => `«${word.text}» over ${button.name}`));
      const room = line.getBoundingClientRect();
      const parts = [...words.map((word) => ({ name: `«${word.text}»`, box: word.box })), ...buttons];
      const out = parts.filter(({ box }) => box.left < room.left - edge || box.right > room.right + edge).map(({ name }) => name);
      const [words_, buttons_] = [label.getBoundingClientRect(), end.getBoundingClientRect()];
      const [amount, last] = [buttons[0].box, buttons[buttons.length - 1].box];
      return {
        over,
        out,
        beside: buttons_.left >= words_.right - edge && buttons_.top < words_.bottom,
        amountByName: amount.top < label.querySelector('h3')!.getBoundingClientRect().bottom,
        rightAligned: Math.abs(amount.right - last.right) <= 1,
      };
    },
    { id, edge: EDGE },
  );
}

test('On a phone, at 100 % and at 120 %, the words of a line and its buttons each have their own room', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 375, height: 667 }, '/sale/pos');
  try {
    await openWhenFree(page, `/sale/pos?order=${check}`);
    await measureInOneFont(context);
    expect(await inRoboto(page), 'the till drawn in Roboto').toBe(true);
    for (const size of PHONES) {
      await tillAt(page, size);
      await capture(page, `SALE-F16-cart-line-narrow-${size.label}`);
      for (const id of lines) {
        const layout = await layoutOf(page, id);
        expect.soft(layout.over, `nothing of line ${id} over its buttons at ${size.label}`).toEqual([]);
        expect.soft(layout.out, `nothing of line ${id} past its box at ${size.label}`).toEqual([]);
        expect.soft(layout.amountByName, `the amount of line ${id} on the row of its name at ${size.label}`).toBe(true);
        expect.soft(layout.rightAligned, `the buttons of line ${id} at its right edge at ${size.label}`).toBe(true);
        expect.soft(await cutTexts(page, '', `.ion-page:not(.ion-page-hidden) [data-testid=pos-line-${id}]`), `line ${id} whole at ${size.label}`).toEqual([]);
      }
    }
  } finally {
    await context.close();
  }
});

test('At 834 and 1440 the buttons of a line stay beside its words, as they were', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/sale/pos');
  try {
    await openWhenFree(page, `/sale/pos?order=${check}`);
    await measureInOneFont(context);
    for (const size of WIDE) {
      await tillAt(page, size);
      await capture(page, `SALE-F16-cart-line-narrow-${size.label}`);
      for (const id of lines) {
        const layout = await layoutOf(page, id);
        expect.soft(layout.beside, `the buttons of line ${id} beside its words at ${size.label}`).toBe(true);
        expect.soft(layout.over, `nothing of line ${id} over its buttons at ${size.label}`).toEqual([]);
        expect.soft(layout.out, `nothing of line ${id} past its box at ${size.label}`).toEqual([]);
      }
    }
  } finally {
    await context.close();
  }
});
