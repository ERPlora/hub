// The order a table's customers sent from its QR, opened from its table in «Choose table» (ONLINE_ORDER-F05, SALE-F19):
// its table, when it came in on the business's clock, its dishes and its total. «Accept» and «Reject» call Online
// orders by the name of its operations with the server's own session, «Reject» once confirmed; their refusals stay in
// the sheet in the server's words. Once nothing of the table waits, the sheet closes.
import { toastSuccess } from '@erplora/ui/shell';
import type { SessionMe } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { business, click, settle } from '../../__tests__/mount-sale';
import type { WaitingOrder } from '../../composables/pos/useWaitingOrders';
import { mountOpenSheet } from './__tests__/open-sheet';
import { DECIDER, waitingOrder } from './__tests__/waiting-orders';
import TableOrderSheet from './TableOrderSheet.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

beforeEach(() => {
  mocks.confirm.mockReset();
  vi.mocked(toastSuccess).mockClear();
});

async function setup(orders: WaitingOrder[], options: { session?: SessionMe; locale?: 'en' | 'es'; timezone?: string } = {}) {
  const shown = ref(orders);
  const m = await mountOpenSheet(TableOrderSheet, () => ({ orders: shown.value }), {
    locale: options.locale ?? 'es',
    session: options.session ?? DECIDER,
    business: business({ timezone: options.timezone ?? 'Europe/Madrid' }),
  });
  /** The checks the window handed to the till. */
  const taken = () => (m.wrapper.findComponent(TableOrderSheet).emitted('accepted') ?? []).map(([check]) => check);
  return { ...m, shown, taken };
}

describe('TableOrderSheet: the order', () => {
  it('says its table and zone, when it came in on the business’s clock, its dishes and its total', async () => {
    const order = waitingOrder({
      lines: [
        { name: 'Croquetas', quantity: '2.000', unit: 'ud', picks: ['Alioli', 'Brava'], notes: 'Sin sal' },
        { name: 'Gambas', quantity: '0.350', unit: 'kg', picks: [], notes: '' },
      ],
      total: 2150,
    });
    // A business in New York: its clock, never the device's.
    const m = await setup([order], { timezone: 'America/New_York' });
    const id = `pos-table-order-${order.id}`;
    expect(m.find('pos-table-order-title').text()).toBe('Mesa 4 · Terrace');
    expect(m.find(`${id}-time`).text()).toBe('Llegó a las 15:05');
    const line = (index: number) => m.find(`${id}-line-${index}`);
    expect(line(0).find('.ep-order-ticket__qty').text()).toBe('2×');
    expect(line(0).find('.ep-order-ticket__name').text()).toBe('Croquetas');
    expect(line(0).find('.ep-order-ticket__modifiers').text()).toBe('Alioli, Brava');
    expect(line(0).find('.ep-order-ticket__dish-note').text()).toBe('Sin sal');
    expect(line(1).find('.ep-order-ticket__qty').text()).toBe('0,35 kg');
    expect(line(1).find('.ep-order-ticket__modifiers').exists()).toBe(false);
    expect(line(1).find('.ep-order-ticket__dish-note').exists()).toBe(false);
    expect(m.find(`${id}-total`).text().replace(/\s/g, ' ')).toBe('Total 21,50 €');
  });

  it('a table out of any zone is named by its number alone', async () => {
    const m = await setup([waitingOrder({ zone_name: null })], { locale: 'en' });
    expect(m.find('pos-table-order-title').text()).toBe('Table 4');
  });

  it('closes once nothing of the table waits any longer', async () => {
    const m = await setup([waitingOrder()]);
    m.shown.value = [];
    await settle();
    expect(m.open.value).toBe(false);
  });
});

describe('TableOrderSheet: deciding it', () => {
  it('«Accept» lets it through by Online orders’ operation and closes the sheet', async () => {
    const order = waitingOrder();
    const m = await setup([order]);
    m.answer(200, { id: order.id, status: 'accepted', sale_order_id: 'o7' });
    await click(m.find(`pos-table-order-${order.id}-accept`).element);
    expect(m.posts()).toEqual([['/api/online_order/orders/accept', { id: order.id }]]);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Pedido de la mesa 4 aceptado.');
    expect(m.open.value).toBe(false);
    expect(m.taken()).toEqual(['o7']);
  });

  it('the list that drops the accepted order before the server answers does not lose the table’s check', async () => {
    const order = waitingOrder();
    const m = await setup([order]);
    let answer!: (response: Response) => void;
    m.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await click(m.find(`pos-table-order-${order.id}-accept`).element);
    m.shown.value = [];
    await settle();
    expect([m.open.value, m.taken()]).toEqual([false, []]);
    answer(Response.json({ id: order.id, status: 'accepted', sale_order_id: 'o7' }));
    await settle();
    expect(m.taken()).toEqual(['o7']);
  });

  it('with another order of the table waiting, the window stays for it and hands the check over once it is decided too', async () => {
    const [first, second] = [waitingOrder(), waitingOrder()];
    const m = await setup([first, second]);
    m.answer(200, { id: first.id, status: 'accepted', sale_order_id: 'o7' });
    await click(m.find(`pos-table-order-${first.id}-accept`).element);
    expect([m.open.value, m.taken()]).toEqual([true, []]);
    const disabled = (id: string) => (m.find(`pos-table-order-${id}-accept`).element as HTMLButtonElement).disabled;
    expect([disabled(first.id), disabled(second.id)]).toEqual([true, false]);

    mocks.confirm.mockResolvedValueOnce(true);
    m.answer(200, { id: second.id, status: 'rejected', sale_order_id: null });
    await click(m.find(`pos-table-order-${second.id}-reject`).element);
    await settle();
    expect([m.open.value, m.taken()]).toEqual([false, ['o7']]);
  });

  it('a window closed by hand forgets the check it accepted: another table’s rejection brings none', async () => {
    const [first, second, other] = [waitingOrder(), waitingOrder(), waitingOrder({ table_id: 't2', number: '5' })];
    const m = await setup([first, second]);
    m.answer(200, { id: first.id, status: 'accepted', sale_order_id: 'o7' });
    await click(m.find(`pos-table-order-${first.id}-accept`).element);
    m.open.value = false;
    await settle();
    m.shown.value = [other];
    m.open.value = true;
    await settle();
    mocks.confirm.mockResolvedValueOnce(true);
    m.answer(200, { id: other.id, status: 'rejected', sale_order_id: null });
    await click(m.find(`pos-table-order-${other.id}-reject`).element);
    await settle();
    expect([m.open.value, m.taken()]).toEqual([false, []]);
  });

  it('«Reject» asks first and rejects it only once confirmed', async () => {
    const order = waitingOrder();
    const m = await setup([order]);
    mocks.confirm.mockResolvedValueOnce(false);
    await click(m.find(`pos-table-order-${order.id}-reject`).element);
    expect(mocks.confirm).toHaveBeenCalledExactlyOnceWith({
      title: '¿Rechazar el pedido de la mesa 4?',
      message: 'Nada de él irá a la mesa ni a cocina. No se puede deshacer.',
      confirmLabel: 'Rechazar',
      tone: 'danger',
    });
    expect(m.posts()).toEqual([]);
    mocks.confirm.mockResolvedValueOnce(true);
    m.answer(200, { id: order.id, status: 'rejected', sale_order_id: null });
    await click(m.find(`pos-table-order-${order.id}-reject`).element);
    await settle();
    expect(m.posts()).toEqual([['/api/online_order/orders/reject', { id: order.id }]]);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Pedido de la mesa 4 rechazado.');
    expect(m.open.value).toBe(false);
    expect(m.taken()).toEqual([]);
  });

  it('a refusal stays in the sheet in the server’s words, one it did not word says the screen’s, until it opens again', async () => {
    const order = waitingOrder();
    const m = await setup([order]);
    m.answer(409, { error: { code: 'online_order.order_decided', message: 'Este pedido ya está decidido.' } });
    await click(m.find(`pos-table-order-${order.id}-accept`).element);
    expect(m.find('pos-table-order-error').text()).toBe('Este pedido ya está decidido.');
    expect(m.find('pos-table-order-error').attributes('role')).toBe('alert');
    expect(m.open.value).toBe(true);
    m.answer(500, { error: { code: 'internal_error', message: 'Boom' } });
    await click(m.find(`pos-table-order-${order.id}-accept`).element);
    expect(m.find('pos-table-order-error').text()).toBe('No se pudo decidir el pedido.');
    expect(toastSuccess).not.toHaveBeenCalled();
    m.open.value = false;
    await settle();
    m.open.value = true;
    await settle();
    expect(m.find('pos-table-order-error').exists()).toBe(false);
  });

  it('whoever may not decide the tables’ orders sees it without its buttons', async () => {
    const order = waitingOrder();
    const session = { ...DECIDER, permissions: DECIDER.permissions.filter((p) => p !== 'online_order.change_order') };
    const m = await setup([order], { session });
    expect(m.find(`pos-table-order-${order.id}-time`).exists()).toBe(true);
    expect(m.find(`pos-table-order-${order.id}-accept`).exists()).toBe(false);
    expect(m.find(`pos-table-order-${order.id}-reject`).exists()).toBe(false);
  });
});
