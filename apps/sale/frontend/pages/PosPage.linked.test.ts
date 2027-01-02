// Sales & POS → Sell: a check opened by its address (/sale/pos?order=<id>), as Appointments' «Charge» does
// (APPOINTMENT-F17, SALE-F26). Until that check is on the till with its customer read, the till says it is opening it
// and shows neither the catalogue nor any other check; one that cannot be opened is said in its place, and «Continue»
// gives the till back as it was. The till entered without an address is not held back.
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, errorFrame, settle } from '../__tests__/mount-sale';
import { CHECK, freshEachTest, setup } from '../__tests__/pos-page';
import DirtyCheckDialog from '../components/pos/DirtyCheckDialog.vue';
import ParkSheet from '../components/pos/ParkSheet.vue';
import PosCart from '../components/pos/PosCart.vue';
import PosCatalog from '../components/pos/PosCatalog.vue';
import { line, order, settings } from '../components/pos/__tests__/fixtures';
import type { OrderOut } from '../../../../frontend/generated/operation-types/sale';
import { CURRENT_CHECK_KEY } from '../composables/pos/useCurrentCheck';

freshEachTest();

const O7 = order({ id: 'o7', label: 'Lucía · APT-20261014-0001', lines: [line({ id: 'l7' })] });
const NO_CUSTOMER = { order_id: 'o7', customer_id: null };
const GONE = 'Esa cuenta ya no está abierta: se cobró, se anuló o no existe.';

/** An answer the test lets go when it wants. */
function held() {
  let release!: (body: unknown) => void;
  const answered = new Promise<Response>((resolve) => (release = (body) => resolve(Response.json(body))));
  return { route: () => answered, release };
}

/** The till on a device that had another check on screen (`o5`, read back without lines), arriving at the address of `o7`. */
async function arrive(answers: Parameters<Awaited<ReturnType<typeof setup>>['answerBy']>[0]) {
  localStorage.setItem(CURRENT_CHECK_KEY, 'o5');
  const s = await setup({ path: '/sale/pos?order=o7', ready: false, locale: 'es' });
  s.answerBy(answers);
  await s.result('sale.pos_settings.get', settings());
  await s.reopen();
  await s.result('sale.order.get', order({ id: 'o5', lines: [] }), { order_id: 'o5' });
  await settle();
  return s;
}

/** The till still says it is opening `o7` while its customer is read; once it is, it shows `o7` and the catalogue. */
async function shownOnceItsCustomerIsRead(s: Awaited<ReturnType<typeof setup>>, customer: ReturnType<typeof held>) {
  expect(shows(s)).toEqual({ opening: true, catalogue: false, check: null });
  customer.release(NO_CUSTOMER);
  await settle();
  expect(shows(s)).toEqual({ opening: false, catalogue: true, check: 'o7' });
}

/** A check with lines on the till (`o1`), and then the address of `o7`; the hub reads `o1` back as `now`. */
async function addressWhileSelling(now: OrderOut = CHECK) {
  const s = await setup();
  await s.addProduct();
  s.net.onApi(({ url }) => {
    const asked = new URL(url, 'http://a.localhost');
    const read = asked.pathname === '/api/sale/orders/detail' && asked.searchParams.get('order_id') === 'o1';
    return Response.json(read ? now : O7);
  });
  await s.router.push('/sale/pos?order=o7');
  await settle();
  await settle();
  return s;
}

/** What the till shows: that it is opening a check, the catalogue, and the check on screen (`none`: an empty one). */
function shows(s: Awaited<ReturnType<typeof setup>>) {
  const cart = s.wrapper.findComponent(PosCart);
  return {
    opening: s.find('pos-linked-loading').exists(),
    catalogue: s.wrapper.findComponent(PosCatalog).exists(),
    check: cart.exists() ? ((cart.props('order') as { id: string } | null)?.id ?? 'none') : null,
  };
}

describe('PosPage: a check opened by its address (/sale/pos?order=<id>, APPOINTMENT-F17)', () => {
  it('says it is opening the check, with neither the catalogue nor another check, until that check and its customer are read', async () => {
    const detail = held();
    const customer = held();
    const s = await arrive({ '/api/sale/orders/detail': detail.route, '/api/customer/orders/customer': customer.route });
    expect(s.find('pos-linked-loading').text()).toBe('Abriendo la cuenta…');
    expect(shows(s)).toEqual({ opening: true, catalogue: false, check: null });
    detail.release(O7);
    await settle();
    await shownOnceItsCustomerIsRead(s, customer);
    expect(s.find('pos-line-l7').exists()).toBe(true);
    expect(s.router.currentRoute.value.fullPath).toBe('/sale/pos');
  });

  it('a check parked and opened by its address again waits for its customer anew', async () => {
    const parked = { ...O7, label: 'Ana' };
    const s = await arrive({
      '/api/sale/orders/detail': [200, O7],
      '/api/customer/orders/customer': [200, NO_CUSTOMER],
      '/api/sale/orders/set_label': [200, parked],
    });
    expect(shows(s).check).toBe('o7');
    await click(s.find('pos-park').element);
    s.wrapper.findComponent(ParkSheet).vm.$emit('park', 'Ana');
    await settle();
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBeNull();
    const customer = held();
    s.answerBy({ '/api/sale/orders/detail': [200, parked], '/api/customer/orders/customer': customer.route });
    await s.router.push('/sale/pos?order=o7');
    await settle();
    await shownOnceItsCustomerIsRead(s, customer);
  });

  it('opens that check on the till and leaves the address clean', async () => {
    const s = await setup({ path: '/sale/pos?order=o7', ready: false });
    s.answer(200, O7);
    await s.result('sale.pos_settings.get', settings());
    await settle();
    await s.reopen();
    expect(s.sent().some((c) => c.path === '/api/sale/orders/detail' && c.query.order_id === 'o7')).toBe(true);
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o7');
    expect(s.params('sale.order.get')).toEqual([{ order_id: 'o7' }]);
    expect(s.router.currentRoute.value.fullPath).toBe('/sale/pos');
    expect(toastError).not.toHaveBeenCalled();
  });

  it('the check already on the till is read again and shown, without holding the till', async () => {
    localStorage.setItem(CURRENT_CHECK_KEY, 'o7');
    const s = await setup({ path: '/sale/pos?order=o7', ready: false });
    s.answerBy({ '/api/sale/orders/detail': [200, O7], '/api/customer/orders/customer': [200, NO_CUSTOMER] });
    await s.result('sale.pos_settings.get', settings());
    await settle();
    expect(s.find('pos-linked-loading').exists()).toBe(false);
    expect(s.wrapper.findComponent(PosCart).props('order')).toMatchObject({ id: 'o7' });
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o7');
  });

  it('a check opened on this till and then named by its address (its table tapped on the floor plan) is shown at once', async () => {
    const s = await setup();
    await s.addProduct();
    s.answer(200, CHECK);
    await s.router.push('/sale/pos?order=o1');
    await settle();
    await settle();
    expect(shows(s)).toEqual({ opening: false, catalogue: true, check: 'o1' });
  });

  it('a check that is no longer open is said in its place, with nothing to sell on; «Continue» gives the till back as it was', async () => {
    const s = await arrive({ '/api/sale/orders/detail': [200, { ...O7, status: 'completed' }] });
    expect(s.find('pos-linked-error').text()).toContain(GONE);
    expect(shows(s)).toEqual({ opening: false, catalogue: false, check: null });
    expect(toastError).not.toHaveBeenCalled();
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o5');
    expect(s.router.currentRoute.value.fullPath).toBe('/sale/pos');
    expect(s.find('pos-linked-action').text()).toBe('Continuar');
    await click(s.find('pos-linked-action').element);
    await settle();
    expect(s.find('pos-linked-error').exists()).toBe(false);
    expect(shows(s)).toMatchObject({ opening: false, catalogue: true });
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o5');
  });

  it('a check that does not exist is said the same way; any other refusal in the server’s words', async () => {
    const missing = await arrive({ '/api/sale/orders/detail': [404, { error: { code: 'sale.order_not_found', message: 'No existe.' } }] });
    expect(missing.find('pos-linked-error').text()).toContain(GONE);
    expect(shows(missing)).toMatchObject({ catalogue: false, check: null });
    const refused = await arrive({ '/api/sale/orders/detail': [403, { error: { code: 'permission_denied', message: 'No puedes ver esa cuenta.' } }] });
    expect(refused.find('pos-linked-error').text()).toContain('No puedes ver esa cuenta.');
    expect(shows(refused)).toMatchObject({ catalogue: false, check: null });
  });

  it('another page’s «order» in its address (a sort, Ionic keeping the till alive behind) opens nothing', async () => {
    const s = await setup({ path: '/sale/sales?order=asc', ready: false });
    s.answer(200, O7);
    await s.result('sale.pos_settings.get', settings());
    await settle();
    expect(s.sent().some((c) => c.path === '/api/sale/orders/detail')).toBe(false);
    expect(s.find('pos-linked-loading').exists()).toBe(false);
    expect(s.router.currentRoute.value.fullPath).toBe('/sale/sales?order=asc');
  });

  it('the till entered without an address is not held back', async () => {
    expect(shows(await setup())).toEqual({ opening: false, catalogue: true, check: 'none' });
  });

  it('with another check with lines on screen, asks first, as resuming one does', async () => {
    const s = await addressWhileSelling();
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(true);
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
  });

  // The till kept behind the agenda follows nothing: the assistant charged its check meanwhile and it never heard.
  it('the check on screen, charged meanwhile, is read again before asking: it is let go, said, and the address’s check opens (hub#5715)', async () => {
    const s = await addressWhileSelling(order({ ...CHECK, version: 2, status: 'completed' }));
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(false);
    expect(toastError).toHaveBeenCalledWith('That check is already closed: the screen starts a new one.');
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o7');
  });

  /** The till mounted afresh at the address of `o7` (the app mounts it again when a table is tapped on the floor plan),
   *  on a device that had `o1` on screen: `o7` is read before `o1` comes back live. */
  async function afreshWhileSelling() {
    localStorage.setItem(CURRENT_CHECK_KEY, 'o1');
    const s = await setup({ path: '/sale/pos?order=o7', ready: false });
    s.answerBy({ '/api/sale/orders/detail': [200, O7], '/api/customer/orders/customer': [200, { customer_id: null }] });
    await s.result('sale.pos_settings.get', settings());
    await settle();
    await s.reopen();
    return s;
  }

  it('mounted afresh, the till waits for the check it had before deciding: with lines, it asks first', async () => {
    const s = await afreshWhileSelling();
    expect(shows(s)).toEqual({ opening: true, catalogue: false, check: null });
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
    await s.result('sale.order.get', CHECK, { order_id: 'o1' });
    await settle();
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(true);
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
  });

  it('mounted afresh, the check it had comes back without lines: the address’s check opens at once', async () => {
    const s = await afreshWhileSelling();
    await s.result('sale.order.get', order({ id: 'o1', lines: [] }), { order_id: 'o1' });
    await settle();
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(false);
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o7');
  });

  it('mounted afresh, the check it had no longer exists: it is let go and the address’s check opens', async () => {
    const s = await afreshWhileSelling();
    s.net.lastStream().push(errorFrame(s.subId('sale.order.get'), 'sale.order_not_found'));
    await settle();
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(false);
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o7');
  });

  it('«Cancel» on that question keeps the check on screen and opens nothing', async () => {
    const s = await addressWhileSelling();
    s.wrapper.findComponent(DirtyCheckDialog).vm.$emit('update:open', false);
    await settle();
    expect(s.wrapper.findComponent(DirtyCheckDialog).props('open')).toBe(false);
    expect(shows(s)).toEqual({ opening: false, catalogue: true, check: 'o1' });
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
  });
});
