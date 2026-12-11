// Asking the assistant to put a thank-you on the receipt's footer: a write of settings touches no record, so its card
// says the setting by its name beside its text, as «Sales & POS › Settings» calls it («Pie del recibo: ¡Gracias por su
// visita!»), never the bare text, which reads as if something called so were changed. End to end with the stack's SaaS
// gateway and the e2e's provider (assistant-provider.ts, `E2E-ASK <tool> <JSON>`): the SaaS must be seeded with it
// (README of this folder, «El asistente»). Cancelled, nothing changes.
// flow: SALE-F34 BASE-F97
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { A } from './stack';
import { cardSpec, fieldsOf, seenUnder } from './assistant-card-helpers';
import { openPanelAtTheDesk, ownerIn } from './assistant-panel';

cardSpec(['sale'], () => undefined);

const seen = seenUnder('sale-settings-card');
const FOOTER = '¡Gracias por su visita!';
const EXPECTED = {
  es: { line: /Cambiar en Ventas \/ TPV: Pie del recibo: ¡Gracias por su visita!/, label: 'Pie del recibo' },
  en: { line: /Change in Sales & POS: Receipt footer: ¡Gracias por su visita!/, label: 'Receipt footer' },
};

type Settings = { receipt_footer: string };

for (const language of ['es', 'en'] as const) {
  test(`sale-settings-card — in ${language}, the card names the receipt's footer beside its text`, async ({ browser }) => {
    const [context, page] = await ownerIn(browser, language);
    await openPanelAtTheDesk(page);
    const before = await api<Settings>(context, A, 'GET', '/sale/settings');
    expect(before.status).toBe(200);
    try {
      // Another footer before asking: a cancelled card that ran anyway would show.
      const other = await api<Settings>(context, A, 'POST', '/sale/settings', { receipt_footer: 'Hasta pronto' });
      expect(other.status, JSON.stringify(other.data)).toBe(200);

      const fields = await fieldsOf(page, 'sale__settings__update', { receipt_footer: FOOTER });
      expect(fields.map(({ name, label, value }) => ({ name, label, value }))).toEqual([
        { name: 'receipt_footer', label: EXPECTED[language].label, value: FOOTER },
      ]);
      await seen(page, EXPECTED[language].line, language);

      const after = await api<Settings>(context, A, 'GET', '/sale/settings');
      expect(after.data.receipt_footer).toBe('Hasta pronto');
    } finally {
      await api<Settings>(context, A, 'POST', '/sale/settings', { receipt_footer: before.data.receipt_footer });
    }
    await context.close();
  });
}
