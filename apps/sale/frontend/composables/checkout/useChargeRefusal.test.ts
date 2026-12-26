import { describe, expect, it } from 'vitest';
import { nextTick, shallowRef } from 'vue';

import { BLANK_RECIPIENT } from '../../components/checkout/__tests__/checkout-panel';
import type { CheckoutFailure } from './useCheckout';
import { useChargeRefusal } from './useChargeRefusal';

const HOLD_LOST: CheckoutFailure = { kind: 'refused', code: 'service.hold_lost', message: 'The session held is no longer held.' };

function setup(first: CheckoutFailure | null = HOLD_LOST) {
  const failure = shallowRef<CheckoutFailure | null>(null);
  const method = shallowRef('m-card');
  const customer = shallowRef<string | null>('c1');
  const recipient = shallowRef({ ...BLANK_RECIPIENT });
  const said = useChargeRefusal(() => failure.value, { payments: [method], recipient: () => recipient.value, customer: () => customer.value });
  failure.value = first;
  return { failure, method, customer, recipient, ...said };
}

describe('useChargeRefusal', () => {
  it('says the refusal until the way to pay changes', async () => {
    const s = setup();
    await nextTick();
    expect(s.failure.value).toEqual(HOLD_LOST);
    expect(s.shown.value).toEqual(HOLD_LOST);
    s.method.value = 'm-cash';
    await nextTick();
    expect(s.shown.value).toBeNull();
  });

  it('a voucher spent or undone, or a line split, takes it away; the next refusal is said again', async () => {
    const s = setup();
    await nextTick();
    s.linesChanged();
    expect(s.shown.value).toBeNull();
    s.failure.value = { kind: 'refused', code: 'sale.order_changed', message: 'The check changed.' };
    await nextTick();
    expect(s.shown.value).toMatchObject({ code: 'sale.order_changed' });
  });

  it('another customer on the check takes it away; the same customer handed again does not', async () => {
    const s = setup();
    await nextTick();
    s.customer.value = 'c1';
    await nextTick();
    expect(s.shown.value).toEqual(HOLD_LOST);
    s.customer.value = 'c2';
    await nextTick();
    expect(s.shown.value).toBeNull();
  });

  it('«the check changed» stays when its new customer and her details come after it: she may be what changed', async () => {
    const changed: CheckoutFailure = { kind: 'refused', code: 'sale.order_changed', message: 'The check changed.' };
    const s = setup(changed);
    await nextTick();
    s.customer.value = 'c2';
    s.recipient.value = { ...BLANK_RECIPIENT, customer_name: 'Mateo Gil' };
    await nextTick();
    expect(s.shown.value).toEqual(changed);
  });

  it('what it says on a field of the recipient stays under it until that field is edited, also once the notice went', async () => {
    const taxId = 'This tax id is not valid.';
    const s = setup({ kind: 'refused', code: 'sale.tax_id_invalid', message: taxId, fields: { customer_tax_id: taxId } });
    await nextTick();
    expect(s.recipientErrors.value).toEqual({ taxId, idType: undefined });
    s.linesChanged();
    expect([s.shown.value, s.recipientErrors.value]).toEqual([null, { taxId, idType: undefined }]);
    s.recipient.value = { ...BLANK_RECIPIENT, customer_tax_id: 'B12345674' };
    await nextTick();
    expect(s.recipientErrors.value).toBeUndefined();
  });

  it('a charge that may have gone through, or was not made, is always said: nothing the person changes answers it', async () => {
    for (const kind of ['unknown', 'not_charged'] as const) {
      const s = setup({ kind });
      await nextTick();
      s.linesChanged();
      s.method.value = 'm-cash';
      await nextTick();
      expect(s.shown.value).toEqual({ kind });
    }
  });
});
