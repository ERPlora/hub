import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import DocumentModal from '../../../sale/frontend/components/document/DocumentModal.vue';
import { click, EMPLOYEE, errorFrame, flush, type MountOptions, mountRedsys, words } from '../__tests__/mount-redsys';
import { DETAIL, REFUND } from '../__tests__/payments';
import type { PaymentOut } from '../../../../frontend/generated/operation-types/redsys';
import PaymentDetailModal from './PaymentDetailModal.vue';

const OP = 'redsys.payment.get';

async function setup(options: MountOptions & { busy?: ReadonlySet<string> } = {}) {
  const { busy, ...mount } = options;
  // In the document: Ionic's labels give their text to a tree walker, not to `textContent`.
  const attachTo = document.body.appendChild(document.createElement('div'));
  const m = await mountRedsys(PaymentDetailModal, { props: { paymentId: 'p1', open: true, busy }, attachTo, ...mount });
  const call = await m.live();
  const show = (payment: PaymentOut = DETAIL) => m.result(OP, payment, { id: 'p1' });
  const text = (testid: string) => {
    const found = m.inDoc(testid);
    return found ? words(found) : undefined;
  };
  return { ...m, call, show, text };
}

describe('PaymentDetailModal: what it shows', () => {
  it('says it is loading, then names the check and paints the payment’s facts', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ id: 'p1' }]);
    expect(s.text('redsys-payment-loading')).toBe('Loading…');
    await s.show();
    expect(s.wrapper.findComponent(FormModal).props('title')).toBe('Table 4');
    expect(s.text('redsys-payment-status')).toContain('Paid');
    expect(s.text('redsys-payment-amount')).toContain('€25.50');
    expect(s.text('redsys-payment-order')).toContain('261200000001');
    expect(s.text('redsys-payment-authorization')).toContain('283912');
    expect(s.text('redsys-payment-environment')).toContain('Test');
    expect(s.text('redsys-payment-sale')).toContain('20261205-0001');
    expect(s.text('redsys-payment-decided')).toContain('Ana');
  });

  it('paints what was paid line by line, with what it carries and its amount', async () => {
    const s = await setup();
    await s.show();
    const line = s.text('redsys-payment-line-l1');
    expect(line).toContain('2× Menu of the day');
    expect(line).toContain('No salt');
    expect(line).toContain('€25.50');
    expect(s.inDoc('redsys-payment-discount')).toBeNull();
  });

  it('paints under the lines what the check’s discount took off them', async () => {
    const s = await setup();
    await s.show({ ...DETAIL, amount: 2295, discount: 255 });
    expect(s.text('redsys-payment-line-l1')).toContain('€25.50');
    expect(s.text('redsys-payment-discount')).toBe('Discount −€2.55');
    expect(s.text('redsys-payment-amount')).toContain('€22.95');
  });

  it('leaves out a live payment’s environment, an absent authorisation and a decision nobody took', async () => {
    const s = await setup();
    await s.show({ ...DETAIL, environment: 'live', authorization_code: '', decided_by: '', decided_at: null });
    expect(s.inDoc('redsys-payment-environment')).toBeNull();
    expect(s.inDoc('redsys-payment-authorization')).toBeNull();
    expect(s.inDoc('redsys-payment-decided')).toBeNull();
  });

  it('paints each refund with its amount, reason, status and what Redsys answered, or that it did not', async () => {
    const s = await setup();
    const silent = { ...REFUND, id: 'r2', response_code: '' };
    const done = { ...REFUND, id: 'r3', status: 'done' as const, resolved_by: 'Ana', resolved_at: '2026-12-05T12:50:00Z' };
    await s.show({ ...DETAIL, refunds: [REFUND, silent, done] });
    expect(s.text('redsys-refund-r1')).toContain('€5.50');
    expect(s.text('redsys-refund-r1')).toContain('Sale refunded');
    expect(s.text('redsys-refund-r1')).toContain('Not done');
    expect(s.text('redsys-refund-r1')).toContain('Redsys answered SIS0057');
    expect(s.text('redsys-refund-r2')).toContain('Redsys did not answer');
    expect(s.text('redsys-refund-r3')).toContain('Resolved by Ana');
  });

  it('says the platform decided or resolved what no person did, never its mark', async () => {
    const s = await setup();
    const refund = { ...REFUND, status: 'done' as const, resolved_by: 'system', resolved_by_platform: true, resolved_at: '2026-12-05T12:50:00Z' };
    await s.show({ ...DETAIL, decided_by: 'system', decided_by_platform: true, refunds: [refund] });
    expect(s.text('redsys-payment-decided')).toContain('Done by the platform');
    expect(s.text('redsys-refund-r1')).toContain('Resolved by the platform');
  });

  it('a load failure says so and «Retry» reads it again', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    expect(s.text('redsys-payment-error')).toContain('The payment could not be loaded.');
    const streams = s.net.streams.length;
    await click(s.inDoc('redsys-payment-retry'));
    await s.clock.advance(3000);
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show();
    expect(s.text('redsys-payment-status')).toContain('Pagado');
    expect(s.text('redsys-payment-environment')).toContain('Pruebas');
    expect(s.text('redsys-refund-r1')).toContain('Redsys contestó SIS0057');
    expect(s.text('redsys-payment-lines')).toContain('Lo que se pagó');
  });
});

describe('PaymentDetailModal: its sale', () => {
  it('opens the sale’s document of Sales to whoever may see it', async () => {
    const s = await setup();
    await s.show();
    expect(s.wrapper.findComponent(DocumentModal).props('open')).toBe(false);
    await click(s.inDoc('redsys-payment-open-sale'));
    const document = s.wrapper.findComponent(DocumentModal);
    expect([document.props('saleId'), document.props('open')]).toEqual(['s1', true]);
  });

  it('only names the sale to whoever Sales does not let open it', async () => {
    const s = await setup();
    await s.show({ ...DETAIL, sale: { id: 's1', number: '20261205-0001', opens: false } });
    expect(s.text('redsys-payment-sale')).toContain('20261205-0001');
    expect(s.inDoc('redsys-payment-open-sale')).toBeNull();
  });
});

describe('PaymentDetailModal: its actions', () => {
  it('asks the page to print, and to decide an unconfirmed payment', async () => {
    const s = await setup();
    await s.show({ ...DETAIL, status: 'unconfirmed' });
    for (const action of ['print', 'mark-paid', 'mark-not-paid']) await click(s.inDoc(`redsys-payment-${action}`));
    expect(s.wrapper.emitted('print')).toEqual([[]]);
    expect(s.wrapper.emitted('decide')).toEqual([['mark-paid'], ['mark-not-paid']]);
  });

  it('names each icon button for the screen reader and the pointer', async () => {
    const s = await setup();
    await s.show({ ...DETAIL, status: 'unconfirmed' });
    for (const [action, label] of [
      ['print', 'Print receipt'],
      ['mark-paid', 'Mark as paid'],
      ['mark-not-paid', 'Mark as not paid'],
      ['refund-r1-mark-done', 'Mark as returned'],
    ]) {
      const button = s.inDoc(action.startsWith('refund') ? `redsys-${action}` : `redsys-payment-${action}`);
      // Ionic hands the host's aria-label to the button it draws.
      const named = button?.getAttribute('aria-label') ?? button?.shadowRoot?.querySelector('button')?.getAttribute('aria-label');
      expect([named, button?.getAttribute('title')]).toEqual([label, label]);
    }
  });

  it('offers no decision on a payment already decided, and no print without a sale', async () => {
    const s = await setup();
    await s.show({ ...DETAIL, sale: null, refunds: [] });
    expect(s.inDoc('redsys-payment-print')).toBeNull();
    expect(s.inDoc('redsys-payment-mark-paid')).toBeNull();
    expect(s.inDoc('redsys-payment-mark-not-paid')).toBeNull();
  });

  it('asks the page to retry or mark as returned the refund touched, by the refund', async () => {
    const s = await setup();
    await s.show();
    await click(s.inDoc('redsys-refund-r1-retry'));
    await click(s.inDoc('redsys-refund-r1-mark-done'));
    expect(s.wrapper.emitted('settle')).toEqual([
      [{ refund: REFUND, action: 'retry' }],
      [{ refund: REFUND, action: 'mark-done' }],
    ]);
  });

  it('offers nothing on a refund Redsys made', async () => {
    const s = await setup();
    await s.show({ ...DETAIL, refunds: [{ ...REFUND, status: 'done' }] });
    expect(s.inDoc('redsys-refund-r1-retry')).toBeNull();
    expect(s.inDoc('redsys-refund-r1-mark-done')).toBeNull();
  });

  it('lets an employee print but decide nothing', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show({ ...DETAIL, status: 'unconfirmed' });
    expect(s.inDoc('redsys-payment-print')).not.toBeNull();
    expect(s.inDoc('redsys-payment-mark-paid')).toBeNull();
    expect(s.inDoc('redsys-payment-mark-not-paid')).toBeNull();
    expect(s.inDoc('redsys-refund-r1-retry')).toBeNull();
    expect(s.inDoc('redsys-refund-r1-mark-done')).toBeNull();
  });

  it('holds the buttons of the payment and of a refund while the page acts on them', async () => {
    const s = await setup({ busy: new Set(['p1', 'r1']) });
    await s.show({ ...DETAIL, status: 'unconfirmed' });
    for (const testid of ['redsys-payment-print', 'redsys-payment-mark-paid', 'redsys-refund-r1-retry', 'redsys-refund-r1-mark-done']) {
      expect(s.inDoc(testid)?.hasAttribute('disabled'), testid).toBe(true);
    }
  });
});
