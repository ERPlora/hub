// «Refund» again after an answer that never came (SALE-F31): the refund may already be recorded, and the live options
// already count it (the line «Already returned», less left on each tender). The retry sends what the first try sent,
// with its key, so the server answers with the refund it recorded instead of refusing the key for other lines (hub#4532).
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { REFUND_OPTIONS } from '../../__tests__/refund-options';
import { click, ionValue, mountSale } from '../../__tests__/mount-sale';
import type { LineOption, RefundOptionsOut } from '../../../../../frontend/generated/operation-types/sale';
import RefundForm from './RefundForm.vue';
import RefundLines from './RefundLines.vue';

const SALAD: LineOption = {
  line_id: 'a',
  name: 'Salad',
  unit: 'ud',
  quantity: '1.000',
  returned: '0.000',
  left: '1.000',
  line_total: 750,
  is_gift: false,
  paid_by_voucher: false,
  voucher_name: '',
};
const BEFORE: RefundOptionsOut = {
  ...REFUND_OPTIONS,
  total: 1500,
  refundable_total: 1500,
  tenders: [{ ...REFUND_OPTIONS.tenders[0], charged: 1500, remaining: 1500 }],
  lines: [SALAD, { ...SALAD, line_id: 'b', name: 'Steak' }],
};
/** The same sale once the lost refund of the salad is recorded. */
const AFTER: RefundOptionsOut = {
  ...BEFORE,
  refunded_total: 750,
  refundable_total: 750,
  tenders: [{ ...BEFORE.tenders[0], refunded: 750, remaining: 750 }],
  lines: [{ ...SALAD, returned: '1.000', left: '0.000' }, BEFORE.lines[1]],
};
/** The same sale once a lost refund of all of it is recorded: nothing is left. */
const ALL_BACK: RefundOptionsOut = {
  ...AFTER,
  status: 'refunded',
  refunded_total: 1500,
  refundable_total: 0,
  tenders: [{ ...BEFORE.tenders[0], refunded: 1500, remaining: 0, refundable: false, reason: 'already_refunded' }],
  lines: AFTER.lines.map((line) => ({ ...line, returned: '1.000', left: '0.000' })),
};

/** The window with `picked` marked and a reason, after a «Refund» whose answer never came. */
async function lost(picked: Record<string, number>) {
  const m = await mountSale(RefundForm, { props: { saleId: 's1' } });
  await m.live();
  await m.result('sale.refund.options', BEFORE);
  m.wrapper.findComponent(RefundLines).vm.$emit('update:picked', picked);
  await ionValue(m.find('refund-reason').element, 'Cold', 'ionInput');
  m.net.onApi(() => {
    throw new TypeError('offline');
  });
  await click(m.find('refund-confirm').element);
  return m;
}

async function lostThenRecorded(picked: Record<string, number>, recorded: RefundOptionsOut) {
  const m = await lost(picked);
  await m.result('sale.refund.options', recorded, {}, 2);
  m.answer(200, { already: true, refund_id: 'r1', sale_id: 's1', total: 750, fully_refunded: recorded.status === 'refunded' });
  await click(m.find('refund-confirm').element);
  return { ...m, refunds: () => m.sent().filter((call) => call.path === '/api/sale/sales/refund').map((call) => call.body) };
}

describe('RefundForm: «Refund» again after an answer that never came', () => {
  it('sends the very same refund, its line included, and is done', async () => {
    const s = await lostThenRecorded({ a: 1000 }, AFTER);
    const [first, again] = s.refunds();
    expect(first).toMatchObject({ lines: [{ line_id: 'a', quantity: '1.000' }], allocations: [{ payment_id: 'p1', amount: 750 }] });
    expect(again).toEqual(first);
    expect(toastSuccess).toHaveBeenCalledWith('Refund recorded.');
    expect(s.wrapper.emitted('refunded')).toHaveLength(1);
  });

  it('still offers «Refund» once the lost refund has left nothing to refund, and sends it again', async () => {
    const s = await lostThenRecorded({ a: 1000, b: 1000 }, ALL_BACK);
    const [first, again] = s.refunds();
    expect(again).toEqual(first);
    expect(s.wrapper.emitted('refunded')).toHaveLength(1);
  });

  it('stops sending that refund once the server refuses it in words: the window reads the sale again', async () => {
    const m = await lost({ a: 1000, b: 1000 });
    m.answer(409, { error: { code: 'sale.refund_line_already_returned', message: 'One of the lines marked already came back with another refund.' } });
    await click(m.find('refund-confirm').element);
    await m.result('sale.refund.options', ALL_BACK, {}, 2);
    expect(m.wrapper.find('[data-testid="refund-nothing"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="refund-confirm"]').exists()).toBe(false);
  });
});
