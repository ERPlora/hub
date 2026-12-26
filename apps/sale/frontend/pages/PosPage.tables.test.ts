// Sales & POS → Sell: the table of the check, with Tables on; a check seated at its table gives way to another without asking.
// The shell is loaded first, as in the till's other tests: it hooks Ionic's form controls before `@ionic/vue` defines them.
import '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { click, MANAGER, settle } from '../__tests__/mount-sale';
import { CHECK, freshEachTest, LUCIA, LUCIA_CARD, setup } from '../__tests__/pos-page';
import { line, order, settings } from '../components/pos/__tests__/fixtures';
import CartHeading from '../components/pos/CartHeading.vue';
import DirtyCheckDialog from '../components/pos/DirtyCheckDialog.vue';
import PosCart from '../components/pos/PosCart.vue';
import TableButton from '../components/pos/TableButton.vue';
import TablePicker from '../components/pos/TablePicker.vue';
import { CURRENT_CHECK_KEY } from '../composables/pos/useCurrentCheck';

freshEachTest();

describe('PosPage: the table of the check (SALE-F19)', () => {
  const TABLE_PERMISSIONS = ['table.view_table', 'table.add_session', 'table.view_session', 'table.change_session'];
  /** Tables is on in this business and the person sees the tables, seats and follows the table checks. */
  const WITH_TABLES = { ...MANAGER, permissions: [...MANAGER.permissions, ...TABLE_PERMISSIONS], apps: [{ label: 'table', state: 'on' as const }] };
  const without = (permission: string) => ({ ...WITH_TABLES, permissions: WITH_TABLES.permissions.filter((p) => p !== permission) });
  const TABLE_OPS = ['table.session.by_order', 'table.table.list', 'table.floor.status'] as const;
  const seatOf = (over: Record<string, unknown> = {}) => ({
    id: 's1',
    table_id: 't4',
    table_number: '4',
    zone_id: 'z1',
    zone_name: 'Terrace',
    order_id: 'o1',
    guests_count: 4,
    status: 'open',
    waiter_id: 'u1',
    waiter_name: 'Ana',
    opened_at: '2026-10-15T12:00:00+02:00',
    closed_at: null,
    notes: '',
    split_from_id: null,
    transferred_from_id: null,
    merged_into_id: null,
    paid_total: null,
    customer_id: null,
    customer_name: null,
    ...over,
  });

  it('without Tables on, or without the right to see the tables or seat, nothing about tables shows nor is followed', async () => {
    const sessions = [
      { ...WITH_TABLES, apps: [] },
      { ...WITH_TABLES, apps: [{ label: 'table', state: 'activating' as const }] },
      without('table.view_table'),
      without('table.add_session'),
    ];
    for (const session of sessions) {
      const s = await setup({ session });
      await s.addProduct();
      expect(s.find('pos-table-trigger').exists()).toBe(false);
      expect(s.find('pos-table-chip').exists()).toBe(false);
      for (const op of TABLE_OPS) expect(s.params(op), op).toEqual([]);
    }
  });

  it('with Tables on, the button is in the check’s bar; the check’s table is followed once there is a check', async () => {
    const s = await setup({ session: WITH_TABLES, locale: 'es' });
    expect(s.find('pos-table-trigger').attributes('aria-label')).toBe('Asignar mesa');
    for (const op of TABLE_OPS) expect(s.params(op), op).toEqual([]);
    await s.addProduct();
    expect(s.params('table.session.by_order')).toEqual([{ order_id: 'o1' }]);
    await s.result('table.session.by_order', { rows: [seatOf()] });
    expect(s.wrapper.findComponent(TableButton).props('tableNumber')).toBe('4');
    expect(s.find('pos-table-chip').text()).toBe('Mesa 4');
    expect(s.find('pos-check-context-empty').exists()).toBe(false);
  });

  it('the check’s follower and the table’s never share a key: the duplicate broke the till once a check opened', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const s = await setup({ session: WITH_TABLES });
      await s.addProduct();
      expect(s.params('table.session.by_order')).toEqual([{ order_id: 'o1' }]);
      const duplicates = warn.mock.calls.filter((call) => String(call[0]).includes('Duplicate keys'));
      expect(duplicates).toEqual([]);
    } finally {
      warn.mockRestore();
    }
  });

  it('without the right to see the table checks, the button stays but no table is followed', async () => {
    const s = await setup({ session: without('table.view_session') });
    await s.addProduct();
    expect(s.find('pos-table-trigger').exists()).toBe(true);
    expect(s.params('table.session.by_order')).toEqual([]);
  });

  it('the button opens «Choose table» with the check, its seat and its parked table check', async () => {
    const s = await setup({ session: WITH_TABLES });
    await s.addProduct();
    const seat = seatOf();
    await s.result('table.session.by_order', { rows: [seat] });
    expect(s.wrapper.findComponent(TablePicker).exists()).toBe(false);
    await click(s.find('pos-table-trigger').element);
    expect(s.wrapper.findComponent(TablePicker).props()).toMatchObject({ open: true, orderId: 'o1', seat, parked: null });
    await s.reopen();
    expect(s.params('table.table.list')).toHaveLength(1);
  });

  it('seated with no check yet: the check Tables opened goes on the till, with the customer already chosen', async () => {
    const s = await setup({ session: WITH_TABLES });
    s.wrapper.findComponent({ name: 'CustomerSearch' }).vm.$emit('update:modelValue', LUCIA);
    await settle();
    await click(s.find('pos-table-trigger').element);
    expect(s.wrapper.findComponent(TablePicker).props('orderId')).toBeNull();
    s.reply({ order_id: 'o9', customer_id: 'c1' });
    s.wrapper.findComponent(TablePicker).vm.$emit('seated', seatOf({ order_id: 'o9' }));
    await settle();
    await s.reopen();
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o9');
    expect(s.params('sale.order.get')).toEqual([{ order_id: 'o9' }]);
    expect(s.params('table.session.by_order')).toEqual([{ order_id: 'o9' }]);
    expect(s.writes()).toEqual([['/api/customer/orders/link', { order_id: 'o9', customer_id: 'c1' }]]);
    expect(s.wrapper.findComponent(CartHeading).props('customerName')).toBe('Lucía');
  });

  it('seated with no check yet at a reserved table: the till shows the customer Tables put on it, the reservation’s (TABLE-F28)', async () => {
    const s = await setup({ session: WITH_TABLES });
    await click(s.find('pos-table-trigger').element);
    s.answerBy({
      '/api/customer/orders/customer': [200, { order_id: 'o9', customer_id: 'c1' }],
      '/api/customer/customers/detail': [200, LUCIA_CARD],
    });
    s.wrapper.findComponent(TablePicker).vm.$emit('seated', seatOf({ order_id: 'o9' }));
    await settle();
    expect(s.sent().some((c) => c.path === '/api/customer/orders/customer' && c.query.order_id === 'o9')).toBe(true);
    expect(s.wrapper.findComponent(CartHeading).props('customerName')).toBe('Lucía');
    // The customer is the one Tables put on the check: the till links nobody.
    expect(s.writes()).toEqual([]);
  });

  it('seated with the check on screen: the till keeps it', async () => {
    const s = await setup({ session: WITH_TABLES });
    await s.addProduct();
    await click(s.find('pos-table-trigger').element);
    s.wrapper.findComponent(TablePicker).vm.$emit('seated', seatOf());
    await settle();
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
    expect(s.writes()).toEqual([['/api/sale/orders', { lines: [{ product_id: 'p1' }] }]]);
  });

  /** «Choose table» open on the till, and the order waiting at a table accepted into the check `id`. */
  async function acceptedAt(s: Awaited<ReturnType<typeof setup>>, id: string): Promise<void> {
    await click(s.find('pos-table-trigger').element);
    s.wrapper.findComponent(TablePicker).vm.$emit('accepted', id);
  }

  it('with no check on screen, a table’s order accepted in «Choose table» puts that table’s check on the till', async () => {
    const s = await setup({ session: WITH_TABLES });
    s.wrapper.findComponent({ name: 'CustomerSearch' }).vm.$emit('update:modelValue', LUCIA);
    await settle();
    s.answerBy({ '/api/customer/orders/customer': [200, { customer_id: null }] });
    await acceptedAt(s, 'o7');
    await settle();
    await s.reopen();
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o7');
    expect(s.params('sale.order.get')).toEqual([{ order_id: 'o7' }]);
    expect(s.params('table.session.by_order')).toEqual([{ order_id: 'o7' }]);
    // The table's check is its customers': the one chosen for a new check does not go with it.
    expect(s.writes()).toEqual([]);
    expect(s.wrapper.findComponent(CartHeading).props('customerName')).toBeNull();
  });

  type Rows = ReturnType<typeof seatOf>[];
  const O7 = order({ id: 'o7', label: 'Table 7', lines: [line({ id: 'l7' })] });

  /** A check with lines on the till (`o1`) whose table the till last heard is `heard` (`'unheard'`: it has heard
   *  nothing yet, as on a till just opened), and then another table's check (`o7`) is asked for: by the floor plan's
   *  address (TABLE-F11), from «Open checks» or accepting the table's order in «Choose table». Asked again where `o1` sits, Tables answers `now`. */
  async function anotherCheckWhileOn(heard: Rows | 'unheard', from: 'floor plan' | 'open checks' | 'its order', now: Rows | 'refused' = []) {
    const s = await setup({ session: WITH_TABLES });
    await s.addProduct();
    if (heard !== 'unheard') await s.result('table.session.by_order', { rows: heard });
    s.answerBy({
      '/api/sale/orders/detail': [200, O7],
      '/api/table/sessions/by_order': now === 'refused' ? [503, { error: { code: 'base.hub_busy', message: 'Busy' } }] : [200, { rows: now }],
      '/api/customer/orders/customer': [200, { customer_id: null }],
    });
    if (from === 'floor plan') await s.router.push('/sale/pos?order=o7');
    else if (from === 'its order') await acceptedAt(s, 'o7');
    else s.wrapper.findComponent(PosCart).vm.$emit('resume', { id: 'o7', label: 'Table 7' });
    await settle();
    await settle();
    await settle();
    return s;
  }
  const tablesAsked = (s: Awaited<ReturnType<typeof setup>>) =>
    s.sent().filter((call) => call.path === '/api/table/sessions/by_order').map((call) => call.query);

  it.each(['floor plan', 'open checks', 'its order'] as const)(
    'a check seated at its table gives way to another check at once, from the %s: it stays on its table, nothing is asked',
    async (from) => {
      const s = await anotherCheckWhileOn([seatOf()], from);
      expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(false);
      expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o7');
      expect(s.writes()).toEqual([['/api/sale/orders', { lines: [{ product_id: 'p1' }] }]]);
      expect(tablesAsked(s)).toEqual([]);
    },
  );

  const PARKED = seatOf({ status: 'parked', table_id: null, table_number: null });
  const REOPENED = 'has not heard yet where it sits (just opened)';
  const RESEATED = 'last heard it parked, while it was seated again at another table';
  it.each([
    [REOPENED, 'floor plan', 'unheard'],
    [RESEATED, 'floor plan', [PARKED]],
    [RESEATED, 'open checks', [PARKED]],
  ] as const)('a check at its table, on a till that %s, gives way at once from the %s: Tables is asked where it sits, nothing else', async (_, from, heard) => {
    const s = await anotherCheckWhileOn(heard === 'unheard' ? heard : [...heard], from, [seatOf({ table_id: 't6', table_number: '6' })]);
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(false);
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o7');
    // The floor plan's check was read to open it: it is on screen at once; one from «Open checks» comes live.
    expect(s.wrapper.findComponent(PosCart).props('order')?.id).toBe(from === 'floor plan' ? 'o7' : undefined);
    expect(s.writes()).toEqual([['/api/sale/orders', { lines: [{ product_id: 'p1' }] }]]);
    expect(tablesAsked(s)).toEqual([{ order_id: 'o1' }]);
  });

  it.each([
    ['no table', [], []],
    ['its table taken away', [PARKED], [PARKED, seatOf({ id: 's0', status: 'closed', table_id: 't5', table_number: '5' })]],
    ['its table unknown to a till that cannot reach Tables', [], 'refused'],
  ] as const)('a check with %s still asks before another check opens', async (_, heard, now) => {
    const s = await anotherCheckWhileOn([...heard], 'floor plan', now === 'refused' ? now : [...now]);
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(true);
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
    expect(tablesAsked(s)).toEqual([{ order_id: 'o1' }]);
  });

  it.each([
    ['at no table (a bar check) asks first', [], true],
    ['at its table gives way at once', [seatOf()], false],
  ] as const)('on a till mounted afresh by the floor plan’s address, the check it had with lines %s', async (_, now, asks) => {
    localStorage.setItem(CURRENT_CHECK_KEY, 'o1');
    const s = await setup({ session: WITH_TABLES, path: '/sale/pos?order=o7', ready: false });
    s.answerBy({
      '/api/sale/orders/detail': [200, O7],
      '/api/table/sessions/by_order': [200, { rows: [...now] }],
      '/api/customer/orders/customer': [200, { customer_id: null }],
    });
    await s.result('sale.pos_settings.get', settings());
    await settle();
    await s.reopen();
    await s.result('sale.order.get', CHECK, { order_id: 'o1' });
    await settle();
    await settle();
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(asks);
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe(asks ? 'o1' : 'o7');
  });

  it('a bar check with lines asks before the table’s accepted order takes the till, and «Cancel» keeps it', async () => {
    const s = await anotherCheckWhileOn([], 'its order');
    const dialog = s.wrapper.findComponent(DirtyCheckDialog);
    expect([dialog.props('open'), localStorage.getItem(CURRENT_CHECK_KEY)]).toEqual([true, 'o1']);
    dialog.vm.$emit('update:open', false);
    await settle();
    expect([dialog.props('open'), localStorage.getItem(CURRENT_CHECK_KEY)]).toEqual([false, 'o1']);
  });

  it('without the right to see the table checks, a check with lines asks before another opens, and Tables is not read', async () => {
    const s = await setup({ session: without('table.view_session') });
    await s.addProduct();
    s.answerBy({ '/api/sale/orders/detail': [200, O7], '/api/table/sessions/by_order': [200, { rows: [seatOf()] }] });
    await s.router.push('/sale/pos?order=o7');
    await settle();
    await settle();
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(true);
    expect(tablesAsked(s)).toEqual([]);
  });

  it('a charged check takes its table off the screen', async () => {
    const s = await setup({ session: WITH_TABLES });
    await s.addProduct();
    await s.result('table.session.by_order', { rows: [seatOf()] });
    expect(s.find('pos-table-chip').exists()).toBe(true);
    await click(s.find('pos-charge').element);
    s.wrapper.findComponent({ name: 'CheckoutSheet' }).vm.$emit('charged', { id: 'sale-1' }, []);
    await settle();
    expect(s.find('pos-table-chip').exists()).toBe(false);
    expect(s.wrapper.findComponent(TableButton).props('tableNumber')).toBeNull();
  });
});
