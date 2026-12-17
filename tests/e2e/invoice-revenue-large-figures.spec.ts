// flows: INVOICE-F45 «Ver el informe de ingresos de un periodo» and INVOICE-F44 «Ver en el Inicio los ingresos del mes»,
// in Chrome, for a business that invoices more than a million in the month: one invoice of 9.359.813,92 € without VAT
// (11.325.374,84 € with it), still to be collected. Every figure of the report and of the Home reads whole on one line
// inside its card, never split («11.325.374,» and «84 €» read as another number): at 375, 390, 834 and 1440 wide, in
// the machine's font and in Roboto (the tablets'), and on a phone at the largest interface size. What it issues is
// deleted after it (`cleanInvoices`).
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { boardShown, boardValue, boardWidget, HOME_BOARD, spanishOnTheHome } from './home-helpers';
import { api } from './hub-api';
import { cleanInvoices, issueByHand, readyToInvoice } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FOUR_SIZES, horizontalOverflow, shown } from './page-on-view';
import { interfaceSize, LARGEST_INTERFACE } from './screen';
import { A } from './stack';
import { settled } from './still';
import { inRoboto } from './text-cut';

const PHONE = FOUR_SIZES[0];

/** 9.359.813,92 € without VAT, in cents. */
const BASE = 935_981_392;
const money = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const euros = (cents: number) => money.format(cents / 100).replace(/\s/g, ' ');

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  await issueByHand(context, {
    customer_name: 'e2e Grupo Hostelero del Norte, S.L.',
    customer_tax_id: 'B12345674',
    customer_address: 'Calle Mayor 1, Madrid',
    lines: [{ description: 'Obra de la cocina central', quantity: '1', unit_price: BASE, tax_rate: '21' }],
  });
  await context.close();
});

test.afterAll(() => cleanInvoices());

/** Each figure on view that is not whole on one line inside its card, with how many lines it takes and how far it
 *  goes past the room its card leaves it. */
function brokenFigures(page: Page): Promise<string[]> {
  return shown(page)
    .locator('.ep-stat-card__value')
    .evaluateAll((values) =>
      values.flatMap((value) => {
        const range = document.createRange();
        range.selectNodeContents(value);
        const lines = new Set([...range.getClientRects()].filter((rect) => rect.width > 0.5).map((rect) => Math.round(rect.top))).size;
        const past = Math.ceil(range.getBoundingClientRect().right - value.getBoundingClientRect().right);
        const text = value.textContent?.replace(/\s/g, ' ').trim() ?? '';
        return lines > 1 || past > 0 ? [`«${text}»: ${lines} lines, ${Math.max(past, 0)} px past its card`] : [];
      }),
    );
}

/** The figures of the page on view, in the machine's font and then in Roboto, each whole on one line. */
async function figuresWhole(page: Page, where: string): Promise<void> {
  await settled(page);
  expect.soft(await brokenFigures(page), `${where}, the machine's font`).toEqual([]);
  expect(await inRoboto(page), 'Roboto loaded').toBe(true);
  await settled(page);
  expect.soft(await brokenFigures(page), `${where}, Roboto`).toEqual([]);
}

test('INVOICE-F45: a month of more than a million reads every figure of the report whole on one line', async ({ browser }) => {
  for (const size of FOUR_SIZES) {
    const { context, page } = await signedInSpanish(browser, size, '/invoice/revenue');
    try {
      await saveSessionForTheSweep(context);
      const report = shown(page);
      const revenue = await api<{ base: number; pending_amount: number }>(context, A, 'GET', '/invoice/revenue?period=this_month');
      expect(revenue.data.base).toBeGreaterThanOrEqual(BASE);
      await expect(report.getByTestId('invoice-revenue-revenue').locator('.ep-stat-card__value')).toHaveText(euros(revenue.data.base));
      await expect(report.getByTestId('invoice-revenue-pending').locator('.ep-stat-card__value')).toHaveText(euros(revenue.data.pending_amount));
      await figuresWhole(page, `report ${size.label}`);
      expect(await horizontalOverflow(page), `report ${size.label}`).toBe(0);
      await capture(page, `APP-INVOICE-F45-large-figures-${size.label}`);
      if (size === PHONE) {
        await interfaceSize(page, LARGEST_INTERFACE);
        await figuresWhole(page, `report ${size.label} at ${LARGEST_INTERFACE} %`);
        await capture(page, `APP-INVOICE-F45-large-figures-${size.label}-${LARGEST_INTERFACE}`);
      }
    } finally {
      await context.close();
    }
  }
});

// Both panels of the month: the large one, and the small one, whose card takes half the row on a phone.
test('INVOICE-F44: the month’s revenue of more than a million reads whole on one line on the Home', async ({ browser }) => {
  const board = { key: HOME_BOARD, panels: ['invoice.revenue_small', 'invoice.revenue'] };
  for (const size of FOUR_SIZES) {
    const { context, page } = await spanishOnTheHome(browser, size, boardShown, { board, sweep: false });
    try {
      for (const panel of board.panels) {
        await expect(boardValue(page, panel)).toHaveText(/^\d{1,3}(\.\d{3}){2,},\d{2}\s€$/);
      }
      await boardWidget(page, 'invoice.revenue_small').scrollIntoViewIfNeeded();
      await figuresWhole(page, `Home ${size.label}`);
      expect(await horizontalOverflow(page), `Home ${size.label}`).toBe(0);
      await capture(page, `APP-INVOICE-F44-large-figures-${size.label}`);
    } finally {
      await context.close();
    }
  }
});
