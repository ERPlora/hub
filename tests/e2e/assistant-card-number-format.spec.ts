// hub#3340: the assistant's card of a numbering says its format as the first number it gives («ZEV-2026-0001»), as the
// list of «Number format» and the Series table do, never by the placeholders it is kept with
// («{prefix}-{year}-{seq:04d}»): a new series, a changed one and the numbering of the quotes. End to end with the
// stack's SaaS gateway and the e2e's provider (assistant-provider.ts, `E2E-ASK <tool> <JSON>`): the SaaS must be seeded
// with it (README of this folder, «El asistente»). Every card is cancelled: only the series the spec makes is created.
// flow: INVOICE-F12 INVOICE-F13 INVOICE-F32 BASE-F97

import { expect, type Page, test } from '@playwright/test';

import { askedFor, cardSpec, literally, seenUnder } from './assistant-card-helpers';
import { card, openPanelAtTheDesk, ownerIn } from './assistant-panel';
import { api } from './hub-api';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { A } from './stack';

const PREFIX = 'E2EFMT';
const SHORT = '{prefix}-{year}-{seq:04d}';
const seen = seenUnder('FIX-HUB-ASSISTANT-CARD-NUMBER-FORMAT');

cardSpec(['tax', 'customer', 'invoice'], () => {
  psql(`delete from invoice_invoiceseries where code like '${PREFIX}%'`);
});

/** The card says the format as `number`, at each size, and no placeholder; then it is cancelled. */
async function says(page: Page, label: string, number: string, name: string): Promise<void> {
  await expect(card(page)).not.toContainText('{');
  await seen(page, literally(`${label}: ${number}`), name);
}

for (const [language, label] of [
  ['es', 'Formato del número'],
  ['en', 'Number format'],
] as const) {
  test(`the card of a numbering says the number its format gives (${language})`, async ({ browser }) => {
    const [context, page] = await ownerIn(browser, language);
    const { year } = (await api<{ year: number }>(context, A, 'GET', '/invoice/quote_numbering')).data;
    const code = `${PREFIX}${stamp()}`.slice(0, 20);
    const made = await api<{ id: string }>(context, A, 'POST', '/invoice/series', { code, invoice_type: 'F1', year, prefix: 'TDA' });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    await openPanelAtTheDesk(page);

    await askedFor(page, 'invoice__series__create', { code: 'EVENTOS', name: 'Eventos', invoice_type: 'F1', year, prefix: 'ZEV', format: SHORT });
    await says(page, label, `ZEV-${year}-0001`, `new-${language}`);

    await askedFor(page, 'invoice__series__update', { series_id: made.data.id, format: SHORT });
    await says(page, label, `TDA-${year}-0001`, `changed-${language}`);

    await askedFor(page, 'invoice__quote_numbering__update', { prefix: 'OF', format: SHORT });
    await says(page, label, `OF-${year}-0001`, `quotes-${language}`);
    await context.close();
  });
}
