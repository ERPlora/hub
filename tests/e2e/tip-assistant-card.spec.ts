// The assistant's card of Tips' settings (TIP-F01, BASE-F97): each payment method that changes, by its name and its
// three suggestions as Tips › Settings shows them and under the name it gives them, never «Métodos: 1 elemento». End to end with the stack's SaaS gateway
// and the e2e's provider (assistant-provider.ts, `E2E-ASK <tool> <JSON>`): the SaaS must be seeded with it (README of
// this folder, «El asistente»). The owner asks in Spanish and in English and cancels: the settings stay as they were.
// The apps it turns on are turned off again.
// flow: TIP-F01 BASE-F97

import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { A } from './stack';
import { askedFor, cardSpec, seenUnder } from './assistant-card-helpers';
import { openPanelAtTheDesk, ownerIn } from './assistant-panel';

const KEY = 'FIX-HUB-TIP-ASSISTANT-CARD-COUNTS-METHODS';
/** Tips and the apps it requires. */
const NEEDED = ['sale', 'cash_register', 'staff', 'tip'];
const seen = seenUnder(KEY);

type Settings = { methods: { method_id: string; method_type: string; suggestions: unknown[] }[] };

cardSpec(NEEDED, () => {});

const SAID = [
  ['es', /Cambiar en Propinas: Sugerencias por forma de pago: Tarjeta: 5\s%, 10\s%, 2,00\s€/],
  ['en', /Change in Tips: Suggestions by payment method: Card: 5%, 10%, €2\.00/],
] as const;

for (const [language, line] of SAID) {
  test(`tip-assistant-card — a payment method is said with its suggestions (${language})`, async ({ browser }) => {
    const [context, page] = await ownerIn(browser, language);
    const before = await api<Settings>(context, A, 'GET', '/tip/settings');
    expect(before.status, JSON.stringify(before.data)).toBe(200);
    const card = before.data.methods.find((method) => method.method_type === 'card');
    expect(card, JSON.stringify(before.data.methods)).toBeDefined();
    await openPanelAtTheDesk(page);
    const suggestions = [{ percent: 5 }, { percent: 10 }, { amount: 200 }];
    await askedFor(page, 'tip__settings__update', { methods: [{ method_id: card!.method_id, suggestions }] });
    await seen(page, line, `methods-${language}`);
    const after = await api<Settings>(context, A, 'GET', '/tip/settings');
    expect(after.data.methods).toEqual(before.data.methods);
    await context.close();
  });
}
