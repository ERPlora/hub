// Quotes written on their sheet, in Chrome and in the three sizes (apps/invoice/WORKBOOK.md): INVOICE-F36, «+» in
// Quotes opens the sheet of a new quote; the customer comes from Customers with their tax details, «Attention of» is
// written, the table gets a section, two items and a note, a titled text goes above the table and an annex under the
// totals, a row moves with its «⋮» and another with the keyboard, and the totals add up while typing; saved, it is a
// draft with its number. INVOICE-F33, its PDF downloads under its name; INVOICE-F30, it is accepted and the sheet no
// longer changes; INVOICE-F35, it becomes its invoice, whose page opens. INVOICE-F32, the numbering's prefix, and
// INVOICE-F37 and F29, a draft marked as sent and then changed, and leaving with unsaved changes asks first. The quote
// numbering goes back as it was and what the run makes is deleted.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { cleanUp as cleanCards, createCard, pickCustomer } from './customer-helpers';
import { A, api, capture, horizontalOverflow, login, psql, shown } from './helpers';
import { a4, cleanInvoices, convertQuote, readyToInvoice } from './invoice-helpers';
import { stamp } from './sale-helpers';
import { compactBar, pressBarAction } from './topbar';

const RUN = stamp();
const COMPANY = `e2e Hoja ${RUN}`;
const PREFIX = `E2E${RUN}`.slice(0, 20);
const SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '1024', width: 1024, height: 768 },
  { label: '1440', width: 1440, height: 900 },
] as const;

interface Numbering {
  prefix: string;
  format: string;
  next_number: string;
}

let before: Numbering | undefined;
let card: { id: string; name: string } | undefined;

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  before = (await api<Numbering>(context, A, 'GET', '/invoice/quote_numbering')).data;
  expect((await api(context, A, 'POST', '/invoice/quote_numbering', { prefix: PREFIX, format: before.format })).status).toBe(200);
  card = await createCard(context, { name: COMPANY, tax_id: 'B12345674', address: 'Calle Luna 3', postal_code: '28013', city: 'Madrid' });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const made = `select id from invoice_quote where customer_name like 'e2e Hoja ${RUN}%'`;
  psql(
    [`delete from invoice_invoiceemail where quote_id in (${made})`, `delete from invoice_quoteline where quote_id in (${made})`, `delete from invoice_quote where id in (${made})`].join('; '),
  );
  cleanInvoices();
  cleanCards();
  if (!before) return;
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/invoice/quotes');
  expect((await api(context, A, 'POST', '/invoice/quote_numbering', { prefix: before.prefix, format: before.format })).status).toBe(200);
  await context.close();
});

/** Picks `option` in the «⋮» or «+» menu that `opener` opens: a popover, or a sheet from the bottom on a phone. */
async function pick(page: Page, opener: Locator, menu: string, option: string): Promise<void> {
  await opener.click();
  const item = page.locator(`[data-testid=${menu}-${option}]`).last();
  await expect(item).toBeVisible();
  await item.click();
  await expect(item).toBeHidden();
}

async function confirmAnswer(page: Page, question: string): Promise<void> {
  const confirm = page.locator('ion-modal').filter({ hasText: question }).last();
  await expect(confirm).toBeVisible();
  await confirm.locator('.ep-form-modal__submit').click();
  await expect(confirm).toBeHidden();
}

/** The sheet of a new quote for the run's company, with a section, two items, a note, a titled text and an annex. */
async function writeSheet(page: Page, customer: string): Promise<Locator> {
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=sheet-heading]')).toHaveText('Quote');
  await pickCustomer(page, sheet, card!);
  await sheet.locator('[data-testid=sheet-customer-name]').fill(customer);
  await expect(sheet.locator('[data-testid=sheet-customer-details]')).toContainText('B12345674');
  await sheet.locator('[data-testid=sheet-contact]').fill('Coral Verde');
  // The section goes on top with its «⋮»: it groups the items under it.
  await sheet.locator('[data-testid=sheet-add-section]').click();
  await sheet.locator('[data-testid=sheet-row-2-description]').fill('Migration of the shop');
  await pick(page, sheet.locator('[data-testid=sheet-row-2-more]'), 'sheet-row-2-menu', 'up');
  await sheet.locator('[data-testid=sheet-row-1-description]').fill('Analysis of the copy');
  await sheet.locator('[data-testid=sheet-row-1-qty]').fill('4');
  await sheet.locator('[data-testid=sheet-row-1-price]').fill('45');
  await sheet.locator('[data-testid=sheet-add-item]').click();
  await sheet.locator('[data-testid=sheet-row-3-description]').fill('Server set-up');
  await sheet.locator('[data-testid=sheet-row-3-qty]').fill('2');
  await sheet.locator('[data-testid=sheet-row-3-price]').fill('90');
  await sheet.locator('[data-testid=sheet-add-note]').click();
  await sheet.locator('[data-testid=sheet-row-4-description]').fill('Root access needed');
  // The note goes above the second item with the keyboard: Space, ↑, Space.
  const handle = sheet.locator('[data-testid=sheet-row-4-handle]');
  await handle.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await expect(sheet.locator('.sheet-row:not(.sheet-row--head)')).toHaveClass([/--section/, /--item/, /--note/, /--item/]);
  // A titled text above the table and an annex under the totals.
  await pick(page, sheet.locator('[data-testid=sheet-insert-before-start]'), 'sheet-insert-before-start-menu', 'text');
  await sheet.locator('[data-testid=sheet-block-2-title]').fill('Object');
  await sheet.locator('[data-testid=sheet-block-2-body]').fill('Move the online shop to the new server.');
  await pick(page, sheet.locator('[data-testid=sheet-insert-after-start]'), 'sheet-insert-after-start-menu', 'annex');
  await sheet.locator('[data-testid=sheet-block-3-title]').fill('Annex: security review');
  await sheet.locator('[data-testid=sheet-block-3-body]').fill('- Passwords changed\n- Admin users cleaned');
  await expect(sheet.locator('[data-testid=sheet-block-3-break]')).toHaveText('Page break');
  // 4 × 45 + 2 × 90 = 360.00 in the section; 21 % VAT: 75.60; total 435.60.
  await expect(sheet.locator('[data-testid=sheet-subtotal-2]')).toContainText(/360[.,]00/);
  await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText(/435[.,]60/);
  return sheet;
}

for (const size of SIZES) {
  test(`INVOICE-F36, F33, F30 and F35 at ${size.label}: a quote written on its sheet, saved, printed, accepted and invoiced`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');
    await shown(page).locator('[data-testid=quote-list-add]').click();
    await page.waitForURL(/\/invoice\/quotes\/new$/);
    const sheet = await writeSheet(page, `${COMPANY} ${size.label}`);
    expect(await horizontalOverflow(page), 'the sheet fits the screen').toBeLessThanOrEqual(0);
    await capture(page, `APP-INVOICE-F36-${size.label}`, { fullPage: true });

    // Saved: a draft with its number, on its own page.
    if (compactBar(page)) await expect(shown(page).locator('[data-testid=quote-sheet-foot-total]')).toContainText(/435[.,]60/);
    await shown(page).locator('[data-testid=quote-sheet-save]').click();
    await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}$/);
    await expect(shown(page).locator('[data-testid=quote-sheet-status]')).toHaveText('Draft');
    const number = (await shown(page).locator('[data-testid=sheet-number]').innerText()).trim();
    expect(number).toMatch(new RegExp(`^${PREFIX}-`));
    const id = page.url().split('/').at(-1) ?? '';
    const saved = (await api<{ status: string; blocks: { kind: string }[]; lines: { kind: string }[]; customer_contact: string }>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${id}`)).data;
    expect(saved.status).toBe('draft');
    expect(saved.customer_contact).toBe('Coral Verde');
    expect(saved.lines.map((line) => line.kind)).toEqual(['section', 'item', 'note', 'item']);
    expect(saved.blocks.map((block) => block.kind)).toEqual(['text', 'lines', 'annex']);

    // INVOICE-F33: its PDF, under its name.
    const download = page.waitForEvent('download');
    await pressBarAction(page, 'quote-sheet-pdf');
    expect((await download).suggestedFilename()).toBe(`${number}.pdf`);

    // INVOICE-F30: accepted, it is the A4 the server prints of it, its PDF's, fitting the screen.
    await pressBarAction(page, 'quote-sheet-accept');
    await confirmAnswer(page, `Mark ${number} as accepted?`);
    await expect(shown(page).locator('[data-testid=quote-sheet-status]')).toHaveText('Accepted');
    await expect(shown(page).locator('[data-testid=quote-sheet-answered]')).toContainText('Accepted on');
    await expect(sheet.locator('[data-testid=sheet-customer-name]')).toHaveCount(0);
    const itsA4 = a4(page, 'quote-sheet-document');
    await expect(itsA4).toContainText(number);
    await expect(itsA4.locator('tr.subtotal')).toContainText(/360[.,]00/);
    await expect(itsA4.locator('.summary .grand')).toContainText(/435[.,]60/);
    expect(await horizontalOverflow(page), 'the A4 fits the screen').toBeLessThanOrEqual(0);
    await capture(page, `APP-INVOICE-F30-${size.label}`, { fullPage: true });

    // INVOICE-F35: the sheet of its invoice, with its blocks, fitting the screen; then the invoice.
    await convertQuote(page, 'B12345674', async (invoiceSheet) => {
      await expect(invoiceSheet.locator('[data-testid=sheet-row-2]')).toContainText('Analysis of the copy');
      expect(await horizontalOverflow(page), 'the sheet of its invoice fits the screen').toBeLessThanOrEqual(0);
      await capture(page, `APP-INVOICE-F35-${size.label}`, { fullPage: true });
    });
    await expect(shown(page).locator('[data-testid=invoice-document-quote-link]')).toHaveText(number);
  });
}

/** The paper's background and text as luminances (0 dark … 1 light) and their contrast ratio, as WCAG counts them. */
async function paperColours(page: Page): Promise<{ background: number; text: number; ratio: number }> {
  return shown(page)
    .locator('[data-testid=quote-sheet-paper]')
    .evaluate((paper) => {
      const luminance = (css: string): number => {
        const probe = document.createElement('span');
        probe.style.color = css;
        document.body.append(probe);
        const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
        probe.remove();
        const channel = (value: number) => (value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      };
      const style = getComputedStyle(paper);
      const background = luminance(style.backgroundColor);
      const text = luminance(style.color);
      return { background, text, ratio: (Math.max(background, text) + 0.05) / (Math.min(background, text) + 0.05) };
    });
}

interface Surfaces {
  content: string;
  card: string;
  canvas: string;
  rule: string;
  paper: { top: string; topColour: string; side: string; shadow: string };
}

/** The colour the sheet page's content is painted on, the shell's card and canvas tokens, and the paper's edges. */
async function sheetSurfaces(page: Page): Promise<Surfaces> {
  return shown(page)
    .locator('ion-content')
    .evaluate((content) => {
      const resolve = (token: string): string => {
        const probe = document.createElement('span');
        probe.style.backgroundColor = `var(${token})`;
        document.body.append(probe);
        const colour = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return colour;
      };
      const paper = getComputedStyle(content.querySelector('[data-testid=quote-sheet-paper]')!);
      return {
        content: getComputedStyle(content.shadowRoot!.querySelector('[part=background]')!).backgroundColor,
        card: resolve('--ion-card-background'),
        canvas: resolve('--ion-background-color'),
        rule: resolve('--ion-border-color'),
        paper: { top: paper.borderTopWidth, topColour: paper.borderTopColor, side: paper.borderLeftWidth, shadow: paper.boxShadow },
      };
    });
}

test('INVOICE-F36: the sheet follows the theme, light and dark, in the three sizes, its text readable on its paper', async ({ page }) => {
  await login(page, A, '/invoice/quotes');
  const made = await api<{ id: string }>(page.context(), A, 'POST', '/invoice/quotes', {
    customer_name: `${COMPANY} theme`,
    customer_contact: 'Coral Verde',
    notes: 'Thank you',
    blocks: [{ kind: 'text', title: 'Object', body: 'Move the online shop.' }, { kind: 'lines' }, { kind: 'annex', title: 'Annex', body: '- Passwords changed' }],
    lines: [
      { kind: 'section', description: 'Migration' },
      { description: 'Analysis', quantity: '4', unit_price: 4500, tax_rate: '21' },
      { kind: 'note', description: 'Root access needed' },
    ],
  });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  await page.goto(`${A}/invoice/quotes/${made.data.id}`);
  await expect(shown(page).locator('[data-testid=quote-sheet-status]')).toHaveText('Draft');
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const size of SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await expect(page.locator('html')).toHaveClass(scheme === 'dark' ? /ion-palette-dark/ : /^(?!.*ion-palette-dark)/);
      const colours = await paperColours(page);
      if (scheme === 'dark') expect(colours.background, `a dark paper at ${size.label}`).toBeLessThan(0.1);
      else expect(colours.background, `a light paper at ${size.label}`).toBeGreaterThan(0.8);
      expect(colours.ratio, `its text readable at ${size.label} in ${scheme}`).toBeGreaterThanOrEqual(7);
      // The sheet sits on the shell's content card, like any other screen; the paper on it is edged by a thin rule,
      // only above and below on a phone, where it runs from edge to edge of the card.
      const surfaces = await sheetSurfaces(page);
      expect(surfaces.content, `the shell's content card at ${size.label} in ${scheme}`).toBe(surfaces.card);
      expect(surfaces.content, `a card that stands out from the canvas at ${size.label} in ${scheme}`).not.toBe(surfaces.canvas);
      expect([surfaces.paper.top, surfaces.paper.topColour], `the paper's rule at ${size.label} in ${scheme}`).toEqual(['1px', surfaces.rule]);
      if (size.width < 768) expect(surfaces.paper.side, `no side rule on a phone in ${scheme}`).toBe('0px');
      else expect([surfaces.paper.side, surfaces.paper.shadow === 'none'], `the paper's edges at ${size.label} in ${scheme}`).toEqual(['1px', false]);
      await capture(page, `APP-INVOICE-F36-${scheme}-${size.label}`);
      // The table, its totals and the annex, at the foot of the sheet.
      await shown(page).locator('ion-content').evaluate((content) => (content as HTMLElement & { scrollToBottom: (ms: number) => Promise<void> }).scrollToBottom(0));
      await capture(page, `APP-INVOICE-F36-${scheme}-${size.label}-foot`);
      await shown(page).locator('ion-content').evaluate((content) => (content as HTMLElement & { scrollToTop: (ms: number) => Promise<void> }).scrollToTop(0));
    }
  }
});

test('INVOICE-F37 and F29: a draft marked as sent stays changeable; leaving with unsaved changes asks first', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  const made = await api<{ id: string; number: string }>(page.context(), A, 'POST', '/invoice/quotes', {
    customer_name: `${COMPANY} sent`,
    lines: [{ description: 'Hours of work', quantity: '2', unit_price: 4000, tax_rate: '21' }],
  });
  expect(made.status).toBe(201);
  await page.goto(`${A}/invoice/quotes/${made.data.id}`);
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=quote-sheet-status]')).toHaveText('Draft');
  await sheet.locator('[data-testid=quote-sheet-mark-sent]').click();
  await expect(sheet.locator('[data-testid=quote-sheet-status]')).toHaveText('Pending');
  await expect(sheet.locator('[data-testid=quote-sheet-mark-sent]')).toHaveCount(0);

  // INVOICE-F29: still changeable while pending.
  await sheet.locator('[data-testid=sheet-contact]').fill('Ana Pérez');
  await shown(page).locator('[data-testid=topbar-back]').click();
  const ask = page.locator('ion-modal').filter({ hasText: 'Discard the changes?' }).last();
  await expect(ask).toBeVisible();
  await ask.locator('.ep-form-modal__cancel').click();
  await expect(ask).toBeHidden();
  await sheet.locator('[data-testid=quote-sheet-save]').click();
  await expect.poll(async () => (await api<{ customer_contact: string }>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${made.data.id}`)).data.customer_contact).toBe('Ana Pérez');
});
