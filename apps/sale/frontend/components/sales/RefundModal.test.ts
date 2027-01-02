// The Refund window (SALE-F31): «Refund sale <number>» around the refund body, which only exists (and
// only reads what can go back) while the window is open. A refund recorded closes it.
import { FormModal } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { flush, ionValue, mountSale } from '../../__tests__/mount-sale';
import { REFUND_OPTIONS } from '../../__tests__/refund-options';
import type { SaleRow } from '../../../../../frontend/generated/operation-types/sale';
import RefundForm from './RefundForm.vue';
import RefundModal from './RefundModal.vue';

const SALE = { id: 's1', number: '20261014-0007' } as SaleRow;

async function setup(open = true, locale: 'en' | 'es' = 'en') {
  const m = await mountSale(RefundModal, { props: { open, sale: SALE }, locale });
  await m.clock.advance(150);
  return m;
}

describe('RefundModal', () => {
  it('is «Refund sale <number>» and reads what can go back only while open', async () => {
    const closed = await setup(false);
    expect(closed.params('sale.refund.options')).toEqual([]);
    const s = await setup();
    expect(s.inDoc('sale-refund')?.getAttribute('aria-label')).toBe('Refund sale 20261014-0007');
    expect(s.wrapper.findComponent(RefundForm).props('saleId')).toBe('s1');
    expect(s.params('sale.refund.options')).toEqual([{ sale_id: 's1' }]);
    // Its own button is the body's «Refund <amount>»: no generic Save / Cancel.
    expect(s.inDoc('sale-refund-submit')).toBeNull();
  });

  it('a refund recorded closes it', async () => {
    const s = await setup();
    s.wrapper.findComponent(RefundForm).vm.$emit('refunded');
    await flush();
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
    expect(s.wrapper.emitted('refunded')).toHaveLength(1);
  });

  it('Enter in a field asks the body to refund (it answers with what is missing)', async () => {
    const s = await setup();
    await s.result('sale.refund.options', REFUND_OPTIONS);
    s.wrapper.findComponent(FormModal).vm.$emit('submit');
    await flush();
    expect(toastError).toHaveBeenCalledWith('A refund needs a reason.');
  });

  it('speaks Spanish', async () => {
    const s = await setup(true, 'es');
    expect(s.inDoc('sale-refund')?.getAttribute('aria-label')).toBe('Devolver la venta 20261014-0007');
  });
});

describe('RefundModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    await s.result('sale.refund.options', REFUND_OPTIONS);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('sale-refund'),
      change: () => ionValue(s.inDoc('refund-reason'), 'Mistake', 'ionInput'),
      restore: () => ionValue(s.inDoc('refund-reason'), '', 'ionInput'),
    });
  });
});
