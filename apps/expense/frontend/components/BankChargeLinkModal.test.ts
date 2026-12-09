import { Combo, FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { BANK_OWNER, flush, mountExpense } from '../__tests__/mount-expense';
import type { BankCharge, LinkCandidate } from '../operations/bank';
import BankChargeLinkModal from './BankChargeLinkModal.vue';

const CHARGE: BankCharge = {
  id: 'c1', date: '2026-10-24', description: 'COMPRA CLOUD HOSTING', details: '', amount: 1032, status: 'missing',
  expense: null, statement_id: 's1', statement_name: 'october.csv',
};
const HOSTING: LinkCandidate = {
  id: 'e1', status: 'to_review', supplier_name: 'Cloud Hosting LLC', number: 'INV-77', issue_date: '2026-10-23', total: 1085,
  file_name: 'hosting.pdf',
};
const UNREAD: LinkCandidate = { ...HOSTING, id: 'e2', supplier_name: '', number: '', issue_date: null, file_name: 'scan.jpg' };

async function setup(answers: Record<string, [number, unknown]> = {}) {
  const s = await mountExpense(BankChargeLinkModal, { session: BANK_OWNER, props: { charge: CHARGE } });
  await s.live();
  s.answerBy({ '/api/expense/bank/charges/candidates': [200, { rows: [HOSTING, UNREAD] }], ...answers });
  const combo = () => s.wrapper.findComponent(Combo);
  const search = (text: string) => (combo().props('search') as (q: string) => Promise<unknown>)(text);
  const modal = () => s.wrapper.findComponent(FormModal as unknown as Component);
  return { ...s, combo, search, modal };
}

describe('BankChargeLinkModal', () => {
  it('offers the expenses the charge can go with, the closest first, with who issued them, the date and the total', async () => {
    const s = await setup();
    expect(s.modal().props('title')).toBe('Link to an expense');
    expect(s.wrapper.get('[data-testid="bank-link-charge"]').text()).toBe('COMPRA CLOUD HOSTING · 10/24/2026 · €10.32');
    expect(await s.search('')).toEqual([
      { id: 'e1', label: 'Cloud Hosting LLC INV-77', hint: '10/23/2026 · €10.85' },
      { id: 'e2', label: 'scan.jpg', hint: '€10.85' },
    ]);
    expect(s.sent().map((call) => [call.path, call.query])).toEqual([['/api/expense/bank/charges/candidates', { id: 'c1' }]]);
  });

  it('searches them by supplier or number', async () => {
    const s = await setup();
    await s.search(' hosting ');
    expect(s.sent().at(-1)?.query).toEqual({ id: 'c1', search: 'hosting' });
  });

  it('says so when no expense is left without a charge', async () => {
    const s = await setup();
    expect(s.combo().props('emptyLabel')).toBe('No expenses without a charge');
  });

  it('links nothing until an expense is chosen', async () => {
    const s = await setup();
    expect(s.modal().props('submitDisabled')).toBe(true);
    expect(s.modal().props('submitHint')).toBe('Choose the expense of this charge.');
  });

  it('links the charge with the expense chosen and closes', async () => {
    const s = await setup({ '/api/expense/bank/charges/link': [200, { ...CHARGE, status: 'matched' }] });
    s.combo().vm.$emit('update:modelValue', { id: 'e1', label: 'Cloud Hosting LLC INV-77' });
    await flush();
    expect(s.modal().props('submitDisabled')).toBe(false);
    expect(s.modal().props('submitLabel')).toBe('Link');
    s.modal().vm.$emit('submit');
    await flush();
    expect(s.sent().at(-1)).toEqual(expect.objectContaining({ path: '/api/expense/bank/charges/link', body: { id: 'c1', expense_id: 'e1' } }));
    expect(s.wrapper.emitted('close')).toHaveLength(1);
  });

  it('shows why a link was refused and stays open', async () => {
    const refused = { error: { code: 'expense.invoice_taken', message: 'That invoice already goes with another charge.' } };
    const s = await setup({ '/api/expense/bank/charges/link': [409, refused] });
    s.combo().vm.$emit('update:modelValue', { id: 'e1', label: 'Cloud Hosting LLC INV-77' });
    await flush();
    s.modal().vm.$emit('submit');
    await flush();
    expect((s.modal().props('error') as { message: string }).message).toBe('That invoice already goes with another charge.');
    expect(s.wrapper.emitted('close')).toBeUndefined();
  });

  it('closes without linking on cancel', async () => {
    const s = await setup();
    s.modal().vm.$emit('update:open', false);
    await flush();
    expect(s.wrapper.emitted('close')).toHaveLength(1);
    expect(s.sent().filter((call) => call.method === 'POST')).toEqual([]);
  });
});
