// The sheets of Invoicing at every width, in Spanish and in Chrome: their button («Guardar», «Convertir en factura»,
// «Emitir factura») is always in sight, once, in the bar or at the foot beside the total, never inside «⋮». On a tablet
// held upright a saved draft leaves its title no room beside its actions and the bar folds them into «⋮», where every
// row says its name; the template chosen and «Guardar como modelo» are rows of it, and what they open comes up whole.
// What the run makes is deleted.
// flow: INVOICE-F36, INVOICE-F38, INVOICE-F39, INVOICE-F35
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, openDialog, readyToInvoice } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { measureInOneFont } from './text-cut';
import { compactBar, pressBarAction, topbar, topbarMore, topbarMoreMenu } from './topbar';

const RUN = stamp();
const CUSTOMER = `e2e Guardar ${RUN}`;
const TEMPLATE = `e2e Plantilla ${RUN}`;
const PHONE = { width: 390, height: 844 };
const UPRIGHT = { width: 820, height: 1180 };
const SIZES = [PHONE, UPRIGHT, { width: 834, height: 1112 }, { width: 900, height: 1200 }, { width: 1440, height: 900 }];

let draft: string;
let accepted: string;

test.beforeAll(async ({ browser }) => {
  const hub = await readyToInvoice(browser);
  const made = async (): Promise<string> => {
    const line = { description: 'Horas', quantity: '2', unit_price: 4500, tax_rate: '21' };
    const res = await api<{ id: string }>(hub, A, 'POST', '/invoice/quotes', { customer_name: CUSTOMER, lines: [line] });
    expect(res.status, JSON.stringify(res.data)).toBe(201);
    return res.data.id;
  };
  draft = await made();
  accepted = await made();
  expect((await api(hub, A, 'POST', '/invoice/quotes/accept', { quote_id: accepted })).status).toBe(200);
  const template = await api(hub, A, 'POST', '/invoice/templates', { name: TEMPLATE, color: '#225588' });
  expect(template.status, JSON.stringify(template.data)).toBe(201);
  await hub.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
  psql(`delete from invoice_documenttemplate where name = '${TEMPLATE}'`);
});

let context: BrowserContext;
test.afterEach(async () => {
  await context?.close();
});

const tid = (page: Page, id: string): Locator => shown(page).locator(`[data-testid=${id}]`);

/** The sheet at `path` in Spanish, drawn in the tablets' font: whether the title leaves the bar room for its actions
 *  depends on the font, and another machine's folded them where the tablet does not, or the other way round. */
async function sheetAt(browser: Browser, size: { width: number; height: number }, path: string): Promise<{ context: BrowserContext; page: Page }> {
  const signed = await signedInSpanish(browser, size, path);
  await measureInOneFont(signed.context);
  await signed.page.reload();
  return signed;
}

/** The button `id` of the sheet is whole on the screen, once; at the foot exactly when the bar holds «⋮». */
async function inSight(page: Page, id: string, label: string): Promise<void> {
  await untilStill(page, label);
  await expect(tid(page, id), `${label}: the button`).toHaveCount(1);
  await expect(tid(page, id), `${label}: the button in sight`).toBeInViewport({ ratio: 1 });
  const atTheFoot = await shown(page).locator(`.sheet-foot [data-testid=${id}]`).count();
  expect(atTheFoot, `${label}: at the foot when the bar folds`).toBe((await topbarMore(page).isVisible()) ? 1 : 0);
  expect(await horizontalOverflow(page), `${label}: no sideways scroll`).toBeLessThanOrEqual(0);
}

/** The rows of «⋮», all of them with their name, none of them `button`; the menu is closed after. */
async function namedRows(page: Page, button: string, shot: string): Promise<void> {
  await topbarMore(page).click();
  const rows = topbarMoreMenu(page).locator('ion-button');
  await expect(rows.first()).toBeVisible();
  expect((await rows.allInnerTexts()).filter((words) => !words.trim()), 'rows of «⋮» with no name').toEqual([]);
  await expect(topbarMoreMenu(page).locator(`[data-testid=${button}], [data-testid=sheet-more]`)).toHaveCount(0);
  await capture(page, shot);
  await page.keyboard.press('Escape');
  await expect(topbarMoreMenu(page)).toHaveCount(0);
}

for (const size of SIZES) {
  test(`INVOICE-F36 at ${size.width}: a saved draft keeps «Guardar» in sight, and it saves what is changed (hub#4207)`, async ({ browser }) => {
    let page: Page;
    ({ context, page } = await sheetAt(browser, size, `/invoice/quotes/${draft}`));
    await saveSessionForTheSweep(context);
    await expect(tid(page, 'quote-sheet-paper')).toBeVisible();
    await inSight(page, 'quote-sheet-save', `a draft at ${size.width}`);
    if (size === UPRIGHT) {
      expect(await compactBar(page), 'the bar of a tablet, compact').toBe(false);
      await expect(topbarMore(page), 'the bar folds the actions of a draft').toBeVisible();
    }
    await capture(page, `invoice-quote-draft-${size.width}`);
    if (await topbarMore(page).isVisible()) await namedRows(page, 'quote-sheet-save', `invoice-quote-draft-more-${size.width}`);

    const price = `${size.width},5`;
    await tid(page, 'sheet-row-1-price').fill(price);
    const saved = page.waitForResponse((answer) => answer.url().endsWith('/api/invoice/quotes/update') && answer.ok());
    await tid(page, 'quote-sheet-save').click();
    await saved;
    await page.reload();
    await expect(tid(page, 'sheet-row-1-price')).toHaveValue(new RegExp(`^${size.width},50?$`));
  });

  test(`INVOICE-F35 and F38 at ${size.width}: «Convertir en factura» and «Emitir factura» are in sight too`, async ({ browser }) => {
    let page: Page;
    ({ context, page } = await sheetAt(browser, size, `/invoice/quotes/${accepted}`));
    await expect(tid(page, 'quote-sheet-document')).toBeVisible();
    await inSight(page, 'quote-sheet-convert', `an accepted quote at ${size.width}`);
    await capture(page, `invoice-quote-accepted-${size.width}`);
    await tid(page, 'quote-sheet-convert').click();
    await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}\/invoice$/);
    await expect(tid(page, 'invoice-sheet-paper')).toBeVisible();
    await inSight(page, 'invoice-sheet-issue', `the invoice of a quote at ${size.width}`);
    await capture(page, `invoice-of-quote-${size.width}`);
    if (await topbarMore(page).isVisible()) await namedRows(page, 'invoice-sheet-issue', `invoice-of-quote-more-${size.width}`);
  });
}

test('INVOICE-F39 at 820: from the bar’s «⋮», the templates come up from the bottom and «Guardar como modelo» opens its window', async ({ browser }) => {
  let page: Page;
  ({ context, page } = await sheetAt(browser, UPRIGHT, `/invoice/quotes/${draft}`));
  await expect(tid(page, 'quote-sheet-paper')).toBeVisible();
  await expect(topbarMore(page)).toBeVisible();
  await pressBarAction(page, 'sheet-template');
  const list = page.locator('ion-modal.sheet-menu:not(.overlay-hidden)');
  const option = list.locator('ion-item', { hasText: TEMPLATE });
  await expect(option).toBeInViewport({ ratio: 1 });
  await untilStill(page, 'the list of templates');
  await capture(page, 'invoice-quote-templates-820');
  await option.click();
  await expect(list).toHaveCount(0);
  await expect(tid(page, 'sheet-heading')).toHaveCSS('color', 'rgb(34, 85, 136)');
  await pressBarAction(page, 'sheet-template-keep');
  await expect(openDialog(page, 'invoice-template-form').locator('[data-testid=invoice-template-name]')).toBeVisible();
});

test('INVOICE-F36: turned sideways and back, «Guardar» goes to the bar and to the foot with the actions', async ({ browser }) => {
  let page: Page;
  ({ context, page } = await sheetAt(browser, UPRIGHT, `/invoice/quotes/${draft}`));
  await expect(tid(page, 'quote-sheet-paper')).toBeVisible();
  await inSight(page, 'quote-sheet-save', 'upright');
  await page.setViewportSize({ width: UPRIGHT.height, height: UPRIGHT.width });
  await expect(topbar(page).locator('[data-testid=quote-sheet-save]')).toBeVisible();
  await inSight(page, 'quote-sheet-save', 'sideways');
  await page.setViewportSize(UPRIGHT);
  await expect(shown(page).locator('.sheet-foot [data-testid=quote-sheet-save]')).toBeVisible();
  await inSight(page, 'quote-sheet-save', 'upright again');
});
