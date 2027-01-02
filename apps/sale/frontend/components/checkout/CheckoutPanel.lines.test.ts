// Which lines the charge sheet charges (SALE-F22, F27): part of the check, frozen as it was when the sheet
// opened, and the lines a voucher pays.
import { describe, expect, it } from 'vitest';

import type { CustomerSnapshot } from '../../../../customer/frontend/components/CustomerSearch.vue';
import { click, MANAGER } from '../../__tests__/mount-sale';
import { CUSTOMER, preview, PREVIEW_OP, SALE, setup } from './__tests__/checkout-panel';
import { previewLine } from './__tests__/vouchers';
import VoucherChooser from './VoucherChooser.vue';
import VoucherLines from './VoucherLines.vue';

/** Charged by card, the sale coming back: the check's version the charge sent. */
async function chargedVersion(s: Awaited<ReturnType<typeof setup>>): Promise<number | null | undefined> {
  s.replies({ '/api/sale/sales': [Response.json(SALE)] });
  await click(s.find('sale-checkout-method-m-card').element);
  await click(s.confirm());
  return s.body().order_version;
}

describe('CheckoutPanel: part of the check (SALE-F22)', () => {
  it('values only the lines marked and says how many of the whole check', async () => {
    const s = await setup({ props: { lineIds: ['l1', 'l2'] }, preview: null });
    expect(s.params(PREVIEW_OP)).toEqual([{ order_id: 'o1', line_ids: ['l1', 'l2'] }, { order_id: 'o1' }]);
    await s.push(PREVIEW_OP, preview({ total: 1800, lines_count: 2 }), (p) => 'line_ids' in p);
    await s.push(PREVIEW_OP, preview({ total: 8000, lines_count: 5 }), (p) => !('line_ids' in p));
    expect(s.text('sale-checkout-total')).toBe('€18.00');
    expect(s.text('sale-checkout-partial')).toBe('Paying 2 lines of €80.00');
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    expect(s.body()).toMatchObject({ order_id: 'o1', line_ids: ['l1', 'l2'] });
  });

  it('one line: «Paying 1 line of …»', async () => {
    const s = await setup({ props: { lineIds: ['l1'] }, preview: null });
    await s.push(PREVIEW_OP, preview({ total: 900, lines_count: 1 }), (p) => 'line_ids' in p);
    await s.push(PREVIEW_OP, preview({ total: 8000 }), (p) => !('line_ids' in p));
    expect(s.text('sale-checkout-partial')).toBe('Paying 1 line of €80.00');
  });
});

describe('CheckoutPanel: it charges what it showed (frozen when it opens)', () => {
  it('the check changing under the sheet: the charge keeps the lines marked at opening and the version it painted; the 409 stays in the sheet', async () => {
    const s = await setup({ props: { lineIds: ['l1'], orderVersion: 3 }, preview: null });
    await s.push(PREVIEW_OP, preview({ total: 900, order_version: 3 }), (p) => 'line_ids' in p);
    await s.push(PREVIEW_OP, preview({ total: 8000, order_version: 3 }), (p) => !('line_ids' in p));
    // The till's live check moves on under the sheet: the mark drops, the version grows.
    await s.wrapper.setProps({ lineIds: [], orderVersion: 5 });
    await s.reopen();
    expect(s.params(PREVIEW_OP)).toEqual([{ order_id: 'o1', line_ids: ['l1'] }, { order_id: 'o1' }]);
    expect(s.text('sale-checkout-partial')).toBe('Paying 1 line of €80.00');
    const message = 'The check changed while it was being charged. Nothing was charged.';
    s.replies({ '/api/sale/sales': [Response.json({ error: { code: 'sale.order_changed', message } }, { status: 409 })] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    expect(s.body()).toMatchObject({ order_id: 'o1', line_ids: ['l1'], order_version: 3 });
    expect(s.text('sale-checkout-error')).toBe(message);
    expect(s.wrapper.emitted('charged')).toBeUndefined();
  });

  it('sends the version of the total it paints (the preview’s), not the till’s', async () => {
    const s = await setup({ props: { orderVersion: 3 }, preview: preview({ order_version: 4, total: 4300 }) });
    expect(await chargedVersion(s)).toBe(4);
  });

  it('a check that grows under the open sheet (an order from the table’s QR) is never charged in silence: the press is refused with the new amount in view, and the next one charges it', async () => {
    const s = await setup({ preview: preview({ total: 3820, order_version: 3 }) });
    await click(s.find('sale-checkout-method-m-card').element);
    await s.push(PREVIEW_OP, preview({ total: 4170, order_version: 4 }));
    const message = 'The check changed while it was being charged. Nothing was charged.';
    s.replies({ '/api/sale/sales': [Response.json({ error: { code: 'sale.order_changed', message } }, { status: 409 }), Response.json(SALE)] });
    await click(s.confirm());
    expect(s.body().order_version).toBe(3);
    expect(s.text('sale-checkout-error')).toBe(message);
    expect(s.text('sale-checkout-total')).toBe('€41.70');
    expect(s.wrapper.emitted('charged')).toBeUndefined();
    await click(s.confirm());
    expect(s.body().order_version).toBe(4);
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, []]]);
  });

  it('a second order that comes once the sheet said the check changed is not charged in silence either', async () => {
    const s = await setup({ preview: preview({ total: 3820, order_version: 3 }) });
    await click(s.find('sale-checkout-method-m-card').element);
    await s.push(PREVIEW_OP, preview({ total: 4170, order_version: 4 }));
    const changed = () => Response.json({ error: { code: 'sale.order_changed', message: 'The check changed.' } }, { status: 409 });
    s.replies({ '/api/sale/sales': [changed(), changed(), Response.json(SALE)] });
    await click(s.confirm());
    await s.push(PREVIEW_OP, preview({ total: 4520, order_version: 5 }));
    await click(s.confirm());
    expect(s.body().order_version).toBe(4);
    expect(s.wrapper.emitted('charged')).toBeUndefined();
    await click(s.confirm());
    expect(s.body().order_version).toBe(5);
  });

  it('the till’s own round to the kitchen right before opening: a total still on the version before it charges the till’s', async () => {
    const s = await setup({ props: { orderVersion: 5 }, preview: preview({ order_version: 4 }) });
    await s.push(PREVIEW_OP, preview({ order_version: 5 }));
    expect(await chargedVersion(s)).toBe(5);
  });

  it('hands the sale up with the lines it charged (none = the whole check)', async () => {
    const s = await setup({ props: { lineIds: ['l1', 'l2'] }, preview: null });
    await s.push(PREVIEW_OP, preview({ total: 1800 }), (p) => 'line_ids' in p);
    await s.push(PREVIEW_OP, preview({ total: 8000 }), (p) => !('line_ids' in p));
    await s.wrapper.setProps({ lineIds: ['l2'] });
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, ['l1', 'l2']]]);
  });
});

describe('CheckoutPanel: lines paid with a voucher (SALE-F27)', () => {
  /** Services on in this business, and the person may spend sessions. */
  const WITH_SERVICES = { ...MANAGER, permissions: [...MANAGER.permissions, 'service.redeem_package'], apps: [{ label: 'service', state: 'on' as const }] };
  const LINES = [previewLine('l1'), previewLine('l2', { service_id: null, name: 'Champú', line_total: 1750 })];
  const ANA: CustomerSnapshot = { ...CUSTOMER, customer_id: 'c9', customer_name: 'Ana' };

  it('with Services on and a customer, «Lines paid another way» gets the lines of this charge', async () => {
    const s = await setup({ session: WITH_SERVICES, props: { customer: ANA }, preview: preview({ lines: LINES }) });
    const section = s.wrapper.findComponent(VoucherLines);
    expect(section.props()).toEqual({ orderId: 'o1', lines: LINES, customerId: 'c9' });
  });

  it('without Services on, or without the permission to spend sessions, there is no such section', async () => {
    const off = await setup({ session: { ...WITH_SERVICES, apps: [] }, props: { customer: ANA }, preview: preview({ lines: LINES }) });
    expect(off.wrapper.findComponent(VoucherLines).exists()).toBe(false);
    const inactive = await setup({ session: { ...WITH_SERVICES, apps: [{ label: 'service', state: 'off' as const }] }, props: { customer: ANA }, preview: preview({ lines: LINES }) });
    expect(inactive.wrapper.findComponent(VoucherLines).exists()).toBe(false);
    const denied = await setup({ session: { ...WITH_SERVICES, permissions: MANAGER.permissions }, props: { customer: ANA }, preview: preview({ lines: LINES }) });
    expect(denied.wrapper.findComponent(VoucherLines).exists()).toBe(false);
  });

  it('without a customer the section still gets the lines (it lists only those a voucher already pays)', async () => {
    const s = await setup({ session: WITH_SERVICES, preview: preview({ lines: LINES }) });
    expect(s.wrapper.findComponent(VoucherLines).props('customerId')).toBeNull();
  });

  it('a line split to pay with a voucher in a part charge takes its new lines into this charge', async () => {
    const s = await setup({ session: WITH_SERVICES, props: { lineIds: ['l1'], customer: ANA }, preview: null });
    await s.push(PREVIEW_OP, preview({ total: 5000, lines: [previewLine('l1', { quantity: '2.000', line_total: 5000 })] }), (p) => 'line_ids' in p);
    await s.push(PREVIEW_OP, preview({ total: 8000 }), (p) => !('line_ids' in p));
    s.wrapper.findComponent(VoucherLines).vm.$emit('split', ['l8']);
    await s.reopen();
    expect(s.params(PREVIEW_OP)).toHaveLength(2);
    expect(s.params(PREVIEW_OP)).toEqual(expect.arrayContaining([{ order_id: 'o1', line_ids: ['l1', 'l8'] }, { order_id: 'o1' }]));
    await s.push(PREVIEW_OP, preview({ total: 2500 }), (p) => 'line_ids' in p);
    await s.push(PREVIEW_OP, preview({ total: 8000 }), (p) => !('line_ids' in p));
    s.replies({ '/api/sale/sales': [Response.json(SALE)] });
    await click(s.find('sale-checkout-method-m-card').element);
    await click(s.confirm());
    expect(s.body()).toMatchObject({ line_ids: ['l1', 'l8'] });
    expect(s.wrapper.emitted('charged')).toEqual([[SALE, ['l1', 'l8']]]);
  });

  /** The version charged once a write of the sheet on a check painted at version 3 left `wrote`, and the total came back. */
  async function chargedAfterOwnWrite(wrote: number): Promise<number | null | undefined> {
    const s = await setup({ session: WITH_SERVICES, props: { customer: ANA }, preview: preview({ order_version: 3, lines: LINES }) });
    s.wrapper.findComponent(VoucherLines).vm.$emit('wrote', wrote);
    await s.push(PREVIEW_OP, preview({ total: 2500, order_version: wrote, lines: LINES }));
    return chargedVersion(s);
  }

  it('what the sheet itself writes on the check (a voucher spent, undone or a line split) moves on the version it charges', async () => {
    expect(await chargedAfterOwnWrite(4)).toBe(4);
  });

  it('a write of its own that skips a version leaves the one it painted: someone else changed the check meanwhile', async () => {
    expect(await chargedAfterOwnWrite(5)).toBe(3);
  });

  describe('a charge refused over a line’s voucher (SERVICE-F25)', () => {
    const HELD = previewLine('l1', { paid_by_voucher: true, voucher_name: 'Bono 5 cortes', voucher_remaining: 3, line_total: 0 });
    const HOLD_LOST =
      'The session held from “Bono 5 cortes” is no longer held (its day passed or it was released). Take the voucher off the line and apply it again.';
    const NOT_HERS = 'The voucher “Bono 5 cortes” belongs to another customer: charge the sale to its owner or take the voucher off the line.';

    /** The sheet of a check whose haircut a voucher pays, after a card charge the server refused with `message`. */
    async function refused(code: string, message: string) {
      const s = await setup({ session: WITH_SERVICES, props: { customer: ANA }, preview: preview({ total: 1750, lines: [HELD, LINES[1]] }) });
      s.replies({
        '/api/sale/sales': [Response.json({ error: { code, message } }, { status: 409 })],
        '/api/sale/orders/remove_voucher': [Response.json({ id: 'o1', version: 4 })],
      });
      await click(s.find('sale-checkout-method-m-card').element);
      await click(s.confirm());
      expect(s.text('sale-checkout-error')).toBe(message);
      return s;
    }

    it('goes once the voucher is undone, and does not come back when a session is spent again', async () => {
      const s = await refused('service.hold_lost', HOLD_LOST);
      await click(s.find('voucher-l1-undo').element);
      expect(s.find('sale-checkout-error').exists()).toBe(false);
      await s.push(PREVIEW_OP, preview({ total: 4250, order_version: 4, lines: LINES }));
      s.wrapper.findComponent(VoucherChooser).vm.$emit('spent', 5);
      await s.push(PREVIEW_OP, preview({ total: 1750, order_version: 5, lines: [HELD, LINES[1]] }));
      expect(s.find('sale-checkout-error').exists()).toBe(false);
    });

    it('goes once the check is the customer’s of another person, the voucher’s owner', async () => {
      const s = await refused('service.hold_customer_mismatch', NOT_HERS);
      await s.wrapper.setProps({ customer: { ...ANA, customer_id: 'c10', customer_name: 'Inés' } });
      expect(s.find('sale-checkout-error').exists()).toBe(false);
    });

    it('stays while nothing it is about changes: the live total coming again is not a change', async () => {
      const s = await refused('service.hold_lost', HOLD_LOST);
      await s.wrapper.setProps({ customer: { ...ANA } });
      await s.push(PREVIEW_OP, preview({ total: 1750, lines: [HELD, LINES[1]] }));
      expect(s.text('sale-checkout-error')).toBe(HOLD_LOST);
    });
  });

  it('a check paid whole with vouchers is charged at 0 without any payment', async () => {
    const s = await setup({
      session: WITH_SERVICES,
      props: { customer: ANA },
      preview: preview({ total: 0, subtotal: 0, tax_total: 0, lines: [previewLine('l1', { paid_by_voucher: true, voucher_name: 'Bono', voucher_remaining: 3, line_total: 0 })] }),
    });
    expect(s.text('sale-checkout-total')).toBe('€0.00');
    s.replies({ '/api/sale/sales': [Response.json({ ...SALE, total: 0 })] });
    await click(s.confirm());
    expect(s.body()).toMatchObject({ order_id: 'o1', payments: [], customer_id: 'c9' });
  });
});
