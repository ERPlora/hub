import { DataTable, EmptyState } from '@erplora/ui/components';
import type { SessionMe } from '@erplora/ui/shell';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, offeredRowActions, openRow, pressRowAction } from '@erplora/ui/testing/data-table';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BYE,
  EMPLOYEE,
  errorFrame,
  flush,
  itPaintsTheTabsItsSessionOpens,
  type MountOptions,
  mountRedsys,
  OWNER,
} from '../__tests__/mount-redsys';
import { DETAIL, PAID, pageOf, REFUND, REFUND_PENDING, UNCONFIRMED } from '../__tests__/payments';
import PaymentDetailModal from '../components/PaymentDetailModal.vue';
import PaymentPrintJob from '../components/PaymentPrintJob.vue';
import PaymentsPage from './PaymentsPage.vue';
import { layOutPhone, layOutTables } from '../../../../frontend/testing/table-box';

const confirm = vi.hoisted(() => vi.fn());
vi.mock('@erplora/ui/components', async (original) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(original, confirm),
);

const OP = 'redsys.payment.list';
const DETAIL_PATH = '/api/redsys/payments/detail';
const PRINT = '/api/redsys/payments/print_receipt';
const PAID_PATH = '/api/redsys/payments/mark_paid';
const NOT_PAID_PATH = '/api/redsys/payments/mark_not_paid';
const RETRY = '/api/redsys/refunds/retry';
const MARK_DONE = '/api/redsys/refunds/mark_done';
const ONE_TO_SETTLE = { ...DETAIL, ...REFUND_PENDING, refunds: [REFUND] };

async function setup(options: MountOptions = {}) {
  const m = await mountRedsys(PaymentsPage, options);
  const call = await m.live();
  const table = () => m.wrapper.findComponent(DataTable);
  const props = () => table().props() as { loading: boolean; columns: { key: string; sortable?: boolean }[]; error?: string };
  const show = async (rows = [PAID], rev = 1) => {
    await m.result(OP, pageOf(rows), {}, rev);
    await flush();
  };
  const reads = () => m.sent().filter((sent) => sent.path === DETAIL_PATH);
  const calls = (path: string) => m.sent().filter((sent) => sent.path === path);
  return { ...m, call, table, props, show, reads, calls };
}

beforeEach(() => {
  confirm.mockReset();
  vi.mocked(toastError).mockClear();
  vi.mocked(toastSuccess).mockClear();
});

describe('PaymentsPage: the live list', () => {
  itPaintsTheTabsItsSessionOpens(() => setup(), [
    ['payments', 'Online payments'],
    ['settings', 'Settings'],
  ]);

  it('asks for the newest page and paints when, check, amount, order, status and receipt', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.props().loading).toBe(true);
    await s.show([PAID, { ...PAID, id: 'p4', refunded: 550, status: 'partly_refunded', receipt_pending: false }, UNCONFIRMED]);
    expect(s.props().loading).toBe(false);
    expect(s.props().columns.map((column) => column.key)).toEqual(['created_at', 'title', 'amount', 'order_number', 'status', 'receipt_pending']);
    const text = s.wrapper.text();
    for (const shown of ['Table 4', '261200000001', '€25.50', 'Paid', 'To print', 'Printed', 'Refunded €5.50', 'Unconfirmed', '—']) {
      expect(text, shown).toContain(shown);
    }
  });

  it('on a phone keeps when and the status; the check, the amount, the receipt and the order wait under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show([PAID]);
    expect(columnHeaders(s.wrapper)).toEqual(['When', 'Status']);
    expect(Object.keys(await openRow(s.wrapper, PAID.id))).toEqual(['Check', 'Amount', 'Order', 'Receipt']);
    layOutTables(560);
    const wider = await setup();
    await wider.show([PAID]);
    expect(columnHeaders(wider.wrapper)).toEqual(['When', 'Check', 'Amount', 'Status']);
  });

  it('searches and filters by status on the server, starting again from the first page', async () => {
    const s = await setup();
    await s.show();
    s.table().vm.$emit('update:search', 'table 4');
    s.table().vm.$emit('update:filters', { status: 'paid' });
    await s.reopen();
    expect(s.params(OP)).toContainEqual({ search: 'table 4', status: 'paid', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
  });

  it('hands its table the payments with the search, the status and the order of the list, never its page', async () => {
    const s = await setup();
    await s.show();
    s.table().vm.$emit('pageChange', 1);
    s.table().vm.$emit('update:search', ' table 4 ');
    s.table().vm.$emit('update:filters', { status: 'unconfirmed' });
    s.table().vm.$emit('sortChange', { sort: 'amount', dir: 'asc' });
    await s.reopen();
    expect((s.table().props() as Record<string, unknown>).listQuery).toEqual({
      operation: OP,
      params: { status: 'unconfirmed', search: 'table 4', sort: 'amount', dir: 'asc' },
    });
  });

  it('«Receipt» downloads in the words of the screen; a payment without a sale has no receipt and downloads empty', async () => {
    const s = await setup();
    await s.show();
    const receipt = s.props().columns.find((column) => column.key === 'receipt_pending') as { exportOptions?: unknown };
    expect(receipt.exportOptions).toEqual([
      { value: 'true', label: 'To print' },
      { value: 'false', label: 'Printed' },
    ]);
  });

  it('sorts on the server by when, check, amount, order and status, from the first page', async () => {
    const s = await setup();
    await s.show();
    expect(s.props().columns.filter((c) => c.sortable).map((c) => c.key)).toEqual(['created_at', 'title', 'amount', 'order_number', 'status']);
    s.table().vm.$emit('sortChange', { sort: 'amount', dir: 'asc' });
    await s.reopen();
    expect(s.params(OP)).toContainEqual({ sort: 'amount', dir: 'asc', limit: 50, offset: 0 });
    expect(s.props()).toMatchObject({ sort: 'amount', sortDir: 'asc' });
  });

  it('has an empty state, and another one for a search or filter without matches', async () => {
    const s = await setup();
    await s.show([]);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No online payments yet');
    expect(s.wrapper.findComponent(EmptyState).props('message')).toBe("They will show up here when a customer pays from their table's QR.");
    s.table().vm.$emit('update:search', 'missing');
    await s.reopen();
    await s.show([], 2);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('says when the list fails and retries it', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    expect(s.props().error).toContain('boom');
    const streams = s.net.streams.length;
    s.table().vm.$emit('retry');
    await s.clock.advance(3000);
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });

  it('replaces the list with the reason when the person may not see it', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'permission_denied'));
    await flush();
    expect(s.table().exists()).toBe(false);
    expect(s.inDoc('redsys-payments-forbidden')?.textContent).toContain('You do not have permission.');
  });

  it('keeps the rows under «Reconnecting…» when the stream drops', async () => {
    const s = await setup();
    await s.show();
    s.call.push(BYE);
    await flush();
    expect(s.inDoc('redsys-payments-reconnecting')?.textContent).toContain('Reconnecting…');
    expect(s.wrapper.text()).toContain('Table 4');
  });

  it('opens the detail of the row touched', async () => {
    const s = await setup();
    await s.show();
    expect(s.wrapper.findComponent(PaymentDetailModal).exists()).toBe(false);
    s.table().vm.$emit('rowClick', PAID);
    await flush();
    const detail = s.wrapper.findComponent(PaymentDetailModal);
    expect([detail.props('paymentId'), detail.props('open')]).toEqual([PAID.id, true]);
    detail.vm.$emit('update:open', false);
    await flush();
    expect(s.wrapper.findComponent(PaymentDetailModal).exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([PAID]);
    const text = s.wrapper.text().replace(/\u00a0/g, ' ');
    for (const shown of ['Cuándo', 'Cuenta', 'Tique', 'Pagado', 'Por imprimir', '25,50 €']) expect(text, shown).toContain(shown);
  });
});

describe('PaymentsPage: turning on Online orders', () => {
  const ADMIN: SessionMe = { ...OWNER, permissions: [...OWNER.permissions, 'base.administer_hub'] };
  const off = (session: SessionMe): SessionMe => ({ ...session, apps: [{ label: 'online_order', state: 'off' }] });

  it('tells whoever may turn apps on that tables cannot pay while Online orders is off', async () => {
    const s = await setup({ session: off(ADMIN) });
    expect(s.inDoc('redsys-payments-online-order-off')?.textContent).toContain('Turn on Online orders so that tables can pay.');
  });

  it('says nothing to someone who may not turn apps on, nor with Online orders on', async () => {
    expect((await setup({ session: off(OWNER) })).inDoc('redsys-payments-online-order-off')).toBeNull();
    const on = { ...ADMIN, apps: [{ label: 'online_order', state: 'on' as const }] };
    expect((await setup({ session: on })).inDoc('redsys-payments-online-order-off')).toBeNull();
  });
});

describe('PaymentsPage: printing a receipt', () => {
  it('offers it to anyone who sees a payment with a sale, with the receipt icon', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show([PAID, UNCONFIRMED, REFUND_PENDING]);
    expect(offeredRowActions(s.wrapper, PAID.id)).toEqual(['print']);
    expect(offeredRowActions(s.wrapper, UNCONFIRMED.id)).toEqual([]);
    expect(offeredRowActions(s.wrapper, REFUND_PENDING.id)).toEqual(['print']);
    const { actions } = s.table().props() as { actions: { id: string; icon: string }[] };
    expect(actions.find((action) => action.id === 'print')?.icon).toBe('ion:receipt-outline');
  });

  it('runs one print job for the row, and another from the detail', async () => {
    const s = await setup();
    await s.show();
    s.answer(200, { queued: true, job_id: 'j1', printer: 'Till' });
    await pressRowAction(s.wrapper, PAID.id, 'print');
    await flush();
    expect(s.calls(PRINT).map((sent) => sent.body)).toEqual([{ id: PAID.id }]);
    expect(toastSuccess).toHaveBeenCalledWith('Sent to Till.');
    expect(s.wrapper.findComponent(PaymentPrintJob).exists()).toBe(false);

    s.table().vm.$emit('rowClick', PAID);
    await flush();
    s.wrapper.findComponent(PaymentDetailModal).vm.$emit('print');
    await flush();
    expect(s.calls(PRINT).map((sent) => sent.body)).toEqual([{ id: PAID.id }, { id: PAID.id }]);
  });
});

describe('PaymentsPage: deciding an unconfirmed payment', () => {
  it('offers both decisions only on an unconfirmed payment, to someone who can decide', async () => {
    const owner = await setup();
    await owner.show([PAID, UNCONFIRMED]);
    expect(offeredRowActions(owner.wrapper, PAID.id)).toEqual(['print']);
    expect(offeredRowActions(owner.wrapper, UNCONFIRMED.id)).toEqual(['mark-paid', 'mark-not-paid']);
    const employee = await setup({ session: EMPLOYEE });
    await employee.show([UNCONFIRMED]);
    expect(offeredRowActions(employee.wrapper, UNCONFIRMED.id)).toEqual([]);
  });

  it.each([
    ['mark-paid', PAID_PATH, 'paid', 'Mark as paid', 'Table 8 is marked as paid.'],
    ['mark-not-paid', NOT_PAID_PATH, 'not_paid', 'Mark as not paid', 'Table 8 is marked as not paid.'],
  ])('%s asks first, naming the check and its order, and only a yes runs it', async (action, path, status, label, done) => {
    confirm.mockResolvedValue(false);
    const s = await setup();
    await s.show([UNCONFIRMED]);
    await pressRowAction(s.wrapper, UNCONFIRMED.id, action);
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ confirmLabel: label }));
    expect(confirm.mock.calls[0][0].title).toContain('Table 8');
    expect(confirm.mock.calls[0][0].message).toContain(UNCONFIRMED.order_number);
    expect(s.sent()).toEqual([]);

    confirm.mockResolvedValue(true);
    s.answer(200, { id: UNCONFIRMED.id, status });
    await pressRowAction(s.wrapper, UNCONFIRMED.id, action);
    await flush();
    expect(s.sent().map((sent) => [sent.method, sent.path, sent.body])).toEqual([['POST', path, { id: UNCONFIRMED.id }]]);
    expect(toastSuccess).toHaveBeenCalledWith(done);
  });

  it('asks the same from the detail', async () => {
    confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([UNCONFIRMED]);
    s.answer(200, { id: UNCONFIRMED.id, status: 'paid' });
    s.table().vm.$emit('rowClick', UNCONFIRMED);
    await flush();
    s.wrapper.findComponent(PaymentDetailModal).vm.$emit('decide', 'mark-paid');
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ confirmLabel: 'Mark as paid' }));
    expect(s.calls(PAID_PATH).map((sent) => sent.body)).toEqual([{ id: UNCONFIRMED.id }]);
  });

  it('decides from the detail a payment the list no longer shows', async () => {
    confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([UNCONFIRMED]);
    s.answer(200, { id: UNCONFIRMED.id, status: 'not_paid' });
    s.table().vm.$emit('rowClick', UNCONFIRMED);
    await flush();
    await s.show([PAID], 2);
    s.wrapper.findComponent(PaymentDetailModal).vm.$emit('decide', 'mark-not-paid');
    await flush();
    expect(confirm.mock.calls[0]?.[0].title).toContain('Table 8');
    expect(confirm.mock.calls[0]?.[0].message).toContain(UNCONFIRMED.order_number);
    expect(s.calls(NOT_PAID_PATH).map((sent) => sent.body)).toEqual([{ id: UNCONFIRMED.id }]);
  });

  it('a refused decision shows the server’s reason', async () => {
    confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([UNCONFIRMED]);
    s.answer(409, { error: { code: 'redsys.payment_decided', message: 'This payment is already decided.' } });
    await pressRowAction(s.wrapper, UNCONFIRMED.id, 'mark-paid');
    await flush();
    expect(toastError).toHaveBeenCalledWith('This payment is already decided.');
  });
});

describe('PaymentsPage: settling a refund', () => {
  it('offers retry and mark as returned on a payment with a refund pending, reading nothing until pressed', async () => {
    const s = await setup();
    await s.show([REFUND_PENDING]);
    expect(offeredRowActions(s.wrapper, REFUND_PENDING.id)).toEqual(['print', 'retry', 'mark-done']);
    expect(s.reads()).toEqual([]);
    const employee = await setup({ session: EMPLOYEE });
    await employee.show([REFUND_PENDING]);
    expect(offeredRowActions(employee.wrapper, REFUND_PENDING.id)).toEqual(['print']);
  });

  it('retries the one refund to settle by its own id, without asking when Redsys answered', async () => {
    const s = await setup();
    s.answerBy({ [DETAIL_PATH]: [200, ONE_TO_SETTLE], [RETRY]: [200, { id: REFUND_PENDING.id, status: 'refund_pending' }] });
    await s.show([REFUND_PENDING]);
    await pressRowAction(s.wrapper, REFUND_PENDING.id, 'retry');
    await flush();
    expect(s.reads().map((sent) => sent.query)).toEqual([{ id: REFUND_PENDING.id }]);
    expect(confirm).not.toHaveBeenCalled();
    expect(s.calls(RETRY).map((sent) => sent.body)).toEqual([{ id: REFUND.id }]);
    expect(toastSuccess).toHaveBeenCalledWith('The refund was asked of Redsys again.');
  });

  it('leaves out the refunds Redsys already made: the one left to settle is the one retried', async () => {
    const s = await setup();
    const made = { ...REFUND, id: 'r0', status: 'done' as const };
    s.answerBy({ [DETAIL_PATH]: [200, { ...ONE_TO_SETTLE, refunds: [made, REFUND] }], [RETRY]: [200, { id: REFUND_PENDING.id, status: 'refund_pending' }] });
    await s.show([REFUND_PENDING]);
    await pressRowAction(s.wrapper, REFUND_PENDING.id, 'retry');
    await flush();
    expect(s.calls(RETRY).map((sent) => sent.body)).toEqual([{ id: REFUND.id }]);
    expect(s.wrapper.findComponent(PaymentDetailModal).exists()).toBe(false);
  });

  it('warns before retrying a refund Redsys did not answer, which may have reached it', async () => {
    confirm.mockResolvedValue(false);
    const s = await setup();
    s.answerBy({ [DETAIL_PATH]: [200, { ...ONE_TO_SETTLE, refunds: [{ ...REFUND, response_code: '' }] }] });
    await s.show([REFUND_PENDING]);
    await pressRowAction(s.wrapper, REFUND_PENDING.id, 'retry');
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ confirmLabel: 'Retry', tone: 'warning' }));
    expect(confirm.mock.calls[0][0].message).toContain('twice');
    expect(s.calls(RETRY)).toEqual([]);
  });

  it('asks before marking a refund as returned, and only a yes runs it', async () => {
    confirm.mockResolvedValue(true);
    const s = await setup();
    s.answerBy({ [DETAIL_PATH]: [200, ONE_TO_SETTLE], [MARK_DONE]: [200, { id: REFUND_PENDING.id, status: 'refunded' }] });
    await s.show([REFUND_PENDING]);
    await pressRowAction(s.wrapper, REFUND_PENDING.id, 'mark-done');
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ confirmLabel: 'Mark as returned' }));
    expect(s.calls(MARK_DONE).map((sent) => sent.body)).toEqual([{ id: REFUND.id }]);
  });

  it('with more than one refund to settle, opens the detail to choose and runs nothing', async () => {
    const s = await setup();
    s.answerBy({ [DETAIL_PATH]: [200, { ...ONE_TO_SETTLE, refunds: [REFUND, { ...REFUND, id: 'r2' }] }] });
    await s.show([REFUND_PENDING]);
    await pressRowAction(s.wrapper, REFUND_PENDING.id, 'retry');
    await flush();
    expect(s.wrapper.findComponent(PaymentDetailModal).props('paymentId')).toBe(REFUND_PENDING.id);
    expect(s.calls(RETRY)).toEqual([]);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('a payment that cannot be read says why and runs nothing', async () => {
    const s = await setup();
    s.answerBy({ [DETAIL_PATH]: [404, { error: { code: 'redsys.payment_not_found', message: 'This online payment does not exist.' } }] });
    await s.show([REFUND_PENDING]);
    await pressRowAction(s.wrapper, REFUND_PENDING.id, 'mark-done');
    await flush();
    expect(toastError).toHaveBeenCalledWith('This online payment does not exist.');
    expect(s.calls(MARK_DONE)).toEqual([]);
  });

  it('settles the refund the detail names, and holds it while it runs', async () => {
    const s = await setup();
    let answered: (response: Response) => void = () => undefined;
    s.answerBy({ [RETRY]: () => new Promise<Response>((resolve) => (answered = resolve)) });
    await s.show([REFUND_PENDING]);
    s.table().vm.$emit('rowClick', REFUND_PENDING);
    await flush();
    const detail = () => s.wrapper.findComponent(PaymentDetailModal);
    detail().vm.$emit('settle', { refund: REFUND, action: 'retry' });
    await flush();
    expect(s.calls(RETRY).map((sent) => sent.body)).toEqual([{ id: REFUND.id }]);
    expect((detail().props('busy') as ReadonlySet<string>).has(REFUND.id)).toBe(true);
    answered(Response.json({ id: REFUND_PENDING.id, status: 'refund_pending' }));
    await flush();
    expect((detail().props('busy') as ReadonlySet<string>).has(REFUND.id)).toBe(false);
  });
});
