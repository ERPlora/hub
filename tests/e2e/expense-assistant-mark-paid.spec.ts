// hub#3421: marking an expense paid from the assistant said «Registrar el cobro en Gastos», but the business pays an
// expense, it does not charge it. The card and its receipt say what the button of Expenses says, in every size, and
// the expense ends up paid. End to end with the stack's SaaS gateway and the e2e's provider (assistant-provider.ts,
// `E2E-ASK <tool> <JSON>`): the SaaS must be seeded with it (README of this folder, «El asistente»).
// flow: EXPENSE-F15
// flow: EXPENSE-F09

import { expect, test } from '@playwright/test';

import { askedFor, cardSpec, literally, seenAtEachSize } from './assistant-card-helpers';
import { card, decide, openPanelAtTheDesk, ownerIn, receipts } from './assistant-panel';
import { forgetExpenses, insertExpense } from './expense-helpers';
import { psql } from './psql';

const KEY = 'FIX-HUB-3421-EXPENSE-MARK-PAID';
const SUPPLIER = 'E2E Mercería Pago';
const EXPENSES = { es: 'e2e-3421-es', en: 'e2e-3421-en' } as const;

const WORDS = {
  es: { line: 'Marcar como pagada en Gastos', done: 'Hecho: Marcar como pagada en Gastos', charge: 'cobro' },
  en: { line: 'Mark as paid in Expenses', done: 'Done: Mark as paid in Expenses', charge: 'Record the payment' },
};

cardSpec(['tax', 'customer', 'invoice', 'expense'], () => forgetExpenses(Object.values(EXPENSES)));

for (const language of ['es', 'en'] as const) {
  const words = WORDS[language];

  test(`expense-assistant-mark-paid — in ${language}, marking an expense paid says a payment, never a charge`, async ({ browser }) => {
    test.slow();
    const [context, page] = await ownerIn(browser, language);
    const file = EXPENSES[language];
    insertExpense(file, `F-3421-${language}`, { supplier: SUPPLIER });
    const id = psql(`select id from expense_expense where file_key = 'e2e/${file}.pdf'`).trim();
    await openPanelAtTheDesk(page);

    await askedFor(page, 'expense__expense__mark_paid', { id });
    await expect(card(page)).toContainText(SUPPLIER);
    await expect(card(page)).not.toContainText(words.charge);
    await seenAtEachSize(page, literally(words.line), KEY, `card-${language}`);
    expect(psql(`select paid from expense_expense where id = '${id}'`).trim()).toBe('f');

    await askedFor(page, 'expense__expense__mark_paid', { id });
    await decide(page, 'submit');
    await expect(receipts(page).last()).toHaveText(literally(words.done));
    expect(psql(`select paid from expense_expense where id = '${id}'`).trim()).toBe('t');
    await context.close();
  });
}
