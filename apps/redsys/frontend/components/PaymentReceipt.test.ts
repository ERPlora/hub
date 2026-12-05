import { describe, expect, it } from 'vitest';

import ReceiptPaper from '../../../sale/frontend/components/document/ReceiptPaper.vue';
import { errorFrame, flush, mountRedsys } from '../__tests__/mount-redsys';
import { RECEIPT } from '../__tests__/payments';
import PaymentReceipt from './PaymentReceipt.vue';

describe('PaymentReceipt', () => {
  it('reads and paints the payment’s sale and letterhead, with its duplicate mark', async () => {
    const s = await mountRedsys(PaymentReceipt, { props: { paymentId: 'p1' } });
    await s.live();
    expect(s.params('redsys.payment.receipt')).toEqual([{ id: 'p1' }]);
    expect(s.inDoc('redsys-payment-receipt-loading')).not.toBeNull();
    await s.result('redsys.payment.receipt', RECEIPT, { id: 'p1' });
    const paper = s.wrapper.findComponent(ReceiptPaper);
    expect(paper.props('sale')).toEqual(RECEIPT.sale);
    expect(paper.props('letterhead')).toEqual(RECEIPT.letterhead);
    expect(paper.props('duplicate')).toBe(false);
    expect(s.wrapper.emitted('ready')?.[0]?.[0]).toBe(s.inDoc('redsys-payment-receipt'));
  });

  it('a failed read is visible and handed to its caller', async () => {
    const s = await mountRedsys(PaymentReceipt, { props: { paymentId: 'p1' } });
    const call = await s.live();
    call.push(errorFrame(s.subId('redsys.payment.receipt'), 'boom'));
    await flush();
    expect(s.inDoc('redsys-payment-receipt-error')).not.toBeNull();
    expect(s.wrapper.emitted('failed')?.[0]).toEqual(['msg boom']);
  });
});
