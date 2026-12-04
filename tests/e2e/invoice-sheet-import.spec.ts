// Bringing a quote the business already has in a PDF onto the open sheet with the assistant (INVOICE-F41), in Chrome,
// through the stack's SaaS, its gateway and its e2e provider (README «El asistente»): the PDF attached in the panel
// reaches the model as its text, and the page's call proposes its customer. The sheet looks them up in Customers and
// proposes the only card with their tax ID, with its address and the person it is for; accepted, the sheet names them,
// and nothing is saved until «Save». A customer no card is comes with the document's name alone. At three sizes.
// flow: INVOICE-F41, INVOICE-F40
import { writeFileSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { ask, lastAnswer, panel } from './assistant-panel';
import { A, api, capture, login, psql, saveSessionForTheSweep, shown, untilStill } from './helpers';
import { chats, panelSpec } from './provider-helpers';
import { openAssistant } from './topbar';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
];
const TOOL = 'invoice_sheet_propose';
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

const sheet = (page: Page): Locator => shown(page).locator('[data-testid=quote-sheet-paper]');
const proposedCustomer = (page: Page): Locator => sheet(page).locator('[data-testid=sheet-customer] .sheet-proposal');

const provider = panelSpec();
const forgetCards = () =>
  psql(`delete from customer_activity where customer_id in (select id from customer_customer where name like '${TAG}%'); delete from customer_customer where name like '${TAG}%'`);
test.beforeEach(forgetCards);
test.afterAll(forgetCards);

/** What the page's call answered the model in the last turn, as the model heard it. */
function heard(): { proposed: { customer?: Record<string, unknown> }[] } {
  const [last] = chats(provider()).slice(-1);
  const messages = (last.body as { messages: { role: string; content: string }[] }).messages;
  return JSON.parse(messages.filter((message) => message.role === 'tool').at(-1)?.content ?? '{}');
}

async function newQuote(page: Page): Promise<void> {
  await login(page, A, '/invoice/quotes/new');
  await expect(sheet(page)).toBeVisible();
  await untilStill(page, 'the new quote');
}

async function closePanel(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
  await untilStill(page, 'the sheet, the panel closed');
}

for (const size of SIZES) {
  test(`a PDF attached on the open quote proposes its customer as the only card of Customers with its tax ID, at ${size.width}`, async ({ page }) => {
    await page.setViewportSize(size);
    await newQuote(page);
    expect((await api(page.context(), A, 'POST', '/customer/customers', CARD)).status).toBe(201);
    const saves: string[] = [];
    page.on('request', (request) => request.method() !== 'GET' && request.url().includes('/api/invoice/') && saves.push(request.url()));

    await openAssistant(page);
    await panel(page).locator('[data-testid="assistant-attach-input"]').setInputFiles(QUOTE_PDF);
    await expect(panel(page).locator('[data-testid="assistant-file"]')).toHaveText([QUOTE_PDF.name]);
    // The e2e's provider plays a call only from a message of its own: the file goes with the person's words, and the
    // conversation, the file in it, with every later message.
    await ask(page, 'rellena la hoja con este presupuesto');
    await ask(page, `E2E-ASK ${TOOL} ${JSON.stringify(FROM_THE_PDF)}`);
    await expect(lastAnswer(page)).toHaveText(/^(Done\.|Hecho\.)$/);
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
  await newQuote(page);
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
