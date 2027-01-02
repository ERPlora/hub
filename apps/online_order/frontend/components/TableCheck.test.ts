// TableCheck (REDSYS-F03, REDSYS-F04): the check of the table at the top of its page. With the table's check open and
// something left to pay by card, «See the check · total» opens «Your check», read again then; «Pay by card» starts the
// payment through the public door and posts the signed form to Redsys's page, keeping the payment to show it back from
// the bank. When the check is not offered (the app or paying from the table off, a split check, a customer required, no
// check) the page is as always. A refusal says why above the button; a check that changed between seeing and paying is
// read again. Back from the bank, «Your payment» says how it went, and once it is decided the check is read again.
import { ApiError, type ApiClient } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type PropType } from 'vue';

import { click, mountInShell, settle } from '../__tests__/mount-online-order';
import { CHECK, notOffered, shownOnly } from '../__tests__/table-check';
import { MONEY, VISITOR, words } from '../__tests__/table-page';
import { REREAD_MS } from '../composables/rereadWhile';
import { useTablePay } from '../composables/useTablePay';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { PublicOrderOut, TableCheckOut, TablePaymentOut, TablePayOut } from '../../../../frontend/generated/operation-types/online_order';
import TableCheck from './TableCheck.vue';

const CODE = 'c'.repeat(22);
const STARTED: TablePayOut = {
  id: 'pay-1',
  url: 'https://sis-t.redsys.es:25443/sis/realizarPago',
  fields: { Ds_SignatureVersion: 'HMAC_SHA512_V2', Ds_MerchantParameters: 'eyJ9', Ds_Signature: 'c2ln' },
};
const PAID: TablePaymentOut = { id: 'pay-1', status: 'paid', amount: 2550, started_at: '2026-12-04T13:05:00Z' };
const CHANGED = new ApiError(409, 'online_order.check_changed', 'The check has changed. Review it and pay again.');
const TOO_MANY = new ApiError(429, 'base.rate_limited', 'Too many attempts in a row. Wait a few minutes or pay with the staff.');

type Answer = unknown;

async function setup(answers: Record<string, Answer[]>, orders: PublicOrderOut[] = [], locale: 'en' | 'es' = 'en') {
  const call = vi.fn<(op: string, input?: unknown) => Promise<unknown>>(async (op) => {
    const queue = answers[op];
    if (!queue) throw new Error(`Unexpected operation: ${op}`);
    const answer = queue.length > 1 ? queue.shift() : queue[0];
    if (answer === 'hang') return new Promise<never>(() => {});
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const api = { call } as unknown as ApiClient;
  // As the table's page does: what the check shows is read as the page opens.
  const Page = defineComponent({
    props: { orders: { type: Array as PropType<PublicOrderOut[]>, required: true } },
    setup(props) {
      const pay = useTablePay(api, CODE);
      return () => h(TableCheck, { pay, money: MONEY, orders: props.orders });
    },
  });
  const mounted = await mountInShell(
    Page,
    { props: { orders }, locale, session: VISITOR },
    { path: `/p/casa-pepe/order/${CODE}`, session: VISITOR, messages: { en, es } },
  );
  await settle();
  const asked = (op: string) => call.mock.calls.filter(([name]) => name === op).map(([, input]) => input);
  return { ...mounted, call, asked };
}

type Page = Awaited<ReturnType<typeof setup>>;

/** «See the check», then «Pay by card», as the customer taps them. */
async function payFromTheSheet(s: Page): Promise<void> {
  await click(s.inDoc('oo-check-view'));
  await settle();
  await click(s.inDoc('oo-check-sheet-submit'));
  await settle();
}

function posting() {
  const posted: HTMLFormElement[] = [];
  vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (this: HTMLFormElement) {
    posted.push(this);
  });
  return posted;
}

function accepted(id: string): PublicOrderOut {
  const order = { id, status: 'accepted', lines: [], total: 250, created_at: '2026-12-04T13:00:00Z' };
  return { ...order, channel: 'dine_in', time: null } as PublicOrderOut;
}

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  document.querySelectorAll('form').forEach((form) => form.remove());
});

describe('TableCheck', () => {
  it('offers the table’s check with its total, read by the table’s code', async () => {
    const s = await setup({ 'online_order.public.check': [CHECK] });
    expect(s.asked('online_order.public.check')).toEqual([{ code: CODE }]);
    expect(words(s.inDoc('oo-check-view')!)).toBe('See the check · €25.50');
  });

  it.each<NonNullable<TableCheckOut['reason']>>(['off', 'currency', 'customer_required', 'paid', 'closed', 'no_check', 'split'])(
    'shows nothing when the table’s check has nothing on it (%s)',
    async (reason) => {
      const s = await setup({ 'online_order.public.check': [notOffered(reason)] });
      expect(s.inDoc('oo-check-view')).toBeNull();
      expect(s.inDoc('oo-check-load-error')).toBeNull();
      expect(s.inDoc('oo-payment')).toBeNull();
    },
  );

  it.each<NonNullable<TableCheckOut['reason']>>(['off', 'currency', 'customer_required', 'split'])(
    'shows the whole check when it may not be paid by card here, without «Pay by card» (%s)',
    async (reason) => {
      const s = await setup({ 'online_order.public.check': [shownOnly(reason)] });
      expect(words(s.inDoc('oo-check-view')!)).toBe('See the check · €25.50');
      await click(s.inDoc('oo-check-view'));
      await settle();
      expect(words(s.inDoc('oo-check-total')!)).toBe('Total €25.50');
      expect(s.inDoc('oo-check-sheet-submit')).toBeNull();
    },
  );

  it('keeps the check up to date on its own, without the customer touching anything', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const more = { ...shownOnly('off'), total: 3070, discount: 0 };
    const s = await setup({ 'online_order.public.check': [notOffered('no_check'), shownOnly('off'), more] });
    expect(s.inDoc('oo-check-view')).toBeNull();
    vi.advanceTimersByTime(REREAD_MS);
    await settle();
    expect(words(s.inDoc('oo-check-view')!)).toBe('See the check · €25.50');
    vi.advanceTimersByTime(REREAD_MS);
    vi.useRealTimers();
    await settle();
    expect(words(s.inDoc('oo-check-view')!)).toBe('See the check · €30.70');
  });

  it('reads the open check again on its own without hiding its lines behind «Loading»', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const s = await setup({ 'online_order.public.check': [shownOnly('off'), shownOnly('off'), 'hang'] });
    await click(s.inDoc('oo-check-view'));
    await settle();
    vi.advanceTimersByTime(REREAD_MS);
    vi.useRealTimers();
    await settle();
    expect(s.asked('online_order.public.check')).toHaveLength(3);
    expect(s.inDoc('oo-check-loading')).toBeNull();
    expect(words(s.inDoc('oo-check-total')!)).toBe('Total €25.50');
  });

  it('keeps what it shows and says it is reconnecting while reading it again fails', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const s = await setup({ 'online_order.public.check': [shownOnly('off'), new TypeError('Failed to fetch'), shownOnly('off')] });
    vi.advanceTimersByTime(REREAD_MS);
    await settle();
    expect(words(s.inDoc('oo-check-view')!)).toBe('See the check · €25.50');
    expect(words(s.inDoc('oo-check-reconnecting')!)).toBe('Reconnecting…');
    vi.advanceTimersByTime(REREAD_MS);
    vi.useRealTimers();
    await settle();
    expect(s.inDoc('oo-check-reconnecting')).toBeNull();
  });

  it('stops reading the check once its QR no longer opens the table', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const gone = new ApiError(404, 'online_order.qr_not_active', 'This QR is no longer active; ask the staff for help.');
    const s = await setup({ 'online_order.public.check': [shownOnly('off'), gone] });
    vi.advanceTimersByTime(REREAD_MS);
    await settle();
    vi.advanceTimersByTime(REREAD_MS * 3);
    vi.useRealTimers();
    await settle();
    expect(s.inDoc('oo-check-view')).toBeNull();
    expect(s.asked('online_order.public.check')).toHaveLength(2);
  });

  it('opens «Your check», read again then', async () => {
    const s = await setup({ 'online_order.public.check': [CHECK, { ...CHECK, total: 3070, discount: 0, version: 4 }] });
    await click(s.inDoc('oo-check-view'));
    await settle();
    expect(s.asked('online_order.public.check')).toHaveLength(2);
    expect(words(s.inDoc('oo-check-total')!)).toBe('Total €30.70');
  });

  it('pays the check it shows and leaves for the bank’s page with the signed form, keeping the payment', async () => {
    const posted = posting();
    const s = await setup({ 'online_order.public.check': [CHECK], 'online_order.public.pay': [STARTED], 'online_order.public.payment': ['hang'] });
    await payFromTheSheet(s);
    expect(s.asked('online_order.public.pay')).toEqual([{ code: CODE, order_id: 'order-1', version: 3 }]);
    expect(posted.map((form) => [form.action, Object.fromEntries(new FormData(form))])).toEqual([[STARTED.url, STARTED.fields]]);
    expect(sessionStorage.getItem(`online_order.payment.${CODE}`)).toBe('pay-1');
    expect((s.inDoc('oo-check-sheet-submit') as HTMLButtonElement).disabled).toBe(true);
  });

  it('lets the customer pay again when the browser comes back from the bank’s page without reloading it', async () => {
    posting();
    const s = await setup({ 'online_order.public.check': [CHECK], 'online_order.public.pay': [STARTED], 'online_order.public.payment': ['hang'] });
    await payFromTheSheet(s);
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    await settle();
    expect((s.inDoc('oo-check-sheet-submit') as HTMLButtonElement).disabled).toBe(false);
  });

  it('reads the check again and says so when it changed between seeing it and paying it', async () => {
    const posted = posting();
    const changed = { ...CHECK, total: 3070, discount: 0, version: 4 };
    const s = await setup({ 'online_order.public.check': [CHECK, CHECK, changed], 'online_order.public.pay': [CHANGED] });
    await payFromTheSheet(s);
    expect(posted).toHaveLength(0);
    expect(s.asked('online_order.public.check')).toHaveLength(3);
    expect(words(s.inDoc('oo-check-pay-error')!)).toBe('The check has changed. Review it and pay again.');
    expect(words(s.inDoc('oo-check-total')!)).toBe('Total €30.70');
  });

  it('says why too many attempts are refused, and leaves for nowhere', async () => {
    const posted = posting();
    const s = await setup({ 'online_order.public.check': [CHECK], 'online_order.public.pay': [TOO_MANY] });
    await payFromTheSheet(s);
    expect(posted).toHaveLength(0);
    expect(words(s.inDoc('oo-check-pay-error')!)).toBe(TOO_MANY.message);
    expect((s.inDoc('oo-check-sheet-submit') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says there is no connection when the payment does not reach the restaurant', async () => {
    const s = await setup({ 'online_order.public.check': [CHECK], 'online_order.public.pay': [new TypeError('Failed to fetch')] });
    await payFromTheSheet(s);
    expect(words(s.inDoc('oo-check-pay-error')!)).toBe('No connection. Check it and pay again.');
  });

  it('says the check could not be read, and reads it again on «Retry»', async () => {
    const s = await setup({ 'online_order.public.check': [new ApiError(500, 'base.unavailable', 'x'), CHECK] });
    expect(words(s.inDoc('oo-check-load-error')!)).toContain('Your check could not be loaded.');
    await click(s.inDoc('oo-check-load-retry'));
    await settle();
    expect(s.inDoc('oo-check-load-error')).toBeNull();
    expect(words(s.inDoc('oo-check-view')!)).toBe('See the check · €25.50');
  });

  it('says nothing of a QR that no longer opens the table: the menu says it', async () => {
    const gone = new ApiError(404, 'online_order.qr_not_active', 'This QR is no longer active; ask the staff for help.');
    const s = await setup({ 'online_order.public.check': [gone] });
    expect(s.inDoc('oo-check-load-error')).toBeNull();
    expect(s.inDoc('oo-check-view')).toBeNull();
  });

  it('back from the bank, shows «Your payment» and reads the check again once the payment is decided', async () => {
    sessionStorage.setItem(`online_order.payment.${CODE}`, 'pay-1');
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const s = await setup({
      'online_order.public.check': [CHECK, notOffered('no_check')],
      'online_order.public.payment': [{ ...PAID, status: 'unconfirmed' }, PAID],
    });
    expect(words(s.inDoc('oo-payment')!)).toContain('We are confirming your payment');
    vi.advanceTimersByTime(REREAD_MS);
    vi.useRealTimers();
    await settle();
    expect(words(s.inDoc('oo-payment')!)).toContain('Payment confirmed');
    expect(s.asked('online_order.public.check').length).toBeGreaterThanOrEqual(2);
    expect(s.inDoc('oo-check-view')).toBeNull();
  });

  it('reads the check again when the restaurant accepts an order from the table', async () => {
    const s = await setup({ 'online_order.public.check': [notOffered('no_check'), CHECK] });
    expect(s.inDoc('oo-check-view')).toBeNull();
    await s.wrapper.setProps({ orders: [accepted('o1')] });
    await settle();
    expect(words(s.inDoc('oo-check-view')!)).toBe('See the check · €25.50');
  });

  it('reads the check again when the customer comes back to the page', async () => {
    const s = await setup({ 'online_order.public.check': [notOffered('no_check'), CHECK] });
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(words(s.inDoc('oo-check-view')!)).toBe('See the check · €25.50');
  });

  it('says it in the customer’s language', async () => {
    const s = await setup({ 'online_order.public.check': [CHECK] }, [], 'es');
    expect(words(s.inDoc('oo-check-view')!)).toBe('Ver la cuenta · 25,50 €');
  });
});
