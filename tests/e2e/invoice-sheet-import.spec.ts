// Bringing a quote the business already has in a PDF, a Word document or a spreadsheet onto the open sheet with the
// assistant (INVOICE-F41), in Chrome, through the stack's SaaS, its gateway and its e2e provider (README «El asistente»):
// the file attached in the panel reaches the model as its text, and the page's call proposes the document whole. The
// sheet looks its customer up in Customers and proposes the only card with their tax ID, with its address and the person
// it is for; its items wait by section with their notes, its texts above the table, under the totals and as an annex,
// none of it in the totals until accepted, and nothing is saved until «Save», which then keeps it as a draft without the
// blank item the new sheet started with. What still waits changes by talking. A customer no card is comes with the
// document's name alone. At three sizes.
// flow: INVOICE-F41, INVOICE-F40
import { writeFileSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { type AttachedFile, docxOf, SHEET_TYPE, WORD_TYPE, xlsxOf } from './assistant-fixtures';
import { ask, lastAnswer, panel } from './assistant-panel';
import { closePanel, openNewQuote, quoteSheet as sheet, SIZES, TOOL } from './invoice-sheet-proposals';
import { chats, panelSpec } from './provider-helpers';
import { cutFigures } from './sheet-figures';
import { deleteQuotes } from './invoice-helpers';
import { shown } from './page-on-view';
import { openAssistant } from './topbar';

const TAG = 'E2E Import';
const CARD = { name: `${TAG} Marta`, company_name: `${TAG} Bodas Mar SL`, tax_id: 'B99887766', address: 'Calle Falsa 1', postal_code: '36201', city: 'Vigo', country: 'ES' };

/** A one-page PDF whose text is `lines`, as another program prints a quote: made up, with no real data. */
function quotePdf(lines: string[]): Buffer {
  const text = lines.map((line, index) => `BT /F1 11 Tf 50 ${780 - index * 18} Td (${line}) Tj ET`).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const at = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

const QUOTE_PDF = {
  name: 'presupuesto-2026-017.pdf',
  mimeType: 'application/pdf',
  buffer: quotePdf(['PRESUPUESTO 2026-017', `Cliente: ${CARD.company_name}`, `NIF: B-99887766`, 'A la atencion de: Marta', 'Pintura del salon: 1 x 450,00 EUR']),
};
const FROM_THE_PDF = { customer: { name: `${TAG} Bodas Mar, S.L.`, tax_id: 'B-99887766', attention: 'Marta' }, rows: [{ description: 'Pintura del salón', price: 450 }] };

const proposedCustomer = (page: Page): Locator => sheet(page).locator('[data-testid=sheet-customer] .sheet-proposal');

const provider = panelSpec();
const forgetCards = () => {
  deleteQuotes(`select id from invoice_quote where customer_name like '${TAG}%'`);
  psql(`delete from customer_activity where customer_id in (select id from customer_customer where name like '${TAG}%'); delete from customer_customer where name like '${TAG}%'`);
};
test.beforeEach(forgetCards);
test.afterAll(forgetCards);

/** What the page's call answered the model in the last turn, as the model heard it. */
function heard(): { proposed: { customer?: Record<string, unknown>; rows?: unknown[]; block?: unknown }[]; changed?: unknown[]; sheet: { total_once_accepted: string } } {
  const [last] = chats(provider()).slice(-1);
  const messages = (last.body as { messages: { role: string; content: string }[] }).messages;
  return JSON.parse(messages.filter((message) => message.role === 'tool').at(-1)?.content ?? '{}');
}

/** A new quote at `size`, with the card of Customers its document is for, and what the page sends to save. */
async function newQuoteForACard(page: Page, size: { width: number; height: number }): Promise<string[]> {
  await page.setViewportSize(size);
  await openNewQuote(page);
  expect((await api(page.context(), A, 'POST', '/customer/customers', CARD)).status).toBe(201);
  const saves: string[] = [];
  page.on('request', (request) => request.method() !== 'GET' && request.url().includes('/api/invoice/') && saves.push(request.url()));
  return saves;
}

/** `file` attached with the person's words, then the model's `call` in the next message: the e2e's provider plays a call
 *  only from a message of its own, and the conversation, the file in it, goes with every later message. */
async function attachAndCall(page: Page, file: AttachedFile, words: string, call: Record<string, unknown>): Promise<void> {
  await openAssistant(page);
  await panel(page).locator('[data-testid="assistant-attach-input"]').setInputFiles(file);
  await expect(panel(page).locator('[data-testid="assistant-file"]')).toHaveText([file.name]);
  await ask(page, words);
  await ask(page, `E2E-ASK ${TOOL} ${JSON.stringify(call)}`);
  await expect(lastAnswer(page)).toHaveText(/^(Done\.|Hecho\.)$/);
}

for (const size of SIZES) {
  test(`a PDF attached on the open quote proposes its customer as the only card of Customers with its tax ID, at ${size.width}`, async ({ page }) => {
    const saves = await newQuoteForACard(page, size);
    await attachAndCall(page, QUOTE_PDF, 'rellena la hoja con este presupuesto', FROM_THE_PDF);
    expect(JSON.stringify(chats(provider()).map((seen) => seen.body))).toContain('PRESUPUESTO 2026-017');
    expect(heard().proposed.at(-1)?.customer).toMatchObject({ name: CARD.company_name, from_customers: true, tax_id: CARD.tax_id, attention: 'Marta' });

    await closePanel(page);
    await expect(proposedCustomer(page)).toContainText(CARD.company_name);
    await expect(proposedCustomer(page)).toContainText(CARD.tax_id);
    await expect(proposedCustomer(page)).toContainText('Calle Falsa 1, 36201 Vigo');
    await expect(proposedCustomer(page)).toContainText('Attention of: Marta');
    await proposedCustomer(page).scrollIntoViewIfNeeded();
    writeFileSync(test.info().outputPath(`proposed-${size.width}x${size.height}.png`), await capture(page, `INVOICE-F41-proposed-${size.width}x${size.height}`));

    await proposedCustomer(page).getByRole('button', { name: `Accept: ${CARD.company_name}` }).click();
    await expect(proposedCustomer(page)).toHaveCount(0);
    await expect(sheet(page).locator('[data-testid=sheet-customer-name]')).toHaveValue(CARD.company_name);
    await expect(sheet(page).locator('[data-testid=sheet-customer-details]')).toContainText(CARD.tax_id);
    await expect(sheet(page).locator('[data-testid=sheet-contact]')).toHaveValue('Marta');
    expect(saves).toEqual([]);
  });
}

test('a customer no card of Customers is comes with the document’s name alone', async ({ page }) => {
  await openNewQuote(page);
  await openAssistant(page);
  await ask(page, `E2E-ASK ${TOOL} ${JSON.stringify({ customer: { name: `${TAG} Nadie SL`, tax_id: 'B11223344', address: 'Rúa Nova 2' } })}`);
  await expect(lastAnswer(page)).toHaveText(/^(Done\.|Hecho\.)$/);
  expect(heard().proposed.at(-1)?.customer).toMatchObject({ name: `${TAG} Nadie SL`, from_customers: false });
  await closePanel(page);
  await expect(proposedCustomer(page)).toContainText(`${TAG} Nadie SL`);
  await expect(proposedCustomer(page)).not.toContainText('B11223344');
  await proposedCustomer(page).getByRole('button', { name: `Accept: ${TAG} Nadie SL` }).click();
  await expect(sheet(page).locator('[data-testid=sheet-customer-name]')).toHaveValue(`${TAG} Nadie SL`);
  await expect(sheet(page).locator('[data-testid=sheet-customer-details]')).toHaveCount(0);
  await saveSessionForTheSweep(page.context());
});

/** A whole quote as another program writes it, made up: its customer, two sections, a note, and texts around them. */
const DOCUMENT = {
  head: ['Cliente: E2E Import Bodas Mar SL', 'NIF: B-99887766', 'A la atencion de: Marta', 'Objeto: pagina web de la tienda'],
  items: [
    ['Desarrollo', '', ''],
    ['Hora de desarrollo', '10', '40,00'],
    ['Se factura por horas', '', ''],
    ['Alojamiento', '', ''],
    ['Servidor (meses)', '12', '15,00'],
  ],
  foot: ['Condiciones: validez de 30 dias, la mitad al aceptar', 'Nota final: gracias por su confianza', 'Anexo. Plano tecnico: inicio, tienda y contacto'],
};
const lines = (number: string) => [`PRESUPUESTO ${number}`, ...DOCUMENT.head, ...DOCUMENT.items.map((item) => item.filter(Boolean).join(' x ')), ...DOCUMENT.foot];

/** The quote in each format, each with the number that says the model read that file. */
const FORMATS: { format: string; number: string; file: AttachedFile; ask: string; size: { width: number; height: number } }[] = [
  { format: 'PDF', number: '2026-021', file: { name: 'presupuesto-2026-021.pdf', mimeType: 'application/pdf', buffer: quotePdf(lines('2026-021')) }, ask: 'rellena la hoja con este PDF', size: SIZES[0] },
  { format: 'Word', number: '2026-022', file: { name: 'presupuesto-2026-022.docx', mimeType: WORD_TYPE, buffer: Buffer.from(docxOf(lines('2026-022'))) }, ask: 'rellena la hoja con este presupuesto', size: SIZES[1] },
  {
    format: 'Excel',
    number: '2026-023',
    file: { name: 'presupuesto-2026-023.xlsx', mimeType: SHEET_TYPE, buffer: Buffer.from(xlsxOf('Presupuesto', [['PRESUPUESTO 2026-023'], ...DOCUMENT.head.map((line) => [line]), ['Concepto', 'Cantidad', 'Precio'], ...DOCUMENT.items, ...DOCUMENT.foot.map((line) => [line])])) },
    ask: 'pásame este presupuesto a la app',
    size: SIZES[2],
  },
];

/** What the model reads in the document and proposes in one call, as the tool's description asks. */
const FROM_THE_DOCUMENT = {
  customer: { name: `${TAG} Bodas Mar SL`, tax_id: 'B-99887766', attention: 'Marta' },
  rows: [
    { kind: 'section', description: 'Desarrollo' },
    { description: 'Hora de desarrollo', quantity: 10, price: 40 },
    { kind: 'note', description: 'Se factura por horas' },
    { kind: 'section', description: 'Alojamiento' },
    { description: 'Servidor (meses)', quantity: 12, price: 15 },
  ],
  blocks: [
    { title: 'Objeto', body: 'Página web de la tienda', place: 'before' },
    { title: 'Condiciones', body: 'Validez de 30 días, la mitad al aceptar' },
    { title: 'Nota final', body: 'Gracias por su confianza' },
    { kind: 'annex', title: 'Plano técnico', body: 'Inicio, tienda y contacto' },
  ],
};

const total = (page: Page): Locator => sheet(page).locator('[data-testid=sheet-totals-total]');
const proposals = (page: Page): Locator => sheet(page).locator('.sheet-proposal');
const proposedRows = (page: Page): Locator => sheet(page).locator('[data-testid=sheet-proposal-1]');

async function acceptAll(page: Page): Promise<void> {
  const accept = sheet(page).getByRole('button', { name: /^Accept: / });
  while ((await accept.count()) > 0) await accept.first().click();
  await expect(proposals(page)).toHaveCount(0);
}

for (const { format, number, file, ask: words, size } of FORMATS) {
  test(`a quote in ${format} attached on the open quote waits on the sheet whole, by sections, until accepted, at ${size.width}`, async ({ page }) => {
    const saves = await newQuoteForACard(page, size);
    await attachAndCall(page, file, words, FROM_THE_DOCUMENT);
    expect(JSON.stringify(chats(provider()).map((seen) => seen.body))).toContain(`PRESUPUESTO ${number}`);
    expect(heard().proposed.map((said) => Object.keys(said).filter((key) => key !== 'where')[0])).toEqual(['rows', 'block', 'block', 'block', 'block', 'customer']);
    expect(heard().sheet.total_once_accepted).toMatch(/701[.,]80/);

    await closePanel(page);
    await expect(proposedRows(page).locator('.sheet-row')).toHaveText([/Desarrollo/, /Hora de desarrollo/, /Se factura por horas/, /Alojamiento/, /Servidor \(meses\)/]);
    for (const title of ['Objeto', 'Condiciones', 'Nota final', 'Plano técnico']) await expect(proposals(page).filter({ hasText: title })).toHaveCount(1);
    await expect(sheet(page).locator('[data-testid=sheet-customer] .sheet-proposal')).toContainText(CARD.tax_id);
    await expect(total(page)).not.toContainText(/701[.,]80/);
    expect(await cutFigures(sheet(page))).toEqual([]);
    await proposedRows(page).scrollIntoViewIfNeeded();
    await untilStill(page, 'the imported quote');
    writeFileSync(test.info().outputPath(`imported-${format}-${size.width}x${size.height}.png`), await capture(page, `INVOICE-F41-imported-${format}-${size.width}x${size.height}`));

    await acceptAll(page);
    await expect(total(page)).toContainText(/701[.,]80/);
    await expect(sheet(page).locator('[data-testid=sheet-customer-name]')).toHaveValue(CARD.company_name);
    expect(await cutFigures(sheet(page))).toEqual([]);
    expect(saves).toEqual([]);

    const created = page.waitForResponse((response) => response.url().endsWith('/api/invoice/quotes') && response.request().method() === 'POST');
    await shown(page).locator('[data-testid=quote-sheet-save]').click();
    const answer = await created;
    expect(answer.ok(), await answer.text()).toBe(true);
    const sent = (answer.request().postDataJSON() as { lines: { description: string }[] }).lines.map((line) => line.description);
    expect(sent).toEqual(['Desarrollo', 'Hora de desarrollo', 'Se factura por horas', 'Alojamiento', 'Servidor (meses)']);
    await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}$/);
    await expect(shown(page).locator('[data-testid=quote-sheet-status]')).toHaveText('Draft');
    await expect(shown(page).locator('[data-testid=quote-sheet-failure]')).toHaveCount(0);
    await expect(total(page)).toContainText(/701[.,]80/);
    await untilStill(page, 'the saved quote');
    writeFileSync(test.info().outputPath(`saved-${format}-${size.width}x${size.height}.png`), await capture(page, `INVOICE-F41-saved-${format}-${size.width}x${size.height}`));
  });
}

test('what still waits after an import changes by talking: the closing note goes and the hourly price rises', async ({ page }) => {
  await openNewQuote(page);
  await attachAndCall(page, FORMATS[0].file, FORMATS[0].ask, FROM_THE_DOCUMENT);
  await ask(page, 'quita la nota del final y sube el precio por hora a 45 €');
  await ask(page, `E2E-ASK ${TOOL} ${JSON.stringify({ change: [{ block: 'Nota final', remove: true }, { row: 'Hora de desarrollo', price: 45 }] })}`);
  await expect(lastAnswer(page)).toHaveText(/^(Done\.|Hecho\.)$/);
  expect(heard().changed).toEqual([
    { changed: 'block «Nota final»', removed: true },
    { changed: 'row «Hora de desarrollo»', row: expect.objectContaining({ description: 'Hora de desarrollo', amount: expect.stringMatching(/450[.,]00/) }) },
  ]);
  expect(heard().sheet.total_once_accepted).toMatch(/762[.,]30/);

  await closePanel(page);
  await expect(proposals(page).filter({ hasText: 'Nota final' })).toHaveCount(0);
  await expect(proposedRows(page).locator('.sheet-row').nth(1).locator('.sheet-row__price')).toHaveText(/45[.,]00/);
  await expect(proposedRows(page).locator('.sheet-row').nth(1).locator('.sheet-row__amount')).toHaveText(/450[.,]00/);
  await acceptAll(page);
  await expect(total(page)).toContainText(/762[.,]30/);
  await expect(sheet(page)).not.toContainText('Gracias por su confianza');
});

