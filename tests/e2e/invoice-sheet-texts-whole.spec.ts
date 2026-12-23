// The sheet of a quote and the sheet of the invoice that «Convert into invoice» opens show every text written on them
// whole, as their PDF prints it: an item's description, a section's title, a note, a free block and the footnote longer
// than a line grow with their text at a computer's, a tablet's and a phone's size, also when the saved quote is opened
// again, and a row typed on a new sheet grows as it is written. Measured with the sweep of texts cut (text-cut.ts), the
// whole paper being what must read whole, so a field of the sheet that hides part of what it holds fails.
// flow: INVOICE-F36, INVOICE-F28, INVOICE-F35
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, readyToInvoice } from './invoice-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { cutTexts } from './text-cut';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

const CUSTOMER = `e2e Hoja textos ${stamp()}`;
const ITEM = 'Implantación del nuevo circuito de facturación electrónica, con la configuración de las series y la formación del equipo de administración';
const SECTION = 'Migración de la tienda en línea, de su catálogo de productos y de los pedidos de los últimos tres años al nuevo servidor del cliente';
const NOTE = 'El acceso de administrador al servidor actual lo facilita el cliente antes de empezar, junto con las copias de seguridad de la base de datos';
const FOOTNOTE = [
  'Validez de la oferta: treinta días desde su fecha.',
  'Los precios no incluyen los desplazamientos fuera de la Comunidad de Madrid, que se facturan aparte según el kilometraje real, ni el material que pida el cliente durante la obra.',
].join('\n');
const SCOPE = ['- Alojamiento del servidor', '- Cambios de diseño fuera de lo acordado', '- Formación de personas que se incorporen después'].join('\n');
const QUOTE = {
  customer_name: CUSTOMER,
  notes: FOOTNOTE,
  blocks: [{ kind: 'text', title: 'No incluye', body: SCOPE }, { kind: 'lines' }],
  lines: [
    { kind: 'section', description: SECTION },
    { description: ITEM, quantity: '12', unit_price: 6500, tax_rate: '21' },
    { kind: 'note', description: NOTE },
  ],
};

let draft: { id: string };
let accepted: { id: string };

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const made = async () => {
    const res = await api<{ id: string }>(context, A, 'POST', '/invoice/quotes', QUOTE);
    expect(res.status, JSON.stringify(res.data)).toBe(201);
    return res.data;
  };
  draft = await made();
  accepted = await made();
  expect((await api(context, A, 'POST', '/invoice/quotes/accept', { quote_id: accepted.id })).status).toBe(200);
  await context.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
});

/** The paper of the sheet on view, as a selector the sweep reads in the page. */
const paperOn = (testid: string): string => `.ion-page:not(.ion-page-hidden) [data-testid=${testid}]`;

/** The rows of the paper `testid` whose «⋮» lies over their own text field, which it hides there. */
function moreOverText(page: Page, testid: string): Promise<string[]> {
  return page.locator(`${paperOn(testid)} .sheet-row`).evaluateAll((rows) =>
    rows.flatMap((row) => {
      const more = row.querySelector('[data-testid$="-more"]')?.getBoundingClientRect();
      const field = row.querySelector('textarea')?.getBoundingClientRect();
      if (!more || !field) return [];
      const apart = more.left >= field.right || more.right <= field.left || more.top >= field.bottom || more.bottom <= field.top;
      return apart ? [] : [`«⋮» over the text of ${row.getAttribute('data-testid')}`];
    }),
  );
}

/** What the paper `testid` does not show whole: a text cut by its box, or a row's text under its «⋮». */
async function unreadable(page: Page, testid: string): Promise<string[]> {
  const cuts = await cutTexts(page, paperOn(testid), paperOn(testid));
  return [...cuts.map((cut) => `${cut.kind} ${cut.box} «${cut.text}»`), ...(await moreOverText(page, testid))];
}

/** Every text of the paper `testid` reads whole at each size. */
async function wholeAtEachSize(page: Page, testid: string): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect
      .poll(() => unreadable(page, testid), { message: `every text of the sheet whole at ${size.width}x${size.height}`, timeout: 5_000 })
      .toEqual([]);
  }
}

test('INVOICE-F36: a saved quote opened again shows its long description, section, note, block and footnote whole at the three sizes', async ({ page }) => {
  await page.setViewportSize(SIZES[0]);
  await login(page, A, `/invoice/quotes/${draft.id}`);
  const paper = shown(page).locator('[data-testid=quote-sheet-paper]');
  await expect(paper.locator('.sheet-row--item textarea')).toHaveValue(ITEM);
  await expect(paper.locator('[data-testid=sheet-footnote]')).toHaveValue(FOOTNOTE);
  await wholeAtEachSize(page, 'quote-sheet-paper');
});

test('INVOICE-F36: a row typed on a new sheet grows with its text as it is written', async ({ page }) => {
  await page.setViewportSize(SIZES[0]);
  await login(page, A, '/invoice/quotes/new');
  const paper = shown(page).locator('[data-testid=quote-sheet-paper]');
  await paper.locator('.sheet-row--item textarea').first().fill(ITEM);
  await paper.locator('[data-testid=sheet-add-note]').click();
  await paper.locator('.sheet-row--note textarea').last().fill(NOTE);
  await wholeAtEachSize(page, 'quote-sheet-paper');
});

test('INVOICE-F35: the sheet of the invoice of an accepted quote shows the same long texts whole at the three sizes', async ({ page }) => {
  await page.setViewportSize(SIZES[0]);
  await login(page, A, `/invoice/quotes/${accepted.id}/invoice`);
  const paper = shown(page).locator('[data-testid=invoice-sheet-paper]');
  await expect(paper.locator('.sheet-row--item textarea')).toHaveValue(ITEM);
  await expect(paper.locator('[data-testid=sheet-footnote]')).toHaveValue(FOOTNOTE);
  await wholeAtEachSize(page, 'invoice-sheet-paper');
});
