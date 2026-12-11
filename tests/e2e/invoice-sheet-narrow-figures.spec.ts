// The sheet of a quote and of a manual invoice with an item of four figures and one of seven: every price and amount of
// its table reads whole, none wider than its cell. On a phone the paper takes the width, and with the assistant's panel
// open beside the sheet at 768, 992 and 1024 px it is under 400 px wide; at a computer's and a tablet's size it keeps its
// columns. In Spanish too, typed as it is written there, and what the assistant proposes on a phone reads the same.
// flow: INVOICE-F36, INVOICE-F38, INVOICE-F40
import { writeFileSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { ask, panel } from './assistant-panel';
import { asks, call, playedTurn, says } from './played-turn';
import { cutFigures } from './sheet-figures';
import { openAssistant } from './topbar';

type Size = { width: number; height: number };
type Item = { description: string; quantity: string; price: string; amount: RegExp };

const PHONE: Size = { width: 375, height: 667 };
const SHEETS = [
  { name: 'quote', address: '/invoice/quotes/new', paper: 'quote-sheet-paper' },
  { name: 'manual invoice', address: '/invoice/invoices/new', paper: 'invoice-sheet-paper' },
] as const;
// The seven-figure price is written in the widest figure of a Mac's system letter, where figures differ in width: a
// cell that only fits narrower ones, like 1234567.89, cuts it there.
const ENGLISH: Item[] = [
  { description: 'Kitchen refit', quantity: '12.5', price: '1245.5', amount: /15,568\.75/ },
  { description: 'Façade', quantity: '1', price: '4444444.44', amount: /4,444,444\.44/ },
];
const SPANISH: Item[] = [
  { description: 'Reforma de cocina', quantity: '12,5', price: '1245,5', amount: /15\.568,75/ },
  { description: 'Fachada', quantity: '1', price: '4444444,44', amount: /4\.444\.444,44/ },
];

const paperOf = (page: Page, testid: string): Locator => shown(page).locator(`[data-testid=${testid}]`);

/** Writes `items` on the sheet's table, one row each, and waits for each amount. */
async function writeItems(paper: Locator, items: Item[]): Promise<void> {
  await expect(paper).toBeVisible();
  const rows = paper.locator('.sheet-row--item');
  for (const [index, item] of items.entries()) {
    if (index > 0) await paper.locator('[data-testid=sheet-add-item]').click();
    const row = rows.nth(index);
    await row.locator('[data-testid$=-description]').fill(item.description);
    await row.locator('[data-testid$=-qty]').fill(item.quantity);
    await row.locator('[data-testid$=-price]').fill(item.price);
    await expect(row.locator('.sheet-row__amount')).toHaveText(item.amount);
  }
}

/** A capture of the page as it is, kept with the test's results. */
async function keep(page: Page, name: string): Promise<void> {
  writeFileSync(test.info().outputPath(`${name}.png`), await capture(page, `INVOICE-F38-${name}`));
}

const CASES: { label: string; size: Size; panel: boolean }[] = [
  { label: 'on a phone', size: PHONE, panel: false },
  { label: 'with the panel open at 768', size: { width: 768, height: 1024 }, panel: true },
  { label: 'with the panel open at 992', size: { width: 992, height: 744 }, panel: true },
  { label: 'with the panel open at 1024', size: { width: 1024, height: 768 }, panel: true },
  { label: 'on a tablet', size: { width: 820, height: 1180 }, panel: false },
  { label: 'on a computer', size: { width: 1440, height: 900 }, panel: false },
];

for (const sheet of SHEETS) {
  for (const { label, size, panel: withPanel } of CASES) {
    test(`a ${sheet.name}'s prices and amounts of up to seven figures read whole ${label}`, async ({ page }) => {
      await page.setViewportSize(size);
      await login(page, A, sheet.address);
      const paper = paperOf(page, sheet.paper);
      await writeItems(paper, ENGLISH);
      if (withPanel) await openAssistant(page);
      await untilStill(page, `the ${sheet.name} ${label}`);
      expect(await cutFigures(paper)).toEqual([]);
      await paper.locator('.sheet-row--item').first().scrollIntoViewIfNeeded();
      await keep(page, `${sheet.name.replace(' ', '-')}-${size.width}x${size.height}${withPanel ? '-panel' : ''}`);
    });
  }
}

test('in Spanish on a phone, a quote’s prices and amounts typed as written there read whole', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, PHONE, '/invoice/quotes/new');
  try {
    const paper = paperOf(page, 'quote-sheet-paper');
    await writeItems(paper, SPANISH);
    await untilStill(page, 'the quote in Spanish');
    expect(await cutFigures(paper)).toEqual([]);
    await paper.locator('.sheet-row--item').first().scrollIntoViewIfNeeded();
    await keep(page, 'quote-es-375x667');
  } finally {
    await context.close();
  }
});

test('on a phone, an item of seven figures the assistant proposes reads whole', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const turn = playedTurn(page);
  await login(page, A, '/invoice/quotes/new');
  const paper = paperOf(page, 'quote-sheet-paper');
  await writeItems(paper, ENGLISH.slice(0, 1));
  await openAssistant(page);
  turn.script.push(
    asks(call('p1', 'invoice_sheet_propose', { rows: [{ description: 'Façade', quantity: 3, price: 1234567.89 }] })),
    says('I have proposed «Façade».'),
  );
  await ask(page, 'add the façade, 3 at 1234567.89');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
  const proposed = paper.locator('[data-testid=sheet-proposal-1]');
  await expect(proposed.locator('.sheet-row__amount')).toHaveText(/3,703,703\.67/);
  await untilStill(page, 'the proposed item');
  expect(await cutFigures(paper)).toEqual([]);
  await proposed.scrollIntoViewIfNeeded();
  await keep(page, 'quote-proposed-375x667');
});
