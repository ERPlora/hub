// A manual invoice asked of the assistant (INVOICE-F03): its dangerous card carries, in «What will happen», the invoice
// about to come out — the next number of its series (not taken), today's date when none was said, the taxable base, the
// tax and the total, and with a withholding what is withheld and the amount due — as money in the business's currency
// (base's preview, BASE-F98). An issued invoice is never edited, so the person sees the total before the yes.
// End to end with the stack's SaaS gateway and the e2e's provider (assistant-provider.ts, `E2E-ASK <tool> <JSON>`): the
// SaaS must be seeded with it (README of this folder, «El asistente»). Every card is cancelled: nothing is issued; the
// apps it turns on are turned off again.
// flow: INVOICE-F03
// flow: BASE-F98

import { expect, test } from '@playwright/test';

import { askedFor, cardSpec, seenUnder } from './assistant-card-helpers';
import { openPanelAtTheDesk, ownerIn, previewBlock } from './assistant-panel';

const KEY = 'FIX-HUB-INVOICE-ASSISTANT-MANUAL-CARD-WITHOUT-TOTAL';
const seen = seenUnder(KEY);

cardSpec(['tax', 'customer', 'invoice'], () => undefined);

/** A private event for a company, 1,200 € plus VAT, paid in 30 days with 15 % withheld; no date is said. */
const EVENT = {
  customer_name: 'Bodas Sur QA SL',
  customer_tax_id: 'B12345674',
  customer_address: 'Calle Alcalá 200, 28028 Madrid',
  withholding_rate: 15,
  lines: [{ description: 'Evento privado', quantity: '1', unit_price: 120000, tax_rate: '21' }],
};

const WILL_HAPPEN = {
  es: {
    heading: 'Lo que va a pasar',
    lines: [
      /^Siguiente número: \S+-\d{6}$/,
      /^Fecha de emisión: \d{1,2} \S+ \d{4}$/,
      /^Base imponible: 1\.?200,00\s€$/,
      /^Impuesto: 252,00\s€$/,
      /^Total: 1\.?452,00\s€$/,
      /^Retención de IRPF: 180,00\s€$/,
      /^Total a pagar: 1\.?272,00\s€$/,
    ],
    total: /Total: 1\.?452,00\s€/,
  },
  en: {
    heading: 'What will happen',
    lines: [
      /^Next number: \S+-\d{6}$/,
      /^Issue date: \S+ \d{1,2}, \d{4}$/,
      /^Tax base: €1,200\.00$/,
      /^Tax: €252\.00$/,
      /^Total: €1,452\.00$/,
      /^IRPF withholding: €180\.00$/,
      /^Amount due: €1,272\.00$/,
    ],
    total: /Total: €1,452\.00/,
  },
};

for (const language of ['es', 'en'] as const) {
  const said = WILL_HAPPEN[language];

  test(`invoice-manual-assistant-card — in ${language}, the card says the number, date and total it will issue`, async ({ browser }) => {
    const [context, page] = await ownerIn(browser, language);
    await openPanelAtTheDesk(page);

    await askedFor(page, 'invoice__invoice__create', EVENT);

    await expect(previewBlock(page)).toContainText(said.heading);
    await expect(previewBlock(page).locator('li')).toHaveText(said.lines);
    await seen(page, said.total, `event-${language}`);
    await context.close();
  });
}
