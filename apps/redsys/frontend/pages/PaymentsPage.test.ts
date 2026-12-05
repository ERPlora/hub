import { DataTable, EmptyState, FormModal } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { offeredRowActions, pressRowAction } from '@erplora/ui/testing/data-table';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BYE,
  EMPLOYEE,
  errorFrame,
  flush,
  itPaintsTheTabsItsSessionOpens,
  type MountOptions,
  mountRedsys,
} from '../__tests__/mount-redsys';
import { DETAIL, PAID, pageOf, REFUND_PENDING, UNCONFIRMED } from '../__tests__/payments';
import PaymentsPage from './PaymentsPage.vue';

const confirm = vi.hoisted(() => vi.fn());
vi.mock('@erplora/ui/components', async (original) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(original, confirm),
);

const OP = 'redsys.payment.list';
const DETAIL_OP = 'redsys.payment.get';
const PRINT = '/api/redsys/payments/print_receipt';
const PAID_PATH = '/api/redsys/payments/mark_paid';
const NOT_PAID_PATH = '/api/redsys/payments/mark_not_paid';
const RETRY = '/api/redsys/refunds/retry';
const MARK_DONE = '/api/redsys/refunds/mark_done';

async function setup(options: MountOptions = {}) {
  const m = await mountRedsys(PaymentsPage, options);
  const call = await m.live();
  const table = () => m.wrapper.findComponent(DataTable);
  const props = () => table().props() as { loading: boolean; columns: { key: string }[]; error?: string };
  const show = async (rows = [PAID], rev = 1) => {
    await m.result(OP, pageOf(rows), {}, rev);
    await flush();
  };
  return { ...m, call, table, props, show };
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
    expect(s.params(OP)).toEqual([{ limit: 50, offset: 0 }]);
    expect(s.props().loading).toBe(true);
    await s.show([PAID, { ...PAID, id: 'p4', refunded: 550, status: 'partly_refunded' }]);
    expect(s.props().loading).toBe(false);
    expect(s.props().columns.map((column) => column.key)).toEqual([
      'created_at',
      'title',
      'amount',
      'order_number',
      'status',
      'receipt_pending',
    ]);
    expect(s.wrapper.text()).toContain('Table 4');
    expect(s.wrapper.text()).toContain('261200000001');
    expect(s.wrapper.text()).toContain('To print');
    expect(s.wrapper.text()).toContain('Refunded €5.50');
  });

  it('searches and filters on the server, starting again from the first page', async () => {
    const s = await setup();
    await s.show();
    s.table().vm.$emit('update:search', 'table 4');
    s.table().vm.$emit('update:filters', { status: 'paid' });
    await s.reopen();
    expect(s.params(OP)).toContainEqual({ search: 'table 4', status: 'paid', limit: 50, offset: 0 });
  });

  it('has an empty state, and another one for a search or filter without matches', async () => {
    const s = await setup();
    await s.show([]);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No online payments yet');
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

  it('replaces the list with the reason when the app is off or the person cannot see it', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'permission_denied'));
    await flush();
    expect(s.table().exists()).toBe(false);
    expect(s.inDoc('redsys-payments-blocked')?.textContent).toContain('You do not have permission');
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
    s.table().vm.$emit('rowClick', PAID);
    await flush();
    expect(s.params(DETAIL_OP)).toEqual([{ id: PAID.id }]);
    await s.result(DETAIL_OP, DETAIL, { id: PAID.id });
    expect(s.wrapper.findComponent(FormModal).props('title')).toBe('Table 4');
  });
});

describe('PaymentsPage: row actions', () => {
  it('offers printing to anyone who sees a payment with a sale', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show([PAID, UNCONFIRMED]);
    expect(offeredRowActions(s.wrapper, PAID.id)).toEqual(['print']);
    expect(offeredRowActions(s.wrapper, UNCONFIRMED.id)).toEqual([]);
  });

  it('offers both decisions only on an unconfirmed payment of someone who can decide', async () => {
    const s = await setup();
    await s.show([PAID, UNCONFIRMED]);
    expect(offeredRowActions(s.wrapper, PAID.id)).toEqual(['print']);
    expect(offeredRowActions(s.wrapper, UNCONFIRMED.id)).toEqual(['mark-paid', 'mark-not-paid']);
  });

  it('prints through the existing operation and says which printer took it', async () => {
    const s = await setup();
    await s.show();
    s.answer(200, { queued: true, job_id: 'j1', printer: 'Till' });
    await pressRowAction(s.wrapper, PAID.id, 'print');
    await flush();
    expect(s.sent().map((call) => [call.method, call.path, call.body])).toEqual([
      ['POST', PRINT, { id: PAID.id }],
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Sent to Till.');
  });

  it.each([
    ['mark-paid', PAID_PATH, 'paid', 'Mark as paid'],
    ['mark-not-paid', NOT_PAID_PATH, 'not_paid', 'Mark as not paid'],
  ])('%s asks first and only a yes calls its operation', async (action, path, status, label) => {
    confirm.mockResolvedValue(false);
    const s = await setup();
    await s.show([UNCONFIRMED]);
    await pressRowAction(s.wrapper, UNCONFIRMED.id, action);
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ confirmLabel: label }));
    expect(s.sent()).toEqual([]);

    confirm.mockResolvedValue(true);
    s.answer(200, { id: UNCONFIRMED.id, status });
    await pressRowAction(s.wrapper, UNCONFIRMED.id, action);
    await flush();
    expect(s.sent().at(-1)).toMatchObject({ method: 'POST', path, body: { id: UNCONFIRMED.id } });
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

  it('offers refund actions in a row only when its detail has exactly one refund to settle', async () => {
    const s = await setup();
    s.answerBy({ '/api/redsys/payments/detail': [200, { ...DETAIL, ...REFUND_PENDING, refunds: DETAIL.refunds }] });
    await s.show([REFUND_PENDING]);
    expect(offeredRowActions(s.wrapper, REFUND_PENDING.id)).toEqual(['print', 'retry', 'mark-done']);
  });

  it('retries one refund by its own id, without confirmation when Redsys refused it', async () => {
    const s = await setup();
    s.answerBy({
      '/api/redsys/payments/detail': [200, { ...DETAIL, ...REFUND_PENDING }],
      [RETRY]: [200, { id: REFUND_PENDING.id, status: 'refund_pending' }],
    });
    await s.show([REFUND_PENDING]);
    await pressRowAction(s.wrapper, REFUND_PENDING.id, 'retry');
    await flush();
    expect(confirm).not.toHaveBeenCalled();
    expect(s.sent().filter((call) => call.path === RETRY).at(-1)?.body).toEqual({ id: 'r1' });
  });

  it('warns before retrying a refund without an answer, and confirms marking one as returned', async () => {
    confirm.mockResolvedValue(true);
    const s = await setup();
    const refunds = [{ ...DETAIL.refunds[0], response_code: '' }];
    s.answerBy({
      '/api/redsys/payments/detail': [200, { ...DETAIL, ...REFUND_PENDING, refunds }],
      [RETRY]: [200, { id: REFUND_PENDING.id, status: 'refund_pending' }],
      [MARK_DONE]: [200, { id: REFUND_PENDING.id, status: 'refunded' }],
    });
    await s.show([REFUND_PENDING]);
    await pressRowAction(s.wrapper, REFUND_PENDING.id, 'retry');
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ tone: 'warning' }));
    await pressRowAction(s.wrapper, REFUND_PENDING.id, 'mark-done');
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ confirmLabel: 'Mark as returned', tone: 'warning' }));
    expect(s.sent().filter((call) => call.path === MARK_DONE).at(-1)?.body).toEqual({ id: 'r1' });
  });
});
