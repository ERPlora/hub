// The strip of figures over the Expenses list (EXPENSE-F10): what its confirmed expenses add up to, what is still to pay
// and what is overdue, for the list's search, filters and period but its status, which is what a figure picks: the
// library's StatStrip with the app's reading, words and statuses. The figure the list shows is picked; picking another
// sets its status, and picking the picked one again shows every status.
import { StatStrip } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { errorFrame, flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseListFigures from './ExpenseListFigures.vue';

const OP = 'expense.expense.totals';
const TOTALS = {
  spent_amount: 1452000,
  spent_count: 12,
  unpaid_amount: 133100,
  unpaid_count: 3,
  overdue_amount: 0,
  overdue_count: 0,
};
const FILTERS = { search: 'Iberdrola', kind: 'invoice', date_from: '2026-12-01', date_to: '2026-12-31' };

const plain = (text: string) => text.replace(/\s/g, ' ');

async function setup(params: Record<string, unknown> = FILTERS, locale: 'en' | 'es' = 'en') {
  const m = await mountExpense(ExpenseListFigures, { path: '/expense/expenses', locale, props: { params } });
  const call = await m.live();
  const strip = () => m.wrapper.getComponent(StatStrip);
  type Figure = { key: string; label: string; value?: string | null; note?: string; icon: string; tone?: number };
  const figures = () => strip().props('figures') as Figure[];
  const shown = () => figures().map((f) => [f.label, plain(f.value ?? ''), f.note]);
  return { ...m, call, strip, figures, shown };
}

describe('ExpenseListFigures', () => {
  it('adds up the list with its search, filters and period, never its status, and is loading until it answers', async () => {
    const s = await setup({ ...FILTERS, status: 'to_review' });
    expect(s.params(OP)).toEqual([FILTERS]);
    expect([s.strip().props('loading'), s.strip().props('testid')]).toEqual([true, 'expense-list-figures']);
  });

  it('says what is spent, still to pay and overdue, with how many expenses, in Spanish', async () => {
    const s = await setup(FILTERS, 'es');
    await s.result(OP, TOTALS);
    expect(s.strip().props('label')).toBe('Totales de la lista');
    expect(s.shown()).toEqual([
      ['Gastado', '14.520,00 €', '12 gastos'],
      ['Pendiente de pagar', '1.331,00 €', '3 gastos'],
      ['Vencido', '0,00 €', '0 gastos'],
    ]);
    expect(s.figures().map((f) => [f.key, f.icon, f.tone])).toEqual([
      ['spent', 'ion:wallet-outline', 2],
      ['unpaid', 'ion:time-outline', 5],
      ['overdue', 'ion:alert-circle-outline', 3],
    ]);
  });

  it('says one expense in the singular, in English', async () => {
    const s = await setup();
    await s.result(OP, { ...TOTALS, overdue_amount: 1210, overdue_count: 1 });
    expect(s.shown()[2]).toEqual(['Overdue', '€12.10', '1 expense']);
  });

  it.each([
    ['confirmed', 'spent'],
    ['unpaid', 'unpaid'],
    ['overdue', 'overdue'],
    [undefined, null],
    ['to_review', null],
    ['reading', null],
  ])('with the list showing status %s, the figure picked is %s', async (status, picked) => {
    const s = await setup(status ? { status } : {});
    expect(s.strip().props('picked')).toBe(picked);
  });

  it('picking a figure sets its status, and picking none shows every status', async () => {
    const s = await setup({});
    for (const key of ['unpaid', 'overdue', 'spent', null]) s.strip().vm.$emit('pick', key);
    expect(s.wrapper.emitted('pick')).toEqual([['unpaid'], ['overdue'], ['confirmed'], [undefined]]);
  });

  it('a failed read says so on the strip, and Retry asks again', async () => {
    const s = await setup();
    await s.result(OP, TOTALS);
    s.call.push(errorFrame(s.subId(OP), 'expense.boom'));
    await flush();
    expect([s.strip().props('error'), s.figures().map((f) => f.value)]).toEqual([true, [null, null, null]]);
    const failed = s.net.lastStream();
    s.strip().vm.$emit('retry');
    await s.reopen();
    expect(s.net.lastStream()).not.toBe(failed);
  });

  it('whoever does not see the business totals gets no strip, never figures of nothing', async () => {
    const s = await setup();
    await s.result(OP, { ...TOTALS, spent_amount: null, unpaid_amount: null, overdue_amount: null });
    expect(s.wrapper.findComponent(StatStrip).exists()).toBe(false);
  });
});
