// The till with the REAL checkout sheet and the REAL document window (no stubs; only Ionic's modal is the
// test double and the customer search is the Customers app's own business): what is charged is frozen
// when «Charge» opens the sheet (the marked lines, the version of the total it paints), a check changed
// meanwhile is refused and said in the sheet, a check closed elsewhere is let go once the sheet closes,
// and a partial charge keeps the check and opens its sale's document. A receipt the charge queued for the
// printer (PRINTING-F07) is said, and the paper on screen is then a copy.
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { appComponent } from '../../../../base/frontend/lib/app-components';
import { click, errorFrame, flush, MANAGER, mountSale, resultFrame, settle } from '../__tests__/mount-sale';
import CheckoutPanel from '../components/checkout/CheckoutPanel.vue';
import { fakeStep, type Recorder } from '../components/checkout/__tests__/fake-step';
import CartLines from '../components/pos/CartLines.vue';
import PosCatalog from '../components/pos/PosCatalog.vue';
import { line, memoryStorage, order, preview, product, settings } from '../components/pos/__tests__/fixtures';
import { CURRENT_CHECK_KEY } from '../composables/pos/useCurrentCheck';
import type { CompleteIn } from '../operations/checkout';
import type { SaleOut } from '../operations/sales';
import type { PaymentMethodOut } from '../operations/settings';
import DocumentModal from '../components/document/DocumentModal.vue';
import PosPage from './PosPage.vue';

// The real loader, spied on: the tests of a tip say which component its step brings.
vi.mock('../../../../base/frontend/lib/app-components', { spy: true });
vi.mock('../../../customer/frontend/components/CustomerSearch.vue', async () => {
  const { h } = await import('vue');
  return {
    default: {
      name: 'CustomerSearch',
      props: { modelValue: Object, open: Boolean },
      emits: ['update:modelValue', 'update:open'],
      render: () => h('button', { 'data-testid': 'customer-stub' }),
    },
    snapshotOf: () => ({}),
  };
});

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => {
  vi.unstubAllGlobals();
});

const TWO = order({ id: 'o1', version: 2, lines: [line({ id: 'l1' }), line({ id: 'l2', product_id: 'p2', name: 'Tea' })] });
const CARD: PaymentMethodOut = { id: 'm-card', name: 'Card', display_name: 'Card', type: 'card', sort_order: 1, requires_change: false, allowed: true };
const SALE = { id: 'sale-9', number: '20261014-0009', total: 150, already: false } as SaleOut;
const OF_AN_APPOINTMENT = { ...SALE, appointment_id: 'a1' } as SaleOut;
const APPOINTMENT_SETTINGS = '/api/appointment/settings';

/** The till for someone who may also book appointments; `appointment`: what Appointments answers of its settings. */
async function setup(appointment: unknown = { offer_rebooking: false }) {
  const session = { ...MANAGER, permissions: [...MANAGER.permissions, 'appointment.add_appointment'] };
  const m = await mountSale(PosPage, { session });
  await m.live();
  await m.result('sale.pos_settings.get', settings());
  /** Pushes `data` to every subscription of `op` whose params satisfy `match`. */
  async function push(op: string, data: unknown, match: (params: Record<string, unknown>) => boolean = () => true) {
    const subs = m.client.stream.subscriptions(op as never).filter((s) => match(s.params as Record<string, unknown>));
    if (!subs.length) throw new Error(`no subscription to ${op}`);
    for (const sub of subs) m.net.lastStream().push(resultFrame(sub.id, data, 10));
    await flush();
  }
  /** Each POST answers by path, in order. */
  const answers: Record<string, Response[]> = {};
  m.net.onApi(({ url }) => {
    const path = new URL(url, 'http://a.localhost').pathname;
    return answers[path]?.shift() ?? Response.json(path === APPOINTMENT_SETTINGS ? appointment : {});
  });
  const charges = () => m.sent().filter((c) => c.path === '/api/sale/sales');
  async function openCheck() {
    answers['/api/sale/orders'] = [Response.json(TWO)];
    m.wrapper.findComponent(PosCatalog).vm.$emit('add', product({ id: 'p1' }));
    await settle();
    await m.reopen();
  }
  /** Opens the checkout sheet with `lineId` marked, or with the whole check when it is `null`. */
  async function chargeMarked(lineId: string | null) {
    if (lineId) m.wrapper.findComponent(CartLines).vm.$emit('mark', TWO.lines.find((l) => l.id === lineId));
    await settle();
    await click(m.find('pos-charge').element);
    await settle();
    await m.reopen();
    if (lineId) await push('sale.checkout.preview', preview({ order_version: 2, total: 150, lines_count: 1 }), (p) => 'line_ids' in p);
    await push('sale.checkout.preview', preview({ order_version: 2, total: 300, lines_count: 2 }), (p) => !('line_ids' in p));
    // A single method (card): the sheet starts on it, with nothing to pick.
    await push('sale.payment_method.list', { rows: [CARD], total: 1, limit: 100, offset: 0 });
  }
  return { ...m, push, answers, charges, openCheck, chargeMarked };
}

describe('PosPage + the real checkout sheet', () => {
  it('the check changing under the open sheet: the charge keeps the marked line and the version it showed; the 409 is read in the sheet', async () => {
    const s = await setup();
    await s.openCheck();
    await s.chargeMarked('l2');
    // Another device voids the marked line: the live check drops it, and the mark with it.
    await s.push('sale.order.get', order({ id: 'o1', version: 3, lines: [line({ id: 'l1' })] }), (p) => p.order_id === 'o1');
    expect(s.wrapper.findComponent(CartLines).props('marks')).toEqual([]);
    const message = 'The check changed while it was being charged. Nothing was charged.';
    s.answers['/api/sale/sales'] = [Response.json({ error: { code: 'sale.order_changed', message } }, { status: 409 })];
    await click(s.find('sale-checkout-confirm').element);
    await settle();
    expect(s.charges().at(-1)?.body).toMatchObject({ order_id: 'o1', line_ids: ['l2'], order_version: 2 } satisfies Partial<CompleteIn>);
    expect(s.find('sale-checkout-error').text()).toContain(message);
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
  });

  it('a check closed on another device while the sheet is open is let go when the sheet closes', async () => {
    const s = await setup();
    await s.openCheck();
    await s.chargeMarked('l1');
    await s.push('sale.order.get', order({ id: 'o1', version: 7, status: 'completed', lines: [] }), (p) => p.order_id === 'o1');
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
    expect(toastError).not.toHaveBeenCalled();
    await click(s.find('sale-checkout-close').element);
    await settle();
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBeNull();
    expect(toastError).toHaveBeenCalledWith('That check was closed on another device: the screen starts a new one.');
  });

  it('while the sheet is open the cart does not say the check changed and nothing was charged: the sheet says how it ended', async () => {
    const s = await setup();
    await s.openCheck();
    await s.chargeMarked(null);
    // The charge closed the check, but its answer has not come (the network went with it): the check can no longer be valued.
    for (const sub of s.client.stream.subscriptions('sale.checkout.preview')) s.net.lastStream().push(errorFrame(sub.id, 'sale.order_changed'));
    await flush();
    expect(s.find('pos-preview-error').exists()).toBe(false);
    await click(s.find('sale-checkout-close').element);
    await settle();
    expect(s.find('pos-preview-error').text()).toContain('msg sale.order_changed');
  });

  it('a partial charge keeps the check with what is left and opens that sale’s document', async () => {
    const s = await setup();
    await s.openCheck();
    await s.chargeMarked('l1');
    s.answers['/api/sale/sales'] = [Response.json(SALE)];
    await click(s.find('sale-checkout-confirm').element);
    await settle();
    await s.reopen();
    expect(s.charges().at(-1)?.body).toMatchObject({ line_ids: ['l1'], order_version: 2 });
    expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
    expect(s.find('sale-checkout').exists()).toBe(false);
    expect(s.params('sale.sale.get')).toEqual([{ sale_id: 'sale-9' }]);
    expect(s.find('sale-document-modal').exists()).toBe(true);
  });

  it('a receipt the charge queued is said, and the paper on screen is then a copy', async () => {
    const s = await setup();
    await s.openCheck();
    await s.chargeMarked('l1');
    s.answers['/api/sale/sales'] = [Response.json({ ...SALE, printed: { queued: true, job_id: 'j1', printer: 'Till' } })];
    await click(s.find('sale-checkout-confirm').element);
    await settle();
    await s.reopen();
    expect(toastSuccess).toHaveBeenCalledWith('Sent to Till.');
    expect(s.wrapper.findComponent(DocumentModal).props('duplicate')).toBe(true);
  });

  it('a receipt the charge did not queue leaves the original to the paper on screen', async () => {
    const s = await setup();
    await s.openCheck();
    await s.chargeMarked('l1');
    s.answers['/api/sale/sales'] = [Response.json({ ...SALE, printed: { queued: false, job_id: null, printer: null } })];
    await click(s.find('sale-checkout-confirm').element);
    await settle();
    expect(toastSuccess).not.toHaveBeenCalledWith(expect.stringMatching(/^Sent to/));
    expect(s.wrapper.findComponent(DocumentModal).props('duplicate')).toBe(false);
  });

  describe('charged, but its tip has not been saved (TIP-F02, SALE-F39)', () => {
    const NOT_SAVED = 'The sale is charged, but the tip has not been saved.';
    const record = vi.fn<Recorder>();
    const Step = fakeStep('tip-row', { adds: () => ({ amount: 50, label: 'Tip', issue: '' }), record });

    /** The check charged by card with a tip that cannot be saved: with `marked`, only that line. */
    async function chargedWithoutItsTip(marked: string | null = null) {
      record.mockReset().mockRejectedValue(new Error(NOT_SAVED));
      vi.mocked(appComponent).mockImplementation((_app, name) => (name === 'TipStep' ? () => Promise.resolve({ default: Step }) : undefined));
      const s = await setup();
      await s.openCheck();
      await s.chargeMarked(marked);
      await s.push('sale.checkout.steps', { steps: [{ key: 'tip.tip', app: 'tip', component: 'TipStep' }] });
      await vi.waitFor(() => expect(s.find('tip-row').exists()).toBe(true));
      s.answers['/api/sale/sales'] = [Response.json({ ...SALE, payments: [{ position: 1, method_id: 'm-card' }] })];
      await click(s.find('sale-checkout-confirm').element);
      await settle();
      expect(s.find('sale-checkout-steps-failed').text()).toContain(NOT_SAVED);
      return s;
    }
    const linesBehind = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.findComponent(CartLines).props('lines').map((l) => l.id);

    it('the charged check is off the till while the sheet still says so, and «Retry» saves the tip and opens the document', async () => {
      const s = await chargedWithoutItsTip();
      expect([linesBehind(s), localStorage.getItem(CURRENT_CHECK_KEY)]).toEqual([[], null]);
      expect(s.wrapper.findComponent(DocumentModal).props('open')).toBe(false);

      record.mockResolvedValue(undefined);
      await click(s.find('sale-checkout-steps-retry').element);
      await settle();
      expect(record).toHaveBeenCalledTimes(2);
      expect(record.mock.calls[1]).toEqual(record.mock.calls[0]);
      expect(s.charges()).toHaveLength(1);
      expect(s.find('sale-checkout').exists()).toBe(false);
      expect(s.wrapper.findComponent(DocumentModal).props()).toMatchObject({ open: true, saleId: 'sale-9' });
    });

    it('«Close» leaves the tip and opens the document too, saying nothing of a check closed elsewhere', async () => {
      const s = await chargedWithoutItsTip();
      await click(s.find('sale-checkout-steps-close').element);
      await settle();
      expect(s.find('sale-checkout').exists()).toBe(false);
      expect(s.wrapper.findComponent(DocumentModal).props()).toMatchObject({ open: true, saleId: 'sale-9' });
      expect(toastError).not.toHaveBeenCalled();
    });

    it('a partial charge keeps the check with nothing marked behind the sheet, which goes on with the line it charged', async () => {
      const s = await chargedWithoutItsTip('l1');
      expect(localStorage.getItem(CURRENT_CHECK_KEY)).toBe('o1');
      expect(s.wrapper.findComponent(CartLines).props('marks')).toEqual([]);
      expect(s.wrapper.findComponent(CheckoutPanel).props('lineIds')).toEqual(['l1']);
    });
  });

  // APPOINTMENT-F17: once an appointment's check is charged whole, its document offers to book the next appointment.
  async function chargeAppointment(marked: string | null, settings: unknown = { offer_rebooking: true }): Promise<Awaited<ReturnType<typeof setup>>> {
    const s = await setup(settings);
    await s.openCheck();
    await s.chargeMarked(marked);
    s.answers['/api/sale/sales'] = [Response.json(OF_AN_APPOINTMENT)];
    await click(s.find('sale-checkout-confirm').element);
    await settle();
    await s.reopen();
    return s;
  }

  it('a whole charge of an appointment offers to book the next appointment; a partial charge does not', async () => {
    const s = await chargeAppointment(null);
    expect(s.charges().at(-1)?.body).toMatchObject({ order_version: 2 });
    expect(Object.keys(s.charges().at(-1)?.body ?? {})).not.toContain('line_ids');
    expect(s.wrapper.findComponent(DocumentModal).props('appointmentId')).toBe('a1');
    expect(s.find('sale-document-book-next').text()).toBe('Book next appointment');
  });

  it('a partial charge of an appointment offers nothing, whatever the settings say', async () => {
    const s = await chargeAppointment('l1');
    expect(s.wrapper.findComponent(DocumentModal).props('appointmentId')).toBeNull();
    expect(s.find('sale-document-book-next').exists()).toBe(false);
  });

  it('a whole charge offers nothing while Appointments’ settings turn the offer off', async () => {
    const s = await chargeAppointment(null, { offer_rebooking: false });
    expect(s.wrapper.findComponent(DocumentModal).props('appointmentId')).toBe('a1');
    expect(s.find('sale-document-book-next').exists()).toBe(false);
  });
});
