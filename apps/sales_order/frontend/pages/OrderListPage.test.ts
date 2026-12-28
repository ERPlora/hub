import { DataTable, DecimalInput, EmptyState } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { listQueryOf } from '@erplora/ui/testing/data-table';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import DeliverModal from '../components/DeliverModal.vue';
import OrderViewModal from '../components/OrderViewModal.vue';
import { expectClosedBeforeLeaving } from '../../../../base/frontend/__tests__/window-leaves';
import { flush, lineOut, mountSalesOrder, orderOut, orderRow, page, PRODUCT_GONE, refusedAndClosed, TAKER, VIEWER } from '../__tests__/mount-sales-order';
import OrderListPage from './OrderListPage.vue';

const confirm = vi.hoisted(() => vi.fn());
vi.mock('@erplora/ui/components', async (original) => (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(original, confirm));
beforeEach(() => confirm.mockReset());

const PENDING = orderRow();
const INVOICED = orderRow({ id: 'o137', number: 'P-2026-0137', status: 'invoiced', invoice_number: 'FACT-2026-000867', total_amount: 55520 });
const ESTIMATED = orderRow({ id: 'o141', number: 'P-2026-0141', estimated: true, total_amount: 34040, customer_name: '' });

async function setup(options: Record<string, unknown> = {}) {
  const m = await mountSalesOrder(OrderListPage, { path: '/sales_order/orders', locale: 'es', ...options });
  await m.live();
  await m.result('sales_order.order.list', page([PENDING, INVOICED, ESTIMATED]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = (name: string) => (table().props() as Record<string, unknown>)[name];
  const act = async (actionId: string, row = PENDING) => {
    table().vm.$emit('action', { actionId, row });
    await flush();
  };
  return { ...m, table, prop, act };
}

describe('OrderListPage (SALES_ORDER-F08 to F12)', () => {
  it('lists the orders newest first with their state, live, and downloads them as they are', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Pedidos de venta');
    expect(s.params('sales_order.order.list')).toEqual([{ sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'sales_order.order.list', params: { sort: 'created_at', dir: 'desc' } });
    const cells = s.wrapper.findAll('[data-testid="sales-order-order-total"]').map((cell) => cell.text().replace(/\s+/g, ' '));
    expect(cells).toEqual(['193,12 €', '555,20 €', '≈ 340,40 €']);
    expect(s.wrapper.findAll('[data-testid="sales-order-order-customer"]').map((cell) => cell.text())).toEqual(['Bar La Plaza', 'Bar La Plaza', 'Cliente borrado']);
  });

  it('offers to deliver, change and cancel only what is pending', async () => {
    const s = await setup();
    const actions = s.prop('actions') as { id: string; hidden?: (row: unknown) => boolean }[];
    const shown = (row: unknown) => actions.filter((action) => !action.hidden?.(row)).map((action) => action.id);
    expect(shown(PENDING)).toEqual(['view', 'deliver', 'repeat', 'change', 'cancel']);
    expect(shown(INVOICED)).toEqual(['view', 'repeat']);
  });

  it('does not offer to deliver and invoice to whoever may not issue invoices', async () => {
    const s = await setup({ session: TAKER });
    const actions = s.prop('actions') as { id: string; hidden?: (row: unknown) => boolean }[];
    expect(actions.filter((action) => !action.hidden?.(PENDING)).map((action) => action.id)).toEqual(['view', 'repeat', 'change', 'cancel']);
  });

  it('opens an order to see it', async () => {
    const s = await setup();
    await s.act('view');
    await s.reopen();
    await s.result('sales_order.order.get', orderOut());
    expect(s.wrapper.findComponent(OrderViewModal).props()).toMatchObject({ open: true, orderId: 'o142' });
    expect(s.params('sales_order.order.get')).toEqual([{ id: 'o142' }]);
  });

  it('an order’s window is out of the page while closed, and leaves only once it has closed, also to deliver it', async () => {
    const s = await setup({ answers: { '/api/sales_order/orders/detail': [200, orderOut()] } });
    expect(s.wrapper.findComponent(OrderViewModal).exists()).toBe(false);
    await s.act('view');
    await expectClosedBeforeLeaving(s.wrapper, OrderViewModal, () => s.wrapper.get('[data-testid="sales-order-view-close"]').trigger('click'));
    await s.act('view');
    await expectClosedBeforeLeaving(s.wrapper, OrderViewModal, () => s.wrapper.findComponent(OrderViewModal).vm.$emit('deliver', orderOut()));
    await flush();
    expect(s.wrapper.findComponent(DeliverModal).props('open')).toBe(true);
  });

  it('repeats an order or changes a pending one on the new order’s screen', async () => {
    const s = await setup();
    await s.act('repeat', INVOICED);
    expect(s.router.currentRoute.value.fullPath).toBe('/sales_order/new?repeat=o137');
    await s.act('change');
    expect(s.router.currentRoute.value.fullPath).toBe('/sales_order/new?change=o142');
  });

  it('cancels a pending order after asking', async () => {
    const s = await setup({ answers: { '/api/sales_order/orders/cancel': [200, orderOut({ status: 'cancelled' })] } });
    confirm.mockResolvedValue(true);
    await s.act('cancel');
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: '¿Cancelar P-2026-0142?', confirmLabel: 'Cancelar pedido', cancelLabel: 'Volver', tone: 'danger' }));
    expect(s.sent().find((call) => call.path === '/api/sales_order/orders/cancel')?.body).toEqual({ id: 'o142' });
  });

  it('left open past midnight, counts the days to pay from the new day, the one the invoice is dated', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-10T22:58:30Z'), toFake: ['Date', 'setInterval', 'clearInterval'] });
    try {
      const s = await setup();
      expect(s.wrapper.findComponent(DeliverModal).props('today')).toBe('2026-12-10');
      vi.advanceTimersByTime(120_000);
      await flush();
      expect(s.wrapper.findComponent(DeliverModal).props('today')).toBe('2026-12-11');
    } finally {
      vi.useRealTimers();
    }
  });

  it('delivers and invoices a pending order from its row', async () => {
    const s = await setup({
      answers: {
        '/api/sales_order/orders/detail': [200, orderOut()],
        '/api/sales_order/orders/deliver': [200, orderOut({ status: 'invoiced', invoice_number: 'FACT-2026-000871' })],
      },
    });
    await s.act('deliver');
    await flush();
    const modal = s.wrapper.findComponent(DeliverModal);
    expect(modal.props('open')).toBe(true);
    modal.vm.$emit('confirm', { payment: 'credit', days: 15 });
    await flush();
    expect(s.sent().find((call) => call.path === '/api/sales_order/orders/deliver')?.body).toMatchObject({ id: 'o142', payment: 'credit', days: 15 });
  });

  it('says in the delivery that the VAT of the order changed since it was taken', async () => {
    const s = await setup({ answers: { '/api/sales_order/orders/detail': [200, orderOut({ tax_changed: true })] } });
    await s.act('deliver');
    await flush();
    expect(s.wrapper.findComponent(DeliverModal).props('taxChanged')).toBe(true);
  });

  it('invoices nothing of an order changed by someone else while its delivery was open, and shows it as it is now', async () => {
    const loin = lineOut({ id: 'l2', product_id: 'p17', name: 'Lomo', unit: 'kg', weighed: true, box_weight: '5.000', unit_price: 810, tax_rate: '10.00', boxes: 2, amount: 8100 });
    const reads = [orderOut({ lines: [lineOut(), loin] }), orderOut({ version: 2, lines: [lineOut({ boxes: 2, amount: 3192 }), loin] })];
    const s = await setup({
      answers: {
        '/api/sales_order/orders/detail': () => Response.json(reads.length > 1 ? reads.shift() : reads[0]),
        '/api/sales_order/orders/deliver': [409, { error: { code: 'sales_order.order_changed', message: 'Este pedido ha cambiado mientras se entregaba.' } }],
      },
    });
    await s.act('deliver');
    await flush();
    const modal = () => s.wrapper.findComponent(DeliverModal);
    const draft = () => modal().props('draft') as { figures: { value: { total: number } }; weightsIn: () => unknown[]; setKilos: (id: string, kilos: string) => void };
    draft().setKilos('p17', '10,35');
    modal().vm.$emit('confirm', { payment: 'cash', days: 30 });
    await flush();
    await flush();
    expect(s.sent().find((call) => call.path === '/api/sales_order/orders/deliver')?.body).toMatchObject({ id: 'o142', order_version: 1 });
    expect([modal().props('open'), modal().props('error')?.code]).toEqual([true, 'sales_order.order_changed']);
    expect(draft().figures.value.total).toBe(3192 + 670 + 8384 + 838);
    expect(draft().weightsIn()).toEqual([{ product_id: 'p17', kilos: '10.35' }]);
    modal().vm.$emit('confirm', { payment: 'cash', days: 30 });
    await flush();
    expect(s.sent().filter((call) => call.path === '/api/sales_order/orders/deliver').map((call) => (call.body as { order_version: number }).order_version)).toEqual([1, 2]);
  });

  describe('the kilos weighed in a delivery closed without invoicing, opened again from its row (SALES_ORDER-F07)', () => {
    const loin = (boxes: number) =>
      lineOut({ id: 'l2', product_id: 'p17', name: 'Lomo', unit: 'kg', weighed: true, box_weight: '5.000', unit_price: 810, tax_rate: '10.00', boxes, amount: 810 * 5 * boxes });

    /** The delivery of the pending order opened, its loin weighed at 10,35 kg and closed; `reads` are what reading the
     *  order answers, one after another. */
    async function weighedAndClosed(reads: ReturnType<typeof orderOut>[]) {
      const s = await setup({ answers: { '/api/sales_order/orders/detail': () => Response.json(reads.length > 1 ? reads.shift() : reads[0]) } });
      const modal = () => s.wrapper.findComponent(DeliverModal);
      await s.act('deliver');
      await flush();
      modal().findComponent(DecimalInput).vm.$emit('update:modelValue', '10,35');
      await flush();
      modal().vm.$emit('update:open', false);
      await flush();
      /** What the delivery shows once opened again from the row of `row`. */
      const openedAgain = async (row = PENDING) => {
        await s.act('deliver', row);
        await flush();
        return { weights: (modal().props('draft') as { weightsIn: () => unknown[] }).weightsIn(), field: modal().findComponent(DecimalInput).props('modelValue') };
      };
      return { ...s, openedAgain };
    }

    it('keeps them while the line has the same boxes', async () => {
      const s = await weighedAndClosed([orderOut({ lines: [lineOut(), loin(2)] })]);
      expect(await s.openedAgain()).toEqual({ weights: [{ product_id: 'p17', kilos: '10.35' }], field: '10,35' });
    });

    it('opened for another order with the same product, starts it unweighed', async () => {
      const other = { id: 'o143', number: 'P-2026-0143' };
      const s = await weighedAndClosed([orderOut({ lines: [lineOut(), loin(2)] }), orderOut({ ...other, lines: [loin(2)] })]);
      expect(await s.openedAgain(orderRow(other))).toEqual({ weights: [], field: '' });
    });

    it('weighs the line again if someone changed its boxes meanwhile', async () => {
      const s = await weighedAndClosed([orderOut({ lines: [lineOut(), loin(2)] }), orderOut({ version: 2, lines: [lineOut(), loin(3)] })]);
      expect(await s.openedAgain()).toEqual({ weights: [], field: '' });
    });
  });

  it('opens the delivery of another order without the notice of the one that could not be invoiced (hub#4749)', async () => {
    const s = await setup({
      answers: {
        '/api/sales_order/orders/detail': [200, orderOut()],
        '/api/sales_order/orders/deliver': [409, { error: PRODUCT_GONE }],
      },
    });
    const modal = () => s.wrapper.findComponent(DeliverModal);
    await s.act('deliver');
    expect(await refusedAndClosed(s.wrapper)).toMatchObject(PRODUCT_GONE);

    s.answerBy({ '/api/sales_order/orders/detail': [200, orderOut({ id: 'o143', number: 'P-2026-0143', customer_name: 'Inés Cobo' })] });
    await s.act('deliver', orderRow({ id: 'o143', number: 'P-2026-0143', customer_name: 'Inés Cobo' }));
    await flush();
    expect([modal().props('open'), modal().props('number'), modal().props('error')]).toEqual([true, 'P-2026-0143', null]);
  });

  it('filters by state on the server, from the first page', async () => {
    const s = await setup();
    s.table().vm.$emit('pageChange', 2);
    await flush();
    s.table().vm.$emit('filtersChange', { status: 'pending' });
    await flush();
    expect(s.params('sales_order.order.list')).toEqual([{ status: 'pending', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.prop('filters')).toEqual({ status: 'pending' });
  });

  it('the rows-per-page chooser changes how many orders the server gives, from the first page', async () => {
    const s = await setup();
    s.table().vm.$emit('pageChange', 2);
    await flush();
    s.table().vm.$emit('pageSizeChange', 25);
    await flush();
    expect(s.params('sales_order.order.list')).toEqual([{ sort: 'created_at', dir: 'desc', limit: 25, offset: 0 }]);
    expect(s.prop('pageSize')).toBe(25);
  });

  it('says there are no orders yet, and offers nothing to whoever only sees them', async () => {
    const s = await setup({ session: VIEWER });
    await s.result('sales_order.order.list', page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('Todavía no hay pedidos');
    expect((s.prop('actions') as { id: string }[]).map((action) => action.id)).toEqual(['view']);
  });
});
