// Cart & Checkout → Carts (WORKBOOK «Pantallas · Carritos»; CART_CHECKOUT-F01, F05, F06, F12): the live
// `cart_checkout.cart.list` with Cart (its customer's email, else its session code), Session, Status, Items and Total,
// «Search session or email…», filters behind the funnel (session and email by fragment, the status by list, items and
// total from / to in the unit the column shows), newest first, 50 a page. «New cart» opens the form; each row offers «Abandon» (an active cart only)
// and «Delete» (confirmed), only to whoever may. The create form lives behind the table's «+»
// (erp-cart-checkout-carts), the status filters by list, the total paints in the cart's own currency, the range filters
// compare in the unit shown and a failed load offers Retry. The Total filter is typed in the business's currency, its
// country's (flow cart-checkout-business-currency), never in euros by default.
import { DataTable, type DataTableAction, EmptyState, InlineFeedback, StatusPill } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import type { CartOut, CartStatus } from '../operations';
import { withFirstEntries } from '../../../../base/frontend/__tests__/app-menu';
import {
  business,
  EMPLOYEE,
  errorFrame,
  flush,
  itPaintsTheTabsItsSessionOpens,
  mountCartCheckout,
  type MountOptions,
  page,
  POLISH,
  totalFilter,
} from '../__tests__/mount-cart-checkout';
import { itReadsAmountFiltersAsTheHub } from '../../../../base/frontend/__tests__/amount-filter';
import {
  expectNewestFirstInTheApp,
  filterTable,
  itFiltersOnApply,
  itReadsThePastedTotal,
  itSaysAnUnreadableTotalInThePanel,
  itTypesTheTotalInTheBusinessCurrency,
  tableFunnel,
  totals,
} from '../__tests__/list-page-checks';
import CartFormModal from '../components/CartFormModal.vue';
import CartsPage from './CartsPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutTables } from '../../../../frontend/testing/table-box';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

afterEach(() => mocks.confirm.mockReset());

const OP = 'cart_checkout.cart.list';
const cart = (id: string, status: CartStatus, over: Partial<CartOut> = {}): CartOut => ({
  id,
  session_token: `sess_${id}`,
  customer_email: `${id}@example.com`,
  customer_name: 'Ana García',
  status,
  total_items: '2.000',
  total_amount: 3150,
  currency: 'EUR',
  currency_decimals: 2,
  expires_at: null,
  last_activity_at: null,
  notes: '',
  abandon_reason: '',
  created_by: 'Ana',
  updated_by: 'Ana',
  created_at: '2026-10-14T10:00:00Z',
  updated_at: '2026-10-14T10:00:00Z',
  ...over,
});
const ACTIVE = cart('a1', 'active');
const ABANDONED = cart('a2', 'abandoned', { customer_email: '' });
const CONVERTED = cart('a3', 'converted', { total_items: '0.500', total_amount: 1999, currency: 'JPY', currency_decimals: 0 });
const EXPIRED = cart('a4', 'expired');
const ROWS = [ACTIVE, ABANDONED, CONVERTED, EXPIRED];

async function setup(options: MountOptions = {}) {
  const m = await mountCartCheckout(CartsPage, { path: '/cart_checkout/carts', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="cart-checkout-carts-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id') ?? '');
  const action = (id: string) => prop<DataTableAction<CartOut>[]>('actions').find((a) => a.id === id)!;
  const offered = (row: CartOut) =>
    prop<DataTableAction<CartOut>[]>('actions')
      .filter((a) => !a.hidden?.(row))
      .map((a) => (typeof a.label === 'function' ? a.label(row) : a.label));
  return { ...m, table, prop, rows, cells, action, offered, list: () => m.params(OP), show: (data: unknown) => m.result(OP, data) };
}

describe('CartsPage', () => {
  it('while the first page loads, the table paints the loading state and counts nothing', async () => {
    const s = await setup();
    expect(s.prop('loading')).toBe(true);
    expect(s.find('cart-checkout-carts-loading').exists()).toBe(true);
    expect(s.wrapper.text()).not.toMatch(/\b0 carts?\b/i);
    await s.show(page(ROWS));
    expect(s.prop('loading')).toBe(false);
    expect(s.find('cart-checkout-carts-loading').exists()).toBe(false);
  });

  it('follows the carts newest first, with its columns', async () => {
    const s = await setup();
    await expectNewestFirstInTheApp(s, page(ROWS));
    expect(s.prop('searchPlaceholder')).toBe('Search session or email…');
    expect(s.prop<{ add: string }>('labels').add).toBe('New cart');
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['customer_email', 'Cart'],
      ['session_token', 'Session'],
      ['status', 'Status'],
      ['total_items', 'Items'],
      ['total_amount', 'Total'],
    ]);
    expect(s.cells(0)).toEqual(['a1@example.com', 'sess_a1', 'Active', '2', '€31.50']);
  });

  it('paints each total in the cart’s own currency and the items without decorative zeros', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.cells(2).slice(3, 5)).toEqual(['0.5', '¥1,999']);
  });

  it('paints every status as its pill', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.wrapper.findAllComponents(StatusPill).map((p) => [p.props('label'), p.props('tone')])).toEqual([
      ['Active', 'info'],
      ['Abandoned', 'warning'],
      ['Converted', 'success'],
      ['Expired', 'neutral'],
    ]);
  });

  it('filters on the server: fragments, the status by list, items and total in the unit the column shows', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const columns = s.prop<Array<{ key: string; filter?: { type: string; options?: Array<{ value: string; label: string }> } }>>('columns');
    expect(columns.map((c) => [c.key, c.filter?.type ?? null])).toEqual([
      ['customer_email', null],
      ['session_token', 'text'],
      ['status', 'select'],
      ['total_items', 'range'],
      ['total_amount', 'range'],
    ]);
    // The email has a box of its own: the first column also paints the session code of a cart without one.
    expect(s.prop('filterFields')).toEqual([{ type: 'text', key: 'customer_email', label: 'Email' }]);
    expect(columns[2].filter?.options?.map((o) => [o.value, o.label])).toEqual([
      ['active', 'Active'],
      ['abandoned', 'Abandoned'],
      ['converted', 'Converted'],
      ['expired', 'Expired'],
    ]);
    s.table().vm.$emit('filtersChange', {
      session_token: 'sess',
      customer_email: 'ana',
      status: 'active',
      total_items_from: '2',
      total_items_to: '2,5',
      total_amount_from: '12',
      total_amount_to: '12,1',
    });
    await flush();
    expect(s.list()).toEqual([
      {
        session_token: 'sess',
        customer_email: 'ana',
        status: 'active',
        total_items_min: '2',
        total_items_max: '2.5',
        total_amount_min: 1200,
        total_amount_max: 1210,
        sort: '-created_at',
        limit: 50,
        offset: 0,
      },
    ]);
  });

  it('hands its table the carts with the filters, the search and the order of the list, never its page', async () => {
    const s = await setup();
    await s.show(page(ROWS, 120));
    s.table().vm.$emit('pageChange', 1);
    s.table().vm.$emit('filtersChange', { customer_email: 'ana', status: 'abandoned', total_amount_from: '12' });
    s.table().vm.$emit('sortChange', { sort: 'total_amount', dir: 'asc' });
    s.table().vm.$emit('update:search', ' sess_ ');
    await flush();
    expect(s.prop('listQuery')).toEqual({
      operation: 'cart_checkout.cart.list',
      params: { customer_email: 'ana', status: 'abandoned', total_amount_min: 1200, search: 'sess_', sort: 'total_amount' },
    });
  });

  itReadsThePastedTotal(setup, page(ROWS));

  it('a bound that is not a number is left out, never «from 0»', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { total_amount_from: 'abc', total_items_to: 'two' });
    await flush();
    expect(s.list()).toEqual([{ sort: '-created_at', limit: 50, offset: 0 }]);
  });

  it('searches and sorts on the server; none at all says «No carts.», a search without rows «No results»', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No carts.');
    s.table().vm.$emit('sortChange', { sort: 'total_amount', dir: 'asc' });
    s.table().vm.$emit('update:search', 'sess_');
    await flush();
    expect(s.list()).toEqual([{ search: 'sess_', sort: 'total_amount', limit: 50, offset: 0 }]);
    await s.reopen();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('a list that could not load says so in the table and Retry asks again', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    expect(s.prop('error')).toBe('The carts could not be loaded.');
    s.table().vm.$emit('retry');
    await flush();
    expect(s.list()).toHaveLength(1);
  });

  it('Abandon is offered on an active cart only, Delete on every one', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(ROWS.map((row) => s.offered(row))).toEqual([['Abandon', 'Delete'], ['Delete'], ['Delete'], ['Delete']]);
  });

  it('Abandon sends its command; a refusal shows above the table', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(200, { ...ACTIVE, status: 'abandoned' });
    s.table().vm.$emit('action', { actionId: 'abandon', row: ACTIVE });
    await flush();
    expect(s.sent().map((c) => [c.path, c.body])).toEqual([['/api/cart_checkout/carts/mark_abandoned', { cart_id: 'a1' }]]);
    const message = 'This cart no longer takes changes: it is Expired.';
    s.answer(409, { error: { code: 'cart_checkout.cart_not_active', message } });
    s.table().vm.$emit('action', { actionId: 'abandon', row: ACTIVE });
    await flush();
    const banner = s.wrapper.findAllComponents(InlineFeedback).find((b) => b.attributes('data-testid') === 'cart-checkout-carts-row-error');
    expect([banner?.props('heading'), banner?.text()]).toEqual(['Could not complete the action', expect.stringContaining(message)]);
  });

  it('a double tap on Abandon sends it once, and the row says it is running', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(200, { ...ACTIVE, status: 'abandoned' });
    s.table().vm.$emit('action', { actionId: 'abandon', row: ACTIVE });
    s.table().vm.$emit('action', { actionId: 'abandon', row: ACTIVE });
    expect(s.action('abandon').loading?.(ACTIVE)).toBe(true);
    await flush();
    expect(s.sent()).toHaveLength(1);
    expect(s.action('abandon').loading?.(ACTIVE)).toBe(false);
  });

  it('Delete asks first and, confirmed, deletes; cancelled, sends nothing', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    mocks.confirm.mockResolvedValue(false);
    s.table().vm.$emit('action', { actionId: 'delete', row: CONVERTED });
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: 'Delete the cart sess_a3?',
      message: 'It leaves the list. Its orders stay, and its session code can be used again.',
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    expect(s.sent()).toEqual([]);
    mocks.confirm.mockResolvedValue(true);
    s.answer(200, CONVERTED);
    s.table().vm.$emit('action', { actionId: 'delete', row: CONVERTED });
    await flush();
    expect(s.sent().map((c) => [c.path, c.body])).toEqual([['/api/cart_checkout/carts/delete', { cart_id: 'a3' }]]);
  });

  it('«New cart» opens the form behind the table’s add; a cart created from a later page brings the list back to the first one', async () => {
    const s = await setup();
    await s.show(page(ROWS, 120));
    s.table().vm.$emit('pageChange', 2);
    await flush();
    expect(s.list()).toEqual([{ sort: '-created_at', limit: 50, offset: 100 }]);
    expect(s.prop('addable')).toBe(true);
    s.table().vm.$emit('add');
    await flush();
    const modal = s.wrapper.findComponent(CartFormModal);
    expect(modal.props('open')).toBe(true);
    modal.vm.$emit('created', ACTIVE);
    await flush();
    expect(s.list()).toEqual([{ sort: '-created_at', limit: 50, offset: 0 }]);
  });

  it('a cart is named by its customer’s email, else by its session code, also for its actions', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect([s.cells(0)[0], s.cells(1)[0]]).toEqual(['a1@example.com', 'sess_a2']);
    expect(s.wrapper.find('[aria-label="Delete: sess_a2"]').exists()).toBe(true);
  });

  it('an employee only looks', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(page(ROWS));
    expect(s.prop('addable')).toBe(false);
    expect(ROWS.map((row) => s.offered(row))).toEqual([[], [], [], []]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Carrito y pago');
    expect([s.prop('searchPlaceholder'), s.prop<{ add: string }>('labels').add]).toEqual(['Buscar sesión o email…', 'Nuevo carrito']);
    expect(s.cells(0).slice(2, 5).map((cell) => cell.replace(/[  ]/g, ' '))).toEqual(['Activo', '2', '31,50 €']);
    expect(s.offered(ACTIVE)).toEqual(['Abandonar', 'Borrar']);
  });
});

describe('CartsPage: a narrower list', () => {
  afterEach(() => vi.restoreAllMocks());

  it('gives up the session code first, then the items; the status and the total stay beside the cart', async () => {
    layOutTables(490);
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Cart', 'Status', 'Total']);
    expect(await openRow(s.wrapper, 'a1')).toEqual({ Session: 'sess_a1', Items: '2' });
  });
});

describe('CartsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

// flow: CART_CHECKOUT-F12 — the old Carts kept its column filters behind the toolbar's funnel, with no
// open row, as Invoices and Sales (hub#31).
describe('CartsPage: the column filters wait behind the funnel (CART_CHECKOUT-F12)', () => {
  const ID = 'cart-checkout-carts';
  const { panel, openFunnel } = tableFunnel(ID);

  it('opens with no row of filters; the funnel opens a panel with Session, Status, Items, Total and Email', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.find(`${ID}-filters`).exists(), 'no open row of filters under the toolbar').toBe(false);
    expect(panel(s).exists()).toBe(false);
    await openFunnel(s);
    expect(panel(s).findAll(`[data-testid^="${ID}-filter-"]`).map((el) => el.attributes('data-testid'))).toEqual(
      ['session_token', 'status', 'total_items_from', 'total_items_to', 'total_amount_from', 'total_amount_to', 'customer_email'].map(
        (name) => `${ID}-filter-${name}`,
      ),
    );
  });

  itFiltersOnApply(setup, page(ROWS), {
    id: ID,
    status: 'active',
    end: 'total_amount_to',
    typed: '50',
    asks: { status: 'active', total_amount_max: 5000 },
  });

  itSaysAnUnreadableTotalInThePanel(setup, page(ROWS), {
    id: ID,
    end: 'total_amount_from',
    typed: 'doce',
    says: 'This is not an amount. Type a figure, for example 12.50.',
  });
});

describe('CartsPage: the business’s currency (cart-checkout-business-currency)', () => {
  const BUSINESS = 'base.business.get';

  it('a business in Poland sees each cart in its own currency: a new one in złoty, an older one in euros', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(BUSINESS, business(POLISH));
    await s.show(page([cart('p1', 'active', { currency: 'PLN', total_amount: 4250 }), cart('e1', 'converted')]));
    expect(totals(s)).toEqual(['42,50 zł', '31,50 €']);
  });

  it('a cart is painted with the decimals the server counts, never the browser’s: the forint has two', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page([cart('h1', 'active', { currency: 'HUF', currency_decimals: 2, total_amount: 125000 })]));
    expect(totals(s)).toEqual(['1.250,00 Ft']);
  });

  itTypesTheTotalInTheBusinessCurrency(setup, page(ROWS, 200));

  it('a symbol of another currency is no amount of the business’s: it filters nothing and says so', async () => {
    const s = await setup();
    await s.result(BUSINESS, business(POLISH));
    await filterTable(s, { total_amount_from: '12 €' });
    expect(s.list()).toEqual([{ sort: '-created_at', limit: 50, offset: 0 }]);
    expect(s.prop('filterErrors')).toEqual({ total_amount_from: 'This is not an amount. Type a figure, for example 12.50.' });
  });

});

describe('CartsPage: «Total» is read as every amount of the Hub (hub#1196)', () => {
  itReadsAmountFiltersAsTheHub(totalFilter(setup, page(ROWS)));
});

describe('CartsPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(() => setup({ session: withFirstEntries(EMPLOYEE, 1) }), [['carts', 'Carts']]);
});
