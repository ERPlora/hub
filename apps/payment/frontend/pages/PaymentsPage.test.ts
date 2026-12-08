// Payments → Payments (WORKBOOK «Pantallas · Pagos»; PAYMENT-F02 to F06): «Outgoing payments», the live
// `payment.payment.list` with Reference, Date, Beneficiary, Amount and Status (and Method under the row),
// «Search reference…», filters per column (the reference and the beneficiary by fragment, the date from
// / to, the amount from / to in the business's currency, the status by list), newest payment date first, 50 a page.
// Each row offers the step it can take, named by what it does (Approve, Mark as sent, Mark as completed), and «Cancel
// payment» while not finished; none on a finished one, and only what the person may do. «New payment» opens the form; a
// payment recorded from a later page brings the list back to the first one. Each amount is painted in its payment's own
// currency with the decimals the server says for it (never the browser's Intl: the forint).
import { DataTable, type DataTableAction, EmptyState, InlineFeedback, StatusPill } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import type { PaymentOut, PaymentStatus } from '../operations';
import { withFirstEntries } from '../../../../base/frontend/__tests__/app-menu';
import {
  business,
  EMPLOYEE,
  errorFrame,
  flush,
  itPaintsTheTabsItsSessionOpens,
  JAPANESE,
  type MountOptions,
  mountPayment,
  page,
  POLISH,
  RECORDER,
} from '../__tests__/mount-payment';
import CancelPaymentModal from '../components/CancelPaymentModal.vue';
import PaymentFormModal from '../components/PaymentFormModal.vue';
import PaymentsPage from './PaymentsPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'payment.payment.list';
const payment = (id: string, status: PaymentStatus, over: Partial<PaymentOut> = {}): PaymentOut => ({
  id,
  reference: `PAY-20261014-000${id}`,
  method_id: 'm1',
  method_name: 'BBVA account',
  payment_date: '2026-07-13',
  amount: 25000,
  currency: 'EUR',
  currency_decimals: 2,
  beneficiary_name: 'Proveedor Norte SL',
  beneficiary_iban: '',
  concept: '',
  status,
  supplier_invoice_ref: '',
  cancel_reason: '',
  approved_by: '',
  approved_at: null,
  sent_at: null,
  completed_at: null,
  cancelled_by: '',
  cancelled_at: null,
  created_by: 'Ana',
  updated_by: 'Ana',
  created_at: '2026-10-14T10:00:00Z',
  updated_at: '2026-10-14T10:00:00Z',
  ...over,
});
const DRAFT = payment('1', 'draft');
const APPROVED = payment('2', 'approved', { approved_by: 'Boss', approved_at: '2026-10-14T11:00:00Z' });
const SENT = payment('3', 'sent');
const COMPLETED = payment('4', 'completed', { amount: 1999, currency: 'JPY', currency_decimals: 0 });
const CANCELLED = payment('5', 'cancelled', { cancel_reason: 'Duplicated' });
const ROWS = [DRAFT, APPROVED, SENT, COMPLETED, CANCELLED];

async function setup(options: MountOptions = {}) {
  const m = await mountPayment(PaymentsPage, { path: '/payment/payments', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  /** A payment's cells in the table, by its id. */
  const cells = (id: string) => rowCells(m.wrapper, id);
  const action = (id: string) => prop<DataTableAction<PaymentOut>[]>('actions').find((a) => a.id === id)!;
  /** The actions a row offers, by their label. */
  const offered = (row: PaymentOut) =>
    prop<DataTableAction<PaymentOut>[]>('actions')
      .filter((a) => !a.hidden?.(row))
      .map((a) => (typeof a.label === 'function' ? a.label(row) : a.label));
  return { ...m, table, prop, cells, action, offered, list: () => m.params(OP), show: (data: unknown) => m.result(OP, data) };
}

describe('PaymentsPage', () => {
  it('follows the payments newest payment date first, with its columns', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ sort: '-payment_date', limit: 50, offset: 0 }]);
    await s.show(page(ROWS));
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Outgoing payments');
    expect(s.prop('searchPlaceholder')).toBe('Search reference…');
    expect(s.prop<{ add: string }>('labels').add).toBe('New payment');
    expect(s.prop<Array<{ key: string; label: string; hidden?: boolean }>>('columns').map((c) => [c.key, c.label, !!c.hidden])).toEqual([
      ['reference', 'Reference', false],
      ['payment_date', 'Date', false],
      ['beneficiary_name', 'Beneficiary', false],
      ['amount', 'Amount', false],
      ['status', 'Status', false],
      ['method_name', 'Method', true],
    ]);
    expect(s.cells('1')).toEqual(['PAY-20261014-0001', '07/13/2026', 'Proveedor Norte SL', '€250.00', 'Draft']);
    // A payment stored in another currency keeps painting in its own.
    expect(s.cells('4')[3]).toBe('¥1,999');
  });

  it('a cancelled payment shows its reason under the status', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const pills = s.wrapper.findAllComponents(StatusPill).map((p) => [p.props('label'), p.props('tone')]);
    expect(pills).toEqual([
      ['Draft', 'neutral'],
      ['Approved', 'info'],
      ['Sent', 'warning'],
      ['Completed', 'success'],
      ['Cancelled', 'danger'],
    ]);
    expect(s.cells('5')[4]).toContain('Reason: Duplicated');
  });

  it('filters on the server: the reference and the beneficiary by fragment, the dates, the amount in euros, the status', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const columns = s.prop<Array<{ key: string; filter?: { type: string; options?: Array<{ value: string; label: string }> } }>>('columns');
    expect(columns.map((c) => [c.key, c.filter?.type ?? null])).toEqual([
      ['reference', 'text'],
      ['payment_date', 'daterange'],
      ['beneficiary_name', 'text'],
      ['amount', 'range'],
      ['status', 'select'],
      ['method_name', null],
    ]);
    expect(columns[4].filter?.options?.map((o) => o.label)).toEqual(['Draft', 'Approved', 'Sent', 'Completed', 'Cancelled']);
    s.table().vm.$emit('filtersChange', {
      reference: '0003',
      payment_date_from: '2026-08-01',
      payment_date_to: '2026-08-31',
      beneficiary_name: 'norte',
      amount_from: '12',
      amount_to: '12,5',
      status: 'approved',
    });
    await flush();
    expect(s.list()).toEqual([
      {
        reference: '0003',
        payment_date_from: '2026-08-01',
        payment_date_to: '2026-08-31',
        beneficiary_name: 'norte',
        amount_min: 1200,
        amount_max: 1250,
        status: 'approved',
        sort: '-payment_date',
        limit: 50,
        offset: 0,
      },
    ]);
  });

  it('hands its table the payments with the filters, the search and the order of the list, never its page', async () => {
    const s = await setup();
    await s.show(page(ROWS, 120));
    s.table().vm.$emit('pageChange', 1);
    s.table().vm.$emit('filtersChange', { beneficiary_name: 'norte', amount_from: '12,5', status: 'sent' });
    s.table().vm.$emit('update:search', ' 0003 ');
    await flush();
    expect(s.prop('listQuery')).toEqual({
      operation: OP,
      params: { beneficiary_name: 'norte', amount_min: 1250, status: 'sent', search: '0003', sort: '-payment_date' },
    });
  });

  it('a date range with one end only bounds that end only (PAYMENT-F06)', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { payment_date_from: '2026-08-01' });
    await flush();
    expect(s.list()).toEqual([{ payment_date_from: '2026-08-01', sort: '-payment_date', limit: 50, offset: 0 }]);
    s.table().vm.$emit('filtersChange', { payment_date_to: '2026-08-31' });
    await flush();
    expect(s.list()).toEqual([{ payment_date_to: '2026-08-31', sort: '-payment_date', limit: 50, offset: 0 }]);
  });

  // flow: PAYMENT-F06 (Payments list: filters behind the funnel)
  it('keeps the column filters behind the funnel: no open filter row; «Apply» sends them (PAYMENT-F06)', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const testid = (id: string) => s.wrapper.find(`[data-testid="${id}"]`);
    expect(testid('payment-payments-filters-toggle').exists(), 'the funnel is in the toolbar').toBe(true);
    expect(testid('payment-payments-filters').exists(), 'no filter row open on arrival').toBe(false);
    await testid('payment-payments-filters-toggle').trigger('click');
    await flush();
    const panel = testid('payment-payments-filters-panel');
    expect(panel.exists()).toBe(true);
    const set = (name: string, event: string, value: string) =>
      panel.get(`[data-testid="payment-payments-filter-${name}"]`).element.dispatchEvent(new CustomEvent(event, { detail: { value } }));
    set('status', 'ionChange', 'approved');
    await pick(panel.get('[data-testid="payment-payments-filter-payment_date_from"]').element, '2026-08-01');
    set('amount_from', 'ionInput', '12,5');
    await flush();
    expect(s.list(), 'the panel edits a draft: nothing is asked before «Apply»').toEqual([{ sort: '-payment_date', limit: 50, offset: 0 }]);
    await panel.get('[data-testid="payment-payments-filters-apply"]').trigger('click');
    await flush();
    expect(s.list()).toEqual([{ payment_date_from: '2026-08-01', amount_min: 1250, status: 'approved', sort: '-payment_date', limit: 50, offset: 0 }]);
    expect(testid('payment-payments-filters-count').text()).toBe('3');
  });

  it('a list that cannot load says so in the table and offers «Retry», never «No payments.»', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    expect(s.prop('error')).toBe('The payments could not be loaded.');
    expect(s.prop<{ retry: string }>('labels').retry).toBe('Retry');
    expect(s.prop('rows')).toEqual([]);
    expect(s.wrapper.text()).not.toContain('No payments.');
  });

  it('that notice says its title once, then «Retry»: the page hands the same text as the reason (hub#1197)', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    const title = s.prop<{ loadError: string }>('labels').loadError;
    const notice = s.wrapper.get('[data-role="load-error"]');
    expect(notice.text().split(title).length - 1).toBe(1);
    expect(notice.find('.data-table__error-reason').exists()).toBe(false);
    expect(notice.find('[data-role="load-error-retry"]').exists()).toBe(true);
  });

  it('paints each amount in its payment’s currency with the decimals the server says: the forint has two (Intl: none)', async () => {
    const s = await setup({ business: business(POLISH) });
    await s.show(page([payment('6', 'draft', { amount: 125050, currency: 'HUF', currency_decimals: 2 }), payment('7', 'draft', { amount: 1250, currency: 'PLN' })]));
    expect(s.cells('6')[3].replace(/[\u00a0\u202f]/g, ' ')).toBe('Ft 1,250.50');
    expect(s.cells('7')[3].replace(/[\u00a0\u202f]/g, ' ')).toBe('zł 12.50');
  });

  it('the amount filter reads in the business’s currency: «12,50 zł» in Poland, «1.500» yen in Japan; a euro in Poland is left out', async () => {
    const pl = await setup({ business: business(POLISH) });
    pl.table().vm.$emit('filtersChange', { amount_from: '12,50 zł', amount_to: '13,50 €' });
    await flush();
    expect(pl.list()).toEqual([{ amount_min: 1250, sort: '-payment_date', limit: 50, offset: 0 }]);

    const jp = await setup({ business: business(JAPANESE) });
    jp.table().vm.$emit('filtersChange', { amount_from: '1.500' });
    await flush();
    expect(jp.list()).toEqual([{ amount_min: 1500, sort: '-payment_date', limit: 50, offset: 0 }]);
  });

  it('an amount bound that is not an amount is left out, never «from 0»', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { amount_from: 'abc' });
    await flush();
    expect(s.list()).toEqual([{ sort: '-payment_date', limit: 50, offset: 0 }]);
  });

  it('searches and sorts on the server; none at all says «No payments.», a search without rows «No results»', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No payments.');
    s.table().vm.$emit('sortChange', { sort: 'amount', dir: 'asc' });
    s.table().vm.$emit('update:search', 'norte');
    await flush();
    expect(s.list()).toEqual([{ search: 'norte', sort: 'amount', limit: 50, offset: 0 }]);
    await s.reopen();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('each row offers the step it can take, named by what it does, and Cancel while not finished', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(ROWS.map((row) => s.offered(row))).toEqual([
      ['Approve', 'Cancel payment'],
      ['Mark as sent', 'Cancel payment'],
      ['Mark as completed', 'Cancel payment'],
      [],
      [],
    ]);
  });

  it('a step sends its command; a refusal shows above the table', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(200, { ...DRAFT, status: 'approved' });
    s.table().vm.$emit('action', { actionId: 'advance', row: DRAFT });
    await flush();
    s.table().vm.$emit('action', { actionId: 'advance', row: APPROVED });
    await flush();
    s.table().vm.$emit('action', { actionId: 'advance', row: SENT });
    await flush();
    expect(s.sent().map((c) => [c.path, c.body])).toEqual([
      ['/api/payment/payments/approve', { id: '1' }],
      ['/api/payment/payments/mark_sent', { id: '2' }],
      ['/api/payment/payments/mark_completed', { id: '3' }],
    ]);
    const message = 'Only a draft payment can be approved; this one is Approved.';
    s.answer(409, { error: { code: 'payment.invalid_transition', message } });
    s.table().vm.$emit('action', { actionId: 'advance', row: DRAFT });
    await flush();
    const banner = s.wrapper.findAllComponents(InlineFeedback).find((b) => b.attributes('data-testid') === 'payment-payments-row-error');
    expect([banner?.props('heading'), banner?.text()]).toEqual(['The payment could not be changed', expect.stringContaining(message)]);
  });

  it('a payment that went past Draft shows who approved it under its status', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.cells('2')[4]).toContain('Approved by Boss');
    expect(s.cells('1')[4]).not.toContain('Approved by');
  });

  it('a double tap on a step sends it once, and the row says it is running', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(200, { ...DRAFT, status: 'approved' });
    s.table().vm.$emit('action', { actionId: 'advance', row: DRAFT });
    s.table().vm.$emit('action', { actionId: 'advance', row: DRAFT });
    expect(s.action('advance').loading?.(DRAFT)).toBe(true);
    expect(s.action('advance').loading?.(APPROVED)).toBe(false);
    await flush();
    expect(s.sent().map((c) => c.path)).toEqual(['/api/payment/payments/approve']);
    expect(s.action('advance').loading?.(DRAFT)).toBe(false);
  });

  it('Cancel payment opens its form with the row', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.table().vm.$emit('action', { actionId: 'cancel', row: APPROVED });
    await flush();
    const modal = s.wrapper.findComponent(CancelPaymentModal);
    expect([modal.props('open'), modal.props('payment')]).toEqual([true, APPROVED]);
  });

  it('«New payment» opens the form; a payment recorded from a later page brings the list back to the first one', async () => {
    const s = await setup();
    await s.show(page(ROWS, 120));
    s.table().vm.$emit('pageChange', 2);
    await flush();
    expect(s.list()).toEqual([{ sort: '-payment_date', limit: 50, offset: 100 }]);
    s.table().vm.$emit('add');
    await flush();
    const modal = s.wrapper.findComponent(PaymentFormModal);
    expect(modal.props('open')).toBe(true);
    modal.vm.$emit('created', DRAFT);
    await flush();
    expect(s.list()).toEqual([{ sort: '-payment_date', limit: 50, offset: 0 }]);
  });

  it('who records but does not approve sends and completes, but neither approves nor cancels', async () => {
    const s = await setup({ session: RECORDER });
    await s.show(page(ROWS));
    expect(s.prop('addable')).toBe(true);
    expect(ROWS.slice(0, 3).map((row) => s.offered(row))).toEqual([[], ['Mark as sent'], ['Mark as completed']]);
  });

  it('on a phone keeps the reference and the amount; the rest, the status last, waits under the row', async () => {
    layOutPhone();
    const s = await setup({ session: EMPLOYEE });
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Reference', 'Amount']);
    expect(await openRow(s.wrapper, DRAFT.id)).toMatchObject({ Date: '07/13/2026', Beneficiary: 'Proveedor Norte SL', Status: 'Draft', Method: 'BBVA account' });
  });

  it('an employee only looks', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(page(ROWS));
    expect(s.prop('addable')).toBe(false);
    expect(ROWS.map((row) => s.offered(row))).toEqual([[], [], [], [], []]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Pagos salientes');
    expect([s.prop('searchPlaceholder'), s.prop<{ add: string }>('labels').add]).toEqual(['Buscar referencia…', 'Nuevo pago']);
    expect(s.cells('1').slice(1).map((cell) => cell.replace(/[\u00a0\u202f]/g, ' '))).toEqual(['13/07/2026', 'Proveedor Norte SL', '250,00 €', 'Borrador']);
    expect(s.cells('2')[4]).toContain('Aprobado por Boss');
    expect(s.offered(APPROVED)).toEqual(['Marcar como enviado', 'Cancelar pago']);
  });
});

describe('PaymentsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('PaymentsPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(() => setup({ session: withFirstEntries(RECORDER, 1) }), [['payments', 'Payments']]);
});
