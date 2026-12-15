// flow: UI DataTable range labels — the two ends of a range filter say which column they filter (hub#110): «From» /
// «To» («Desde» / «Hasta») alone would not tell two ranges of one list apart (Payments: Date and Amount). A date
// range's ends are the app's day fields, picked in its calendar: read-only boxes that say «From» / «To» as their
// label, not as an example text. As in the market (Shopify, Odoo),
// a range filter carries the name of its field, in English and in Spanish. Behind the funnel (a `filterable` list
// such as Invoices, and every list on a phone) each range has its column as a title, said once, «From» / «To» below
// it. The ends keep their widths and nothing runs past the row, the panel or the sheet.
// Payments and Orders are `filterable`: their ranges are measured in their panels at every size. No list with a range
// keeps the filter row on a desk: the column heading a range in the row and the ends' widths there are covered by
// ui's Vitest (`DataTable.filters.test.ts` and `DataTable.visual.test.ts`); this spec measures the panel and the sheet.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { record, shot } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';

const KEY = 'FIX-UI-DATATABLE-RANGE-FILTER-LABELS';

type Language = 'en' | 'es';
interface Range {
  /** The column's name, as the list says it in each language. */
  column: Record<Language, string>;
  ends: [string, string];
  /** The field of each end: a day picked in the app's calendar, or a figure typed in a text box with the decimal
   *  keyboard (a number box would drop the comma typed in Spanish). */
  field: 'day' | 'text';
}
interface List {
  path: string;
  table: string;
  ranges: Range[];
}
const ORDERS: List = {
  path: '/cart_checkout/orders',
  table: 'cart-checkout-orders',
  ranges: [{ column: { en: 'Total', es: 'Total' }, ends: ['total_amount_from', 'total_amount_to'], field: 'text' }],
};
// Two ranges in one list: a date range and an amount, behind the funnel as in the old list.
const PAYMENTS: List = {
  path: '/payment/payments',
  table: 'payment-payments',
  ranges: [
    { column: { en: 'Date', es: 'Fecha' }, ends: ['payment_date_from', 'payment_date_to'], field: 'day' },
    { column: { en: 'Amount', es: 'Importe' }, ends: ['amount_from', 'amount_to'], field: 'text' },
  ],
};
const INVOICES: List = {
  path: '/invoice/invoices',
  table: 'invoice-list',
  ranges: [
    { column: { en: 'Total', es: 'Total' }, ends: ['total_amount_from', 'total_amount_to'], field: 'text' },
    { column: { en: 'Date', es: 'Fecha' }, ends: ['issue_date_from', 'issue_date_to'], field: 'day' },
  ],
};
const HINTS: Record<Language, [string, string]> = { en: ['From', 'To'], es: ['Desde', 'Hasta'] };

const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '834', width: 834, height: 1112 },
  // A phone: the filters open in the sheet behind the funnel, as at every size.
  { label: '390', width: 390, height: 844 },
] as const;

/** What a range shows on screen, measured in its group (`role=group`, named by its column). */
interface Painted {
  /** The visible text of the group outside its ends (the ends are boxes with no text of their own). */
  heading: string;
  /** The box of that text, and whether it is cut with no «…». */
  box: { x: number; y: number; width: number; height: number } | null;
  cut: boolean;
  /** The heading comes before the ends: to their left on the same line, or on a line above. */
  before: boolean;
  /** Each end: its example text, the label it paints, its type and keyboard, whether it is typed in and its box. */
  ends: Array<{ placeholder: string; label: string; type: string; keyboard: string; typed: boolean; x: number; width: number }>;
}

async function signedIn(browser: Browser, size: (typeof SIZES)[number], language: Language): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: A,
    viewport: { width: size.width, height: size.height },
    locale: language === 'es' ? 'es-ES' : 'en-US',
  });
  const page = await context.newPage();
  await login(page, A, '/');
  if (language === 'es') await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  return { context, page };
}

/** The column filters of a list: no open row, the panel behind the funnel (opened here; a sheet on a phone). */
async function filters(page: Page, list: List): Promise<Locator> {
  const view = shown(page);
  await view.locator(`[data-testid=${list.table}-empty], [data-testid=${list.table}-row]`).first().waitFor({ state: 'visible' });
  await expect(view.locator(`[data-testid=${list.table}-filters]`), `${list.path}: no open filter row`).toHaveCount(0);
  const toggle = view.locator(`[data-testid=${list.table}-filters-toggle]`);
  await expect(toggle, `${list.path}: its filters wait behind the funnel`).toBeVisible();
  await toggle.click();
  const panel = view.locator(`[data-testid=${list.table}-filters-panel]`);
  await expect(panel).toBeVisible();
  await untilStill(page);
  return panel;
}

async function painted(end: Locator): Promise<Painted> {
  return end.evaluate((from) => {
    const group = from.closest('[role=group]') as HTMLElement;
    const heads = [...group.querySelectorAll<HTMLElement>('*')].filter(
      (el) => !el.closest('ion-input') && [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()),
    );
    const heading = heads.map((el) => el.innerText.trim()).join(' ');
    const head = heads[0];
    const box = head ? head.getBoundingClientRect() : null;
    const ends = [...group.querySelectorAll<HTMLElement>('ion-input')].map((input) => {
      const field = input.querySelector('input') as HTMLInputElement;
      const own = input.getBoundingClientRect();
      const label = input.querySelector<HTMLElement>('.label-text')?.innerText.trim() ?? '';
      return { placeholder: field.placeholder, label, type: field.type, keyboard: field.inputMode, typed: !field.readOnly, x: own.x, width: own.width };
    });
    const first = group.querySelector('ion-input')!.getBoundingClientRect();
    return {
      heading,
      box: box && { x: box.x, y: box.y, width: box.width, height: box.height },
      cut: !!head && head.scrollWidth > head.clientWidth + 0.5 && getComputedStyle(head).textOverflow !== 'ellipsis',
      before: !!box && (box.right <= first.left + 0.5 || box.bottom <= first.top + 0.5),
      ends,
    };
  });
}

/** The ends still say «From» / «To»: a day as the label of the field the calendar fills in, a figure as the example
 *  text of the box it is typed in. */
function expectEndsSaid(own: Painted, range: Range, language: Language, what: string): void {
  if (range.field === 'day') {
    expect(own.ends.map((end) => end.label), `${what}: the ends' labels`).toEqual(HINTS[language]);
    expect(own.ends.map((end) => [end.type, end.typed]), `${what}: the ends' fields`).toEqual([['text', false], ['text', false]]);
    return;
  }
  expect(own.ends.map((end) => end.placeholder), `${what}: the ends' example texts`).toEqual(HINTS[language]);
  expect(own.ends.map((end) => [end.type, end.keyboard, end.typed]), `${what}: the ends' fields`).toEqual([
    ['text', 'decimal', true],
    ['text', 'decimal', true],
  ]);
}

for (const size of SIZES) {
  test(`UI DataTable etiquetas de rango at ${size.label}: each range says its column on screen, «From» / «To» after it, in English and in Spanish`, async ({
    browser,
  }) => {
    for (const language of ['en', 'es'] as const) {
      const { context, page } = await signedIn(browser, size, language);
      try {
        for (const list of [ORDERS, PAYMENTS, INVOICES]) {
          await page.goto(`${A}${list.path}`);
          await expect(page.locator('html')).toHaveAttribute('lang', language === 'es' ? /^es/ : /^en/);
          const scope = await filters(page, list);
          const area = (await scope.boundingBox())!;
          const measured: Record<string, Painted> = {};
          for (const range of list.ranges) {
            const column = range.column[language];
            const own = await painted(scope.locator(`[data-testid=${list.table}-filter-${range.ends[0]}]`));
            measured[column] = own;
            const what = `${language} ${list.path} «${column}»`;
            // The column heads its pair on screen, once, before its ends.
            expect(own.heading, `${what}: the column on screen`).toBe(column);
            expect(own.box, `${what}: the column is painted`).not.toBeNull();
            expect(own.box!.width, `${what}: the column is painted`).toBeGreaterThan(0);
            expect(own.cut, `${what}: the column is whole or ends in «…»`).toBe(false);
            expect(own.before, `${what}: the column comes before its ends`).toBe(true);
            expectEndsSaid(own, range, language, what);
            // Nothing runs past the panel or the sheet.
            for (const box of [own.box!, ...own.ends]) {
              expect(box.x, `${what}: starts inside the panel`).toBeGreaterThanOrEqual(area.x - 0.5);
              expect(box.x + box.width, `${what}: ends inside the panel`).toBeLessThanOrEqual(area.x + area.width + 0.5);
            }
          }
          // Two ranges in one list no longer read the same.
          const headings = Object.values(measured).map((own) => own.heading);
          expect(new Set(headings).size, `${language} ${list.path}: one heading per range`).toBe(headings.length);
          record(`${KEY}-${size.label}-${language}-${list.table}`, { area: { x: area.x, width: area.width }, measured });
          const name = list === PAYMENTS && language === 'en' ? `${KEY}-${size.label}` : `${KEY}-${size.label}-${language}-${list.table}`;
          await page.screenshot({ path: shot(name) });
        }
      } finally {
        await context.close();
      }
    }
  });
}
