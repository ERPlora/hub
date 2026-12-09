// The charge sheet when the network goes at the very tap on «Charge» (SALE-F06): the answer is lost, so is every
// lookup, and the sheet says it could not confirm the charge. When the connection comes back the till asks by the
// attempt's key again: recorded, the sheet finishes as a charge, even though the check, closed by that very charge,
// can no longer be read («the check changed… nothing was charged» would be a lie); not recorded, it says so.
import { DEFAULT_RETRY_MS } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { BYE, click, errorFrame, flush, HELLO, resultFrame } from '../../__tests__/mount-sale';
import { RECOVERY_DELAY_MS } from '../../composables/checkout/useCheckout';
import { PREVIEW_OP, preview, SALE, setup } from './__tests__/checkout-panel';

const BY_KEY = '/api/sale/sales/by_key';

/** A card charge sent as the network goes: no answer, no lookup, the stream reconnecting. */
async function chargeOffline() {
  const s = await setup();
  await click(s.find('sale-checkout-method-m-card').element);
  s.replies({});
  s.net.lastStream().push(BYE);
  await click(s.confirm());
  await s.clock.advance(RECOVERY_DELAY_MS);
  await flush();
  expect(s.text('sale-checkout-error')).toBe("We couldn't confirm whether this charge went through. Check it in Sales before charging again.");
  return s;
}

/** The connection comes back: the stream says hello and the check is read again, with what the server says now. */
async function connectionBack(s: Awaited<ReturnType<typeof chargeOffline>>, frames: (subId: string) => string): Promise<void> {
  await s.clock.advance(DEFAULT_RETRY_MS);
  const call = s.net.lastStream();
  call.push(HELLO);
  call.push(frames(s.subId(PREVIEW_OP)));
  await flush();
}

describe('CheckoutPanel: the network goes at the tap on «Charge» (SALE-F06)', () => {
  it('recorded: when the connection comes back it finishes as a charge, never «nothing was charged», and charges once', async () => {
    const s = await chargeOffline();
    s.replies({ [BY_KEY]: [Response.json({ found: true, sale: { ...SALE, already: true } })] });
    await connectionBack(s, (id) => errorFrame(id, 'sale.order_changed'));
    expect(s.wrapper.emitted('charged')).toEqual([[{ ...SALE, already: true }, []]]);
    expect(s.find('sale-checkout-read-error').exists()).toBe(false);
    expect(s.find('sale-checkout-error').exists()).toBe(false);
    expect(s.charges()).toHaveLength(1);
  });

  it('not recorded: when the connection comes back it says nothing was charged, and «Charge» is there again', async () => {
    const s = await chargeOffline();
    s.replies({ [BY_KEY]: [Response.json({ found: false, sale: null })] });
    await connectionBack(s, (id) => resultFrame(id, preview(), 2));
    expect(s.wrapper.emitted('charged')).toBeUndefined();
    expect(s.text('sale-checkout-error')).toBe(
      "The server isn't responding (it may be restarting). Try again in a few seconds and, if it keeps happening, call the manager.",
    );
    expect(s.find('sale-checkout-read-error').exists()).toBe(false);
    expect(s.confirm().disabled).toBe(false);
    expect(s.charges()).toHaveLength(1);
  });

  it('not recorded, and the check did change meanwhile: now it is known, so the sheet says the check changed', async () => {
    const s = await chargeOffline();
    s.replies({ [BY_KEY]: [Response.json({ found: false, sale: null })] });
    await connectionBack(s, (id) => errorFrame(id, 'sale.order_changed'));
    expect(s.find('sale-checkout-read-error').exists()).toBe(true);
    expect(s.wrapper.emitted('charged')).toBeUndefined();
    expect(s.charges()).toHaveLength(1);
  });

  it('with the charge still in flight, the check it has just closed does not say «nothing was charged»', async () => {
    const s = await setup();
    await click(s.find('sale-checkout-method-m-card').element);
    let answer!: (r: Response) => void;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await click(s.confirm());
    s.net.lastStream().push(errorFrame(s.subId(PREVIEW_OP), 'sale.order_changed'));
    await flush();
    expect(s.find('sale-checkout-read-error').exists()).toBe(false);
    answer(Response.json(SALE));
    await flush();
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, []]]);
    expect(s.find('sale-checkout-read-error').exists()).toBe(false);
  });

  it('while it is still unknown, a check that cannot be read does not say «nothing was charged»', async () => {
    const s = await chargeOffline();
    await connectionBack(s, (id) => errorFrame(id, 'sale.order_changed'));
    await s.clock.advance(RECOVERY_DELAY_MS);
    await flush();
    expect(s.find('sale-checkout-read-error').exists()).toBe(false);
    expect(s.text('sale-checkout-error')).toBe("We couldn't confirm whether this charge went through. Check it in Sales before charging again.");
    expect(s.wrapper.emitted('charged')).toBeUndefined();
  });
});
