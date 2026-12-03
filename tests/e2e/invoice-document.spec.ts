// The page of an issued invoice is its A4 (INVOICE-F17, F18, F25, F26): the page the server prints for its PDF, framed
// as it is, in the three sizes. A long invoice in three sections with its VeriFactu QR: the QR on top, every row and
// subtotal of the PDF on the screen too, the PDF under its number, printing the device's way prints that very A4 with
// its margins and nothing of the screen, and «Send by email» opens its window. What it makes is deleted after.
// flow: INVOICE-F17, INVOICE-F18, INVOICE-F25, INVOICE-F26
import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { A, capture, horizontalOverflow, login, shown } from './helpers';
import { a4, a4PageMargin, cleanInvoices, countPrints, FLOW_VIEWPORTS, issueByHand, openDialog, openInvoice, readyToInvoice } from './invoice-helpers';
import { printersBackOn, printersOff } from './printing-helpers';
import { stamp } from './sale-helpers';
import { toasts } from './toast-helpers';
import { pressBarAction } from './topbar';

const RUN = stamp();
const CUSTOMER = `e2e Reformas Lema ${RUN}`;
const SECTIONS = ['Demolition', 'Plumbing', 'Finishes'];
let invoice: { id: string; number: string };
/** The printers that were on before the run (switched off for it: the device prints). */
let printersOn: string[] = [];

/** Three sections of six or seven items each, a note in the second: 19 items, every one at 10.00 € before VAT. */
function rows(): Record<string, unknown>[] {
  return SECTIONS.flatMap((section, s) => [
    { kind: 'section', description: section },
    ...Array.from({ length: s === 2 ? 7 : 6 }, (_, n) => ({ description: `${section} work ${n + 1}`, quantity: '1', unit_price: 1000, tax_rate: '21' })),
    ...(s === 1 ? [{ kind: 'note', description: 'Materials supplied by the customer.' }] : []),
  ]);
}

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  invoice = await issueByHand(context, { customer_name: CUSTOMER, customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3', lines: rows() });
  await context.close();
  printersOn = printersOff();
});

test.afterAll(() => {
  try {
    cleanInvoices();
  } finally {
    printersBackOn(printersOn);
  }
});

/** The words of every page of the PDF the button saves, one space between them. */
async function downloaded(page: Page): Promise<{ name: string; words: string }> {
  const download = page.waitForEvent('download');
  await pressBarAction(page, 'invoice-document-pdf');
  const file = await download;
  const pdf = await getDocument({ data: new Uint8Array(readFileSync((await file.path()) as string)) }).promise;
  const texts: string[] = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    texts.push(...items.map((item) => ('str' in item ? item.str : '')));
  }
  return { name: file.suggestedFilename(), words: texts.join(' ').replace(/\s+/g, ' ') };
}

for (const size of FLOW_VIEWPORTS) {
  test(`INVOICE-F17 at ${size.label}: the page is the A4, its QR on top, whole and never cut`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/invoices');
    await openInvoice(page, invoice);

    const sheet = a4(page);
    await expect(sheet.locator(':scope > :first-child')).toHaveClass('verifactu-qr');
    await expect(sheet.locator('.verifactu-qr')).toContainText('QR tributario:');
    await expect(sheet.locator('tr.section')).toHaveText(SECTIONS);
    await expect(sheet.locator('tr.subtotal')).toHaveCount(3);
    await expect(sheet.locator('.summary .grand')).toContainText('€229.90');
    await expect(shown(page).locator('[data-testid=invoice-verifactu]')).toBeVisible();
    // Shrunk to a narrow screen's width, all of it in sight: nothing goes past the screen's edge.
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    const stage = (await shown(page).locator('[data-testid=invoice-document]').boundingBox())!;
    expect(stage.x).toBeGreaterThanOrEqual(0);
    expect(stage.x + stage.width).toBeLessThanOrEqual(size.width + 0.5);
    await capture(page, `APP-INVOICE-F17-document-${size.label}`);
  });
}

test('INVOICE-F25: «Download PDF» saves the very A4 on screen, word for word', async ({ page }) => {
  await login(page, A, '/invoice/invoices');
  await openInvoice(page, invoice);

  const pdf = await downloaded(page);

  expect(pdf.name).toBe(`${invoice.number}.pdf`);
  const onScreen = (await a4(page).innerText()).split(/\s+/).filter(Boolean);
  const missing = [...new Set(onScreen)].filter((word) => !pdf.words.includes(word));
  expect(missing, 'every word of the A4 on screen is in the PDF').toEqual([]);
});

test('INVOICE-F18: with no printer taking it, «Print / PDF» prints that A4 on the device, with its own margins', async ({ page }) => {
  await login(page, A, '/invoice/invoices');
  await openInvoice(page, invoice);
  await expect(shown(page).locator('[data-testid=invoice-document-print]')).toBeEnabled();
  const prints = await countPrints(page);

  await shown(page).locator('[data-testid=invoice-document-print]').click();

  await expect.poll(prints).toEqual({ a4: 1, screen: 0 });
  expect(await a4PageMargin(page)).toBe('14mm');
  await expect(toasts(page)).toHaveCount(0);
});

test('INVOICE-F26: «Send by email» opens its window over the A4', async ({ page }) => {
  await login(page, A, '/invoice/invoices');
  await openInvoice(page, invoice);

  await pressBarAction(page, 'invoice-document-email');

  await expect(openDialog(page, 'invoice-email')).toBeVisible();
});
