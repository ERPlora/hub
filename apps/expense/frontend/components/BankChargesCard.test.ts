import { StatCard } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

import { BANK_OWNER, errorFrame, flush, mountExpense, subId } from '../__tests__/mount-expense';
import { readExpensePeriod } from '../lib/expensePeriod';
import type { ChargeSummaryOut } from '../../../../frontend/generated/operation-types/expense';
import BankChargesCard from './BankChargesCard.vue';

const OCTOBER = readExpensePeriod('2026-12-24', { period: '2026-10' });
const DATES = { date_from: '2026-10-01', date_to: '2026-10-31' };

function figures(fields: Partial<ChargeSummaryOut> = {}): ChargeSummaryOut {
  return { statements: 1, missing: 3, missing_amount: 17689, difference: 0, ...fields };
}

async function mount() {
  const mounted = await mountExpense({ render: () => h(BankChargesCard, { period: OCTOBER }) }, { session: BANK_OWNER });
  await mounted.live();
  const card = () => mounted.wrapper.getComponent(StatCard);
  return { ...mounted, card };
}

describe('BankChargesCard', () => {
  it('asks for the charges of the period chosen on the Dashboard', async () => {
    const s = await mount();
    expect(s.params('expense.charge.summary')).toEqual([DATES]);
  });

  it('says how many charges of the period have no invoice and what they add up to, and opens them', async () => {
    const s = await mount();
    await s.result('expense.charge.summary', figures());
    expect([s.card().props('label'), s.card().props('value'), s.card().props('note')]).toEqual([
      'Charges without invoice', '3', '€176.89 in total',
    ]);
    expect(s.card().props('to')).toEqual({ path: '/expense/bank', query: DATES });
    expect(s.card().props('status')).toBeUndefined();
  });

  it('adds the difference of the charges linked with an expense of another amount', async () => {
    const s = await mount();
    await s.result('expense.charge.summary', figures({ difference: -53 }));
    expect(s.card().props('status')).toEqual({ tone: 'warning', label: 'Difference in linked: -€0.53' });
  });

  it('keeps the count without the amounts for whoever does not see the business totals', async () => {
    const s = await mount();
    await s.result('expense.charge.summary', figures({ missing_amount: null, difference: null }));
    expect([s.card().props('value'), s.card().props('note'), s.card().props('status')]).toEqual(['3', undefined, undefined]);
  });

  it('invites to upload a statement instead of saying zero when there is none', async () => {
    const s = await mount();
    await s.result('expense.charge.summary', figures({ statements: 0, missing: 0, missing_amount: 0 }));
    expect([s.card().props('value'), s.card().props('emptyLabel'), s.card().props('note')]).toEqual([null, 'Upload a statement', undefined]);
    expect(s.card().props('to')).toBe('/expense/bank');
  });

  it('shows that it is loading and that it failed, with its own retry', async () => {
    const s = await mount();
    expect(s.card().props('loading')).toBe(true);
    s.net.lastStream().push(errorFrame(subId(s.client, 'expense.charge.summary', DATES), 'expense.boom'));
    await flush();
    expect([s.card().props('loading'), s.card().props('error')]).toEqual([false, true]);
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    s.card().vm.$emit('retry');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('speaks Spanish', async () => {
    const s = await mount();
    await s.setLocale('es');
    await s.result('expense.charge.summary', figures({ difference: -53 }));
    expect([s.card().props('label'), s.card().props('note')]).toEqual(['Cargos sin factura', '176,89\u00a0€ en total']);
    expect(s.card().props('status')).toEqual({ tone: 'warning', label: 'Diferencia en vinculados: -0,53\u00a0€' });
  });
});
