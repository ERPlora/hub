// CheckSheet (REDSYS-F03): «Your check», what the table has had and is left to pay: each line with its quantity, what it
// comes with and its amount (an option on a line of its own goes under its dish), the discount if there is one and the
// total, and «Pay by card · total» at the bottom, which waits until the bank's page opens. While the check is read it
// says so; when it cannot be read, why, with «Retry»; a payment refused says its reason right above the button.
import { describe, expect, it } from 'vitest';

import { click, mountInShell } from '../__tests__/mount-online-order';
import { CHECK, notOffered, shownOnly } from '../__tests__/table-check';
import { MONEY, VISITOR, words } from '../__tests__/table-page';
import en from '../locale/en.json';
import es from '../locale/es.json';
import CheckSheet from './CheckSheet.vue';

const PAY = 'oo-check-sheet-submit';

async function setup(more: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const props = { open: true, check: CHECK, money: MONEY, loading: false, failed: false, payError: null, paying: false };
  return mountInShell(
    CheckSheet,
    { props: { ...props, ...more }, locale, session: VISITOR },
    { path: '/p/casa-pepe/order/code', session: VISITOR, messages: { en, es } },
  );
}

const payButton = (s: Awaited<ReturnType<typeof setup>>) => s.inDoc(PAY) as HTMLButtonElement;

describe('CheckSheet', () => {
  it('lists each line with its quantity, what it comes with and its amount, then the discount and the total', async () => {
    const s = await setup();
    expect(words(s.inDoc('oo-check-line-l1')!)).toBe('2× Croquettes Aioli €16.00');
    expect(words(s.inDoc('oo-check-line-l2')!)).toBe('1× Menu of the day Lentils, Hake €13.50');
    expect(words(s.inDoc('oo-check-discount')!)).toBe('Discount −€5.20');
    expect(words(s.inDoc('oo-check-total')!)).toBe('Total €25.50');
  });

  it('puts an option on a line of its own under its dish', async () => {
    const s = await setup();
    expect(s.inDoc('oo-check-line-l3')?.dataset.child).toBe('true');
    expect(s.inDoc('oo-check-line-l1')?.dataset.child).toBe('false');
  });

  it('shows no discount when the check has none', async () => {
    const s = await setup({ check: { ...CHECK, discount: 0, total: 3070 } });
    expect(s.inDoc('oo-check-discount')).toBeNull();
    expect(words(s.inDoc('oo-check-total')!)).toBe('Total €30.70');
  });

  it('pays the total by card', async () => {
    const s = await setup();
    expect(words(payButton(s))).toBe('Pay by card · €25.50');
    await click(payButton(s));
    expect(s.wrapper.emitted('pay')).toHaveLength(1);
  });

  it('says it in the customer’s language', async () => {
    const s = await setup({}, 'es');
    expect(words(s.inDoc('oo-check-sheet')!)).toContain('Tu cuenta');
    expect(words(payButton(s))).toBe('Pagar con tarjeta · 25,50 €');
  });

  it('waits while the payment starts', async () => {
    const s = await setup({ paying: true });
    expect(payButton(s).disabled).toBe(true);
  });

  it('says it is reading the check, and pays nothing until it has read it', async () => {
    const s = await setup({ loading: true });
    expect(words(s.inDoc('oo-check-loading')!)).toBe('Loading your check…');
    expect(s.inDoc('oo-check-lines')).toBeNull();
    expect(payButton(s).disabled).toBe(true);
  });

  it('says the check could not be read, and reads it again on «Retry»', async () => {
    const s = await setup({ failed: true, check: null });
    expect(words(s.inDoc('oo-check-error')!)).toContain('Your check could not be loaded.');
    expect(s.inDoc(PAY)).toBeNull();
    await click(s.inDoc('oo-check-retry'));
    expect(s.wrapper.emitted('retry')).toHaveLength(1);
  });

  it('says why a payment was refused right above the button', async () => {
    const s = await setup({ payError: 'The check has changed. Review it and pay again.' });
    const refused = s.inDoc('oo-check-pay-error')!;
    expect(words(refused)).toBe('The check has changed. Review it and pay again.');
    expect(refused.querySelector('[role="alert"]')).not.toBeNull();
    const lines = s.inDoc('oo-check-lines')!;
    expect(lines.compareDocumentPosition(refused) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('pays nothing and keeps the reason once the check is no longer offered', async () => {
    const s = await setup({ check: notOffered('paid'), payError: 'This check is already paid.' });
    expect(s.inDoc('oo-check-lines')).toBeNull();
    expect(words(s.inDoc('oo-check-pay-error')!)).toBe('This check is already paid.');
    expect(s.inDoc(PAY)).toBeNull();
  });

  it.each(['off', 'split'] as const)(
    'shows the whole check of a table that may not pay it by card, with «Close» and no «Pay by card» (%s)',
    async (reason) => {
      const s = await setup({ check: shownOnly(reason) });
      expect(words(s.inDoc('oo-check-line-l1')!)).toBe('2× Croquettes Aioli €16.00');
      expect(words(s.inDoc('oo-check-total')!)).toBe('Total €25.50');
      expect(s.inDoc(PAY)).toBeNull();
      expect(words(s.inDoc('oo-check-sheet-done')!)).toBe('Close');
    },
  );
});
