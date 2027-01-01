import { StatCard } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { balance, expensePage, payable } from '../__tests__/fixtures';
import { BANK_OWNER, errorFrame, flush, mountExpense, OWNER } from '../__tests__/mount-expense';
import type { BalanceOut } from '../../../../frontend/generated/operation-types/expense';
import { readExpensePeriod } from '../lib/expensePeriod';
import ReportFigures from './ReportFigures.vue';

const DECEMBER = readExpensePeriod('2026-12-24', { period: '2026-12' });

type Props = { balance?: BalanceOut; loading?: boolean; failed?: boolean; restricted?: boolean };

async function mount(props: Props = {}, locale: 'en' | 'es' = 'en', session = OWNER) {
  const mounted = await mountExpense({ render: () => h(ReportFigures, { period: DECEMBER, loading: false, failed: false, ...props }) }, { locale, session });
  await mounted.live();
  await mounted.result('expense.expense.list', expensePage({ rows: [], total: 4 }), { status: 'to_review' });
  await mounted.result('expense.expense.list', expensePage({ rows: [], total: 1 }), { no_data: true });
  if (!props.restricted) await mounted.result('expense.balance.payable', payable());
  return mounted;
}

const cards = (mounted: Awaited<ReturnType<typeof mount>>) => mounted.wrapper.findAllComponents(StatCard);

describe('ReportFigures', () => {
  it('leads with income, expenses, result and what is owed today in one live row, each in its own colour', async () => {
    const mounted = await mount({ balance: balance() });
    const main = cards(mounted).slice(0, 4);
    expect(mounted.wrapper.get('.ep-stat-grid').findAll('.ep-stat-card')).toHaveLength(4);
    expect(main.map((card) => [card.props('label'), card.props('value'), card.props('variant'), card.props('tone')])).toEqual([
      ['Income', '€5,000.00', 'live', 1],
      ['Expenses', '€1,000.00', 'live', 2],
      ['Result', '€4,000.00', 'live', 3],
      ['Pending payment', '€363.00', 'live', 5],
    ]);
    expect(main[2].props('trend')).toMatchObject({ direction: 'up', label: 'Positive result' });
    expect(main[3].props('note')).toBe('3 unpaid expenses');
  });

  it('follows with what is left to review, of any date, and the VAT of the period, quieter', async () => {
    const mounted = await mount({ balance: balance() });
    const second = cards(mounted).slice(4);
    expect(mounted.wrapper.get('.expense-report-figures__second').findAll('.ep-stat-card')).toHaveLength(5);
    expect(second.map((card) => [card.props('label'), card.props('value'), card.props('variant') ?? 'soft', card.props('note')])).toEqual([
      ['To review', '4', 'soft', 'All dates'],
      ['No invoice data', '1', 'soft', 'All dates'],
      ['Output VAT', '€1,050.00', 'soft', 'From your sales'],
      ['Input VAT', '€210.00', 'soft', 'From your expenses'],
      ['VAT to pay', '€840.00', 'soft', 'Estimated'],
    ]);
  });

  it('shows VAT to offset in positive, never a negative VAT to pay', async () => {
    const mounted = await mount({ balance: balance({ vat_due: 0, vat_to_offset: 25000 }) }, 'es');
    const vat = cards(mounted).find((card) => card.props('testid') === 'expense-balance-vat');
    expect([vat?.props('label'), vat?.props('value')]).toEqual(['IVA a compensar', '250,00 €']);
  });

  it('links each figure that has a list to it, filtered', async () => {
    const mounted = await mount({ balance: balance() });
    const links = Object.fromEntries(cards(mounted).map((card) => [card.props('testid'), card.props('to')]));
    expect(links).toEqual({
      'expense-balance-income': undefined,
      'expense-balance-expenses': { path: '/expense/expenses', query: { status: 'confirmed', period: '2026-12', date_from: '2026-12-01', date_to: '2026-12-31' } },
      'expense-balance-result': undefined,
      'expense-balance-payable': { path: '/expense/expenses', query: { status: 'unpaid', period: 'all' } },
      'expense-stat-review': { path: '/expense/expenses', query: { status: 'to_review', period: 'all' } },
      'expense-stat-no-data': { path: '/expense/expenses', query: { no_data: 'true', period: 'all' } },
      'expense-balance-vat-output': undefined,
      'expense-balance-vat-input': undefined,
      'expense-balance-vat': undefined,
    });
  });

  it('paints the period figures as loading, or as failed with a retry, without touching what is owed or the review queue', async () => {
    const loading = await mount({ loading: true });
    expect(cards(loading).map((card) => card.props('loading'))).toEqual([true, true, true, false, false, false, true, true, true]);
    const failed = await mount({ failed: true });
    expect(cards(failed).map((card) => card.props('error'))).toEqual([true, true, true, false, false, false, true, true, true]);
    expect(cards(failed)[3].props('value')).toBe('€363.00');
    cards(failed)[0].vm.$emit('retry');
    expect(failed.wrapper.findComponent(ReportFigures).emitted('retry')).toHaveLength(1);
  });

  it('says what is owed could not load, on its own, and retries only it', async () => {
    const mounted = await mountExpense({ render: () => h(ReportFigures, { period: DECEMBER, balance: balance(), loading: false, failed: false }) });
    await mounted.live();
    mounted.net.lastStream().push(errorFrame(mounted.subId('expense.balance.payable'), 'expense.boom'));
    await flush();
    const owed = cards(mounted)[3];
    expect([owed.props('loading'), owed.props('error'), owed.props('value')]).toEqual([false, true, null]);
    expect(cards(mounted).slice(0, 3).map((card) => card.props('error'))).toEqual([false, false, false]);
    owed.vm.$emit('retry');
    expect(mounted.wrapper.findComponent(ReportFigures).emitted('retry')).toBeUndefined();
  });

  it('adds the charges without invoice of the period for whoever sees the bank, and nothing for the rest', async () => {
    const plain = await mount({ balance: balance() });
    expect(plain.params('expense.charge.summary')).toEqual([]);
    const banker = await mount({ balance: balance() }, 'en', BANK_OWNER);
    await banker.result('expense.charge.summary', { statements: 1, missing: 2, missing_amount: 4590, difference: 0 });
    const second = banker.wrapper.get('.expense-report-figures__second');
    expect(second.findAll('.ep-stat-card')).toHaveLength(6);
    expect(cards(banker).slice(4, 7).map((card) => card.props('label'))).toEqual(['To review', 'No invoice data', 'Charges without invoice']);
    expect(second.classes()).toContain('expense-report-figures__second--bank');
  });

  it('keeps the charges without invoice when the business figures are not shown', async () => {
    const banker = await mount({ restricted: true }, 'en', BANK_OWNER);
    expect(cards(banker).map((card) => card.props('label'))).toEqual(['To review', 'No invoice data', 'Charges without invoice']);
  });

  it('without the business figures keeps only what is left to review', async () => {
    const mounted = await mount({ restricted: true }, 'es');
    expect(mounted.wrapper.find('.ep-stat-grid').exists()).toBe(false);
    expect(cards(mounted).map((card) => [card.props('label'), card.props('value')])).toEqual([
      ['Por revisar', '4'],
      ['Sin datos de factura', '1'],
    ]);
    expect(mounted.wrapper.get('.expense-report-figures__second').classes()).toContain('expense-report-figures__second--alone');
  });
});
