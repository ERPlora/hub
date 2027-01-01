// A manual invoice asked of the assistant that works from the browser (INVOICE-F03, BASE-F144): its dangerous card
// carries, in «What will happen», the invoice about to come out — the next number of its series, today's date, the tax
// base, the tax and the total — as the Hub works it out for the person without issuing anything. The model is a script
// here, in the page's requests; the API, the card and the database are the stack's own. Every card is cancelled: nothing
// is issued, and the apps it turns on are turned off again.
// flow: INVOICE-F03
// flow: BASE-F144

import { expect, test } from '@playwright/test';

import { appsOnForTheFile } from './app-commands';
import { openBrowserAssistant, scripted } from './assistant-browser-script';
import { askForACard, card, decide, ownerIn, previewBlock, receipts, shots } from './assistant-panel';
import { psql } from './psql';
import { A } from './stack';

/** Two hours of a waiter at 18 € plus 21 % VAT, for a company: 36 € of base, 7.56 € of tax, 43.56 € in all. */
const WAITER = {
  customer_name: 'Agencia QA Retiro SL',
  customer_tax_id: 'B76543214',
  customer_address: "Calle de O'Donnell 30, 28009 Madrid",
  lines: [{ description: 'Camarero', quantity: '2', unit_price: 1800, tax_rate: '21' }],
};

const WILL_HAPPEN = {
  en: {
    heading: 'What will happen',
    lines: [/^Next number: \S+-\d{6}$/, /^Issue date: \S+ \d{1,2}, \d{4}$/, /^Tax base: €36\.00$/, /^Tax: €7\.56$/, /^Total: €43\.56$/],
    cancelled: 'Not done, cancelled',
  },
  es: {
    heading: 'Lo que va a pasar',
    lines: [/^Siguiente número: \S+-\d{6}$/, /^Fecha de emisión: \d{1,2} \S+ \d{4}$/, /^Base imponible: 36,00\s€$/, /^Impuesto: 7,56\s€$/, /^Total: 43,56\s€$/],
    cancelled: 'No se hizo, cancelado',
  },
};

appsOnForTheFile(A, ['tax', 'customer', 'invoice']);

for (const language of ['en', 'es'] as const) {
  const said = WILL_HAPPEN[language];

  test(`invoice-assistant-browser-card — in ${language}, the card says the number, the date and the total it will issue`, async ({ browser }) => {
    const [context, page] = await ownerIn(browser, language);
    const issued = psql('select count(*) from invoice_invoice');
    await scripted(page, [[['hub_write', { operation: 'invoice.invoice.create', input: WAITER, summary: 'Factura a Agencia QA Retiro SL' }]]]);
    await openBrowserAssistant(page);

    await askForACard(page, 'Hazle una factura a Agencia QA Retiro SL por 2 horas de camarero a 18 € más IVA');
    await expect(previewBlock(page)).toContainText(said.heading);
    await expect(previewBlock(page).locator('li')).toHaveText(said.lines);
    await shots(page, `INVOICE-F03-BROWSER-${language}`, () => expect(previewBlock(page)).toBeVisible());
    await page.setViewportSize({ width: 1440, height: 900 });
    await decide(page, 'cancel');

    await expect(receipts(page).last()).toContainText(said.cancelled);
    expect(psql('select count(*) from invoice_invoice')).toBe(issued);
    await expect(card(page)).toBeHidden();
    await context.close();
  });
}
