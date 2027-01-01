import { DataTable, FilePicker, StatCard } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, listQueryOf, offeredRowActions, pressRowAction } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import { type Component, h } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import { expectClosedBeforeLeaving } from '../../../../base/frontend/__tests__/window-leaves';
import { layOutPhone, measureWords } from '../../../../frontend/testing/table-box';
import { BANK_OWNER, flush, memoryRouter, mountExpense, OWNER } from '../__tests__/mount-expense';
import { readExpensePeriod } from '../lib/expensePeriod';
import type { ChargeOut } from '../../../../frontend/generated/operation-types/expense';
import BankChargeLinkModal from './BankChargeLinkModal.vue';
import BankChargeList from './BankChargeList.vue';
import BankChargesCard from './BankChargesCard.vue';

function charge(fields: Partial<ChargeOut> = {}): ChargeOut {
  return {
    id: 'c1', date: '2026-10-03', description: 'RECIBO IBERDROLA', details: '', amount: 12100, status: 'missing', expense: null,
    difference: null, statement_id: 's1', statement_name: 'october.xlsx', ...fields,
  };
}

const MATCHED = charge({
  id: 'c2', status: 'matched',
  expense: {
    id: 'e1', title: 'Iberdrola', status: 'to_review', supplier_name: 'Iberdrola', number: 'F-12', file_name: 'bill.pdf', issue_date: '2026-10-01',
    total: 12100,
  },
});
const NOT_NEEDED = charge({ id: 'c3', status: 'not_needed', description: 'COMISION', amount: 900 });
const page = (rows: ChargeOut[]) => ({ rows, total: rows.length, limit: 50, offset: 0 });

async function setup(path = '/expense/bank', session = BANK_OWNER) {
  const router = memoryRouter();
  await router.push(path);
  const mounted = await mountExpense(BankChargeList, { session, router, path });
  await mounted.live();
  const table = () => mounted.wrapper.findComponent(DataTable as unknown as Component);
  const filters = () => (table().props() as Record<string, unknown>).filters;
  return { ...mounted, table, filters, router };
}

describe('BankChargeList', () => {
  it.each([390, 375, 360])('on a phone %i px wide keeps the amount beside a concept with a long word, as a bank reference', async (windowPx) => {
    layOutPhone(windowPx);
    measureWords();
    const s = await setup();
    await s.result('expense.charge.list', page([charge(), charge({ id: 'c4', description: 'TRANSF/SEPA/ES1200491500051234567892 ALQUILER' })]));
    expect(columnHeaders(s.wrapper)).toEqual(['Description', 'Amount']);
  });

  it('opens on the charges without invoice, newest first, with their columns', async () => {
    const s = await setup();
    expect(s.params('expense.charge.list')).toEqual([{ status: 'missing', sort: 'date', dir: 'desc', limit: 50, offset: 0 }]);
    await s.result('expense.charge.list', page([charge(), MATCHED]));
    expect(columnHeaders(s.wrapper)).toEqual(['Description', 'Date', 'Amount', 'Status', 'Invoice', 'Statement']);
    expect(s.wrapper.text()).toContain('RECIBO IBERDROLA');
    expect(s.wrapper.text()).toContain('No invoice');
    expect(s.wrapper.text()).toContain('Iberdrola F-12 · 10/1/2026');
  });

  it('offers each charge what its state allows, as icon buttons', async () => {
    const s = await setup();
    await s.result('expense.charge.list', page([charge(), MATCHED, NOT_NEEDED]));
    expect(offeredRowActions(s.wrapper, 'c1')).toEqual(['upload_invoice', 'link', 'not_needed']);
    expect(offeredRowActions(s.wrapper, 'c2')).toEqual(['unmatch']);
    expect(offeredRowActions(s.wrapper, 'c3')).toEqual(['needed']);
  });

  it('marks, unmarks and lets go of an expense', async () => {
    const s = await setup();
    s.answer(200, charge());
    await s.result('expense.charge.list', page([charge(), MATCHED, NOT_NEEDED]));
    await pressRowAction(s.wrapper, 'c1', 'not_needed');
    await pressRowAction(s.wrapper, 'c2', 'unmatch');
    await pressRowAction(s.wrapper, 'c3', 'needed');
    await flush();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/expense/bank/charges/mark_not_needed', { id: 'c1' }],
      ['/api/expense/bank/charges/unmatch', { id: 'c2' }],
      ['/api/expense/bank/charges/mark_needed', { id: 'c3' }],
    ]);
  });

  it('says what each charge is now, as a phone folds «Status» away', async () => {
    const s = await setup();
    await s.result('expense.charge.list', page([charge(), MATCHED, NOT_NEEDED]));
    s.answer(200, { ...NOT_NEEDED, status: 'missing' });
    await pressRowAction(s.wrapper, 'c3', 'needed');
    await flush();
    s.answer(200, { ...charge(), status: 'not_needed' });
    await pressRowAction(s.wrapper, 'c1', 'not_needed');
    await flush();
    s.answer(200, { ...MATCHED, status: 'missing', expense: null });
    await pressRowAction(s.wrapper, 'c2', 'unmatch');
    await flush();
    expect(vi.mocked(toastSuccess).mock.calls).toEqual([
      ['COMISION: No invoice.', { id: 'row-changed' }],
      [`${charge().description}: No invoice needed.`, { id: 'row-changed' }],
      [`${MATCHED.description}: No invoice.`, { id: 'row-changed' }],
    ]);
  });

  it('a refused action says only why', async () => {
    const s = await setup();
    await s.result('expense.charge.list', page([charge()]));
    s.answer(409, { error: { code: 'expense.refused', message: 'That charge has an invoice.' } });
    await pressRowAction(s.wrapper, 'c1', 'not_needed');
    await flush();
    expect(toastError).toHaveBeenCalledWith('That charge has an invoice.');
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('takes the invoice of a charge through the file picker, as a PDF or a photo', async () => {
    const s = await setup();
    const picker = s.wrapper.findComponent(FilePicker);
    expect([picker.props('title'), picker.props('accept'), picker.props('multiple')]).toEqual(['Upload the invoice', 'application/pdf,image/*', false]);
  });

  it('uploads the invoice of a charge', async () => {
    const s = await setup();
    s.answer(200, { charge: MATCHED, existing: false });
    await s.result('expense.charge.list', page([charge()]));
    await pressRowAction(s.wrapper, 'c1', 'upload_invoice');
    const input = s.wrapper.get('[data-testid="bank-invoice-input"]').element as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['%PDF-1.4'], 'bill.pdf', { type: 'application/pdf' })] });
    input.dispatchEvent(new Event('change'));
    await flush();
    const [call] = s.sent();
    expect(call.path).toBe('/api/expense/bank/charges/upload_invoice');
    expect(call.body).toEqual(expect.objectContaining({ id: 'c1', name: 'bill.pdf' }));
  });

  it('opens the search of the expenses to link a charge with', async () => {
    const s = await setup();
    await s.result('expense.charge.list', page([charge()]));
    expect(s.wrapper.find('[data-testid="bank-link"]').exists()).toBe(false);
    await pressRowAction(s.wrapper, 'c1', 'link');
    await flush();
    expect(s.wrapper.find('[data-testid="bank-link"]').exists()).toBe(true);
  });

  it('keeps the window to link a charge until Ionic has closed it, and opens it again for another charge', async () => {
    const s = await setup();
    await s.result('expense.charge.list', page([charge(), charge({ id: 'c5', description: 'COMISION' })]));
    await pressRowAction(s.wrapper, 'c1', 'link');
    await flush();
    await expectClosedBeforeLeaving(s.wrapper, BankChargeLinkModal, () => s.wrapper.get('[data-testid="bank-link-cancel"]').trigger('click'));
    await pressRowAction(s.wrapper, 'c5', 'link');
    await flush();
    expect(s.wrapper.get('[data-testid="bank-link-charge"]').text()).toContain('COMISION');
  });

  it('tells the difference between a charge and the total of the expense it was linked with', async () => {
    const s = await setup();
    const linked = charge({ id: 'c4', status: 'matched', amount: 1032, expense: { ...MATCHED.expense!, total: 1085 }, difference: -53 });
    await s.result('expense.charge.list', page([linked, MATCHED]));
    expect(s.wrapper.findAll('[data-testid="bank-charge-difference"]').map((cell) => cell.text())).toEqual(['Difference: -€0.53']);
  });

  // The file writes the difference the server works out: the list paints that one, never its own sum (hub#4939).
  it('paints the difference the server says, the one its downloaded file writes', async () => {
    const s = await setup();
    await s.result('expense.charge.list', page([{ ...MATCHED, difference: 250 }]));
    expect(s.wrapper.get('[data-testid="bank-charge-difference"]').text()).toBe('Difference: €2.50');
  });

  // An invoice whose supplier was not read yet is named by its document, as in Expenses and in the file (hub#4939).
  it('names the invoice of a charge as Expenses does: its supplier, else its document, and its number', async () => {
    const s = await setup();
    const unread = { ...MATCHED.expense!, title: 'ticket-gasolinera.jpg', supplier_name: '', number: 'T-88', file_name: 'ticket-gasolinera.jpg', issue_date: null };
    await s.result('expense.charge.list', page([charge({ id: 'c5', status: 'matched', expense: unread })]));
    expect(s.wrapper.get('[data-testid="bank-charge-expense"]').text()).toBe('ticket-gasolinera.jpg T-88');
  });

  it('opens the expense of a charge with an invoice from its name', async () => {
    const s = await setup();
    await s.result('expense.charge.list', page([MATCHED]));
    await s.wrapper.get('[data-testid="bank-charge-expense"]').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/expense/expenses/e1');
  });

  it('follows the statement and the filters the address names', async () => {
    const s = await setup('/expense/bank?statement_id=s9&status=all&search=pepe');
    expect(s.params('expense.charge.list')).toEqual([
      { statement_id: 's9', search: 'pepe', sort: 'date', dir: 'desc', limit: 50, offset: 0 },
    ]);
    expect(s.filters()).toEqual({ statement_id: 's9' });
  });

  // The concept paints the payee and the bank's remarks under it, and the invoice its number, its date and the difference
  // beside its name: the file says each in a column of its own, next to the one it is painted in.
  it('downloads who was paid, the bank’s remarks and the invoice as the list paints them, each in a column', async () => {
    const s = await setup();
    const columns = (s.table().props() as Record<string, unknown>).columns as Array<{ key: string; label: string; exportKey?: string; exportOnly?: boolean }>;
    expect(columns.map((column) => [column.exportKey ?? column.key, column.label])).toEqual([
      ['description', 'Description'],
      ['details', 'Payee and remarks'],
      ['date', 'Date'],
      ['amount', 'Amount'],
      ['status', 'Status'],
      ['expense.title', 'Invoice'],
      ['expense.number', 'Invoice number'],
      ['expense.issue_date', 'Invoice date'],
      ['difference', 'Difference'],
      ['statement_name', 'Statement'],
    ]);
    expect(columns.filter((column) => column.exportOnly).map((column) => column.key)).toEqual(['details', 'expense.number', 'expense.issue_date', 'difference']);
  });

  it('downloads the charges of the statement, the state and the search on screen, never the page', async () => {
    const s = await setup('/expense/bank?statement_id=s9&status=matched&search=pepe');
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'expense.charge.list',
      params: { statement_id: 's9', status: 'matched', search: 'pepe', sort: 'date', dir: 'desc' },
    });
  });

  it('keeps its filters and its search in the address, and a cleared state filter too', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { status: 'matched' });
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ status: 'matched' });
    s.table().vm.$emit('filtersChange', {});
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ status: '' });
    s.table().vm.$emit('update:search', ' amable ');
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ status: '', search: 'amable' });

    const reloaded = await setup(s.router.currentRoute.value.fullPath);
    expect(reloaded.params('expense.charge.list')).toEqual([{ search: 'amable', sort: 'date', dir: 'desc', limit: 50, offset: 0 }]);
    expect(reloaded.filters()).toEqual({});
  });

  it('opened from the Dashboard’s card, remembers on a reload that «No invoice» was taken away', async () => {
    const dashboard = await mountExpense({ render: () => h(BankChargesCard, { period: readExpensePeriod('2026-12-24', { period: '2026-10' }) }) }, { session: BANK_OWNER });
    await dashboard.live();
    await dashboard.result('expense.charge.summary', { statements: 1, missing: 3, missing_amount: 17689, difference: 0 });
    const dates = { date_from: '2026-10-01', date_to: '2026-10-31' };
    const s = await setup(memoryRouter().resolve(dashboard.wrapper.getComponent(StatCard).props('to') as RouteLocationRaw).fullPath);
    expect(s.filters()).toEqual({ status: 'missing', ...dates });
    s.table().vm.$emit('filtersChange', dates);
    await flush();
    const reloaded = await setup(s.router.currentRoute.value.fullPath);
    expect(reloaded.filters()).toEqual(dates);
  });

  it('stays on the page the person moved to, and comes back to it on a reload', async () => {
    const s = await setup();
    s.table().vm.$emit('pageChange', 2);
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ page: '3' });
    expect(s.params('expense.charge.list')).toEqual([{ status: 'missing', sort: 'date', dir: 'desc', limit: 50, offset: 100 }]);
    const reloaded = await setup('/expense/bank?page=3');
    expect(reloaded.params('expense.charge.list')).toEqual([{ status: 'missing', sort: 'date', dir: 'desc', limit: 50, offset: 100 }]);
  });

  it('tells apart charges of one kind by who was paid', async () => {
    const s = await setup();
    await s.result('expense.charge.list', page([charge({ description: 'ADEUDO A SU CARGO', details: 'SEGUROS LA AMABLE' })]));
    expect(s.wrapper.text()).toContain('SEGUROS LA AMABLE');
  });

  it('says no invoice is missing when there is none', async () => {
    const s = await setup();
    await s.result('expense.charge.list', page([]));
    expect(s.wrapper.text()).toContain('No invoice is missing');
  });

  it('offers nothing to change to whoever only sees the bank', async () => {
    const s = await setup('/expense/bank', { ...OWNER, permissions: ['expense.view_bank'] });
    await s.result('expense.charge.list', page([charge()]));
    expect(offeredRowActions(s.wrapper, 'c1')).toEqual([]);
  });
});
