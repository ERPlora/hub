import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { click, errorFrame, flush, mountRedsys } from '../__tests__/mount-redsys';
import { DETAIL, RECEIPT } from '../__tests__/payments';
import PaymentDetailModal from './PaymentDetailModal.vue';

const OP = 'redsys.payment.get';

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountRedsys(PaymentDetailModal, { props: { paymentId: 'p1', open: true }, locale });
  const call = await m.live();
  const show = async (rev = 1) => m.result(OP, DETAIL, { id: 'p1' }, rev);
  return { ...m, call, show };
}

describe('PaymentDetailModal', () => {
  it('loads the payment and paints its lines, bank details, sale, refunds and decision', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ id: 'p1' }]);
    expect(s.inDoc('redsys-payment-loading')?.textContent).toContain('Loading…');
    await s.show();
    const detail = s.inDoc('redsys-payment-detail');
    expect(s.wrapper.findComponent(FormModal).props('title')).toBe('Table 4');
    expect(detail?.textContent).toContain('Menu of the day');
    expect(detail?.textContent).toContain('No salt');
    expect(detail?.textContent).toContain('261200000001');
    expect(detail?.textContent).toContain('283912');
    expect(detail?.textContent).toContain('20261205-0001');
    expect(detail?.textContent).toContain('SIS0057');
    expect(detail?.textContent).toContain('Ana');
    expect(detail?.textContent).toContain('Test');
  });

  it('emits print and both payment decisions from the detail', async () => {
    const s = await setup();
    await s.result(OP, { ...DETAIL, status: 'unconfirmed' }, { id: 'p1' });
    for (const action of ['print', 'mark-paid', 'mark-not-paid']) {
      await click(s.inDoc(`redsys-payment-${action}`));
    }
    expect(s.wrapper.emitted('print')?.[0]).toEqual(['p1']);
    expect(s.wrapper.emitted('payment-action')?.map(([action]) => action)).toEqual([
      { id: 'p1', action: 'mark-paid' },
      { id: 'p1', action: 'mark-not-paid' },
    ]);
  });

  it('emits retry and mark as returned for the refund touched, never the payment id', async () => {
    const s = await setup();
    await s.show();
    await click(s.inDoc('redsys-refund-r1-retry'));
    await click(s.inDoc('redsys-refund-r1-mark-done'));
    expect(s.wrapper.emitted('refund-action')?.map(([action]) => action)).toEqual([
      { refund: DETAIL.refunds[0], action: 'retry' },
      { refund: DETAIL.refunds[0], action: 'mark-done' },
    ]);
  });

  it('opens the sale’s document through redsys.payment.receipt', async () => {
    const s = await setup();
    await s.show();
    await click(s.inDoc('redsys-payment-sale'));
    await flush();
    expect(s.params('redsys.payment.receipt')).toEqual([{ id: 'p1' }]);
    await s.result('redsys.payment.receipt', RECEIPT, { id: 'p1' });
    expect(s.inDoc('redsys-payment-receipt')).not.toBeNull();
  });

  it('a load failure says so and «Retry» reads it again', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    expect(s.inDoc('redsys-payment-error')?.textContent).toContain('The payment could not be loaded.');
    const streams = s.net.streams.length;
    await click(s.inDoc('redsys-payment-retry'));
    await s.clock.advance(3000);
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.show();
    const detail = s.inDoc('redsys-payment-detail');
    expect(detail?.textContent).toContain('Pagado');
    expect(detail?.textContent).toContain('Devoluciones');
    expect(detail?.textContent).toContain('Pruebas');
  });
});
