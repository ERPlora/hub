// BasketSheet (ONLINE_ORDER-F04): the order a customer is about to send from their table. Each line with what goes
// with it, its note, its quantity with one less and one more, and its amount; the total below; «Send order», which
// waits while it is sent and says why it was refused. With nothing in it, it says the order is empty. Ordered ahead for
// delivery (ONLINE_ORDER-F14), the postal code's zone adds its delivery charge to the total and its minimum holds the
// order back.
import { afterEach, describe, expect, it } from 'vitest';

import { holdLeaveAnimations } from '../../../../packages/ui/src/components/FormModal/__tests__/ionModalStub';
import { click, mountInShell, settle } from '../__tests__/mount-online-order';
import { MONEY, VISITOR, words } from '../__tests__/table-page';
import { type AheadDetails, NO_DETAILS, type Way } from '../lib/ahead';
import type { BasketLine } from '../lib/basket';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { MenuZoneOut } from '../../../../frontend/generated/operation-types/online_order';
import BasketSheet from './BasketSheet.vue';

const CROQUETTES: BasketLine = {
  key: 1,
  kind: 'dish',
  ref: 'p1',
  name: 'Croquettes',
  price: 750,
  picks: [{ id: 'o1', name: 'Aioli', price_delta: 50 }],
  quantity: 2,
  notes: 'No salt',
  unit: 'ud',
  ratio: [1, 1],
};

async function setup(lines: BasketLine[], more: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  return mountInShell(
    BasketSheet,
    { props: { open: true, lines, money: MONEY, ...more }, locale, session: VISITOR },
    { path: '/p/casa-pepe/order/code', session: VISITOR, messages: { en, es } },
  );
}

describe('BasketSheet', () => {
  it('lists each line with what goes with it, its note and its amount, and the total', async () => {
    const s = await setup([CROQUETTES]);
    const line = s.inDoc('oo-order-line-1')!.innerHTML;
    for (const told of ['Croquettes', 'Aioli', 'No salt', '€16.00']) expect(line).toContain(told);
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€16.00');
  });

  it('asks one more or one less of a line', async () => {
    const s = await setup([CROQUETTES]);
    await click(s.inDoc('oo-order-qty-1-plus'));
    await click(s.inDoc('oo-order-qty-1-minus'));
    expect(s.wrapper.emitted('quantity')).toEqual([
      [1, 3],
      [1, 1],
    ]);
  });

  it('takes no more than twenty of a line, as the order is taken', async () => {
    const s = await setup([{ ...CROQUETTES, quantity: 20 }]);
    expect((s.inDoc('oo-order-qty-1-plus') as HTMLButtonElement).disabled).toBe(true);
    expect((s.inDoc('oo-order-qty-1-minus') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says the order is empty and sends nothing', async () => {
    const s = await setup([]);
    expect(s.inDoc('oo-order-empty')!.innerHTML).toContain('Your order is empty');
    expect((s.inDoc('oo-order-sheet-submit') as HTMLButtonElement).disabled).toBe(true);
  });

  it('sends the order', async () => {
    const s = await setup([CROQUETTES]);
    await click(s.inDoc('oo-order-sheet-submit'));
    expect(s.wrapper.emitted('send')).toHaveLength(1);
  });
});

describe('BasketSheet: outside the opening hours', () => {
  it('says orders are not taken now and does not let the order be sent', async () => {
    const s = await setup([CROQUETTES], { closed: true });
    expect(s.inDoc('oo-order-closed')?.textContent).toContain('Orders are not being taken right now');
    expect((s.inDoc('oo-order-sheet-submit') as HTMLElement & { disabled: boolean }).disabled).toBe(true);
  });
});

describe('BasketSheet: ordered ahead for delivery', () => {
  const CENTRE: MenuZoneOut = { postal_codes: ['28001'], min_order: 1500, delivery_fee: 250 };
  const FREE: MenuZoneOut = { postal_codes: ['28002'], min_order: 0, delivery_fee: 0 };
  const TO = (postal_code: string, way: Way = 'delivery'): AheadDetails => ({ ...NO_DETAILS, way, postal_code });
  const delivery = (ahead: AheadDetails, zones: MenuZoneOut[] = [CENTRE, FREE], locale: 'en' | 'es' = 'en') =>
    setup([CROQUETTES], { ahead, ways: ['pickup', 'delivery'], zones }, locale);
  const submit = (s: Awaited<ReturnType<typeof setup>>) =>
    (s.inDoc('oo-order-sheet-submit') as HTMLElement & { disabled: boolean }).disabled;

  it('adds the delivery charge of the postal code’s zone, and the total with it', async () => {
    const s = await delivery(TO('28001'));
    expect(words(s.inDoc('oo-order-delivery')!)).toBe('Delivery · €2.50');
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€18.50');
  });

  it('says a zone’s delivery is free', async () => {
    const s = await delivery(TO('28002'));
    expect(words(s.inDoc('oo-order-delivery')!)).toBe('Delivery · Free');
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€16.00');
  });

  it('adds no charge while the postal code is of no zone, or the order is for pickup', async () => {
    for (const ahead of [TO('08001'), TO(''), TO('28001', 'pickup')]) {
      const s = await delivery(ahead);
      expect(s.inDoc('oo-order-delivery')).toBeNull();
      expect(s.inDoc('oo-order-total')!.textContent).toContain('€16.00');
      s.wrapper.unmount();
    }
  });

  it('says the zone’s minimum and waits while the dishes do not reach it', async () => {
    const s = await delivery(TO('28001'), [{ ...CENTRE, min_order: 2000 }]);
    expect(s.inDoc('oo-order-sheet-hint')!.textContent).toContain(
      'The minimum delivery order in your area is €20.00: add something else.',
    );
    expect(submit(s)).toBe(true);
  });

  it('says the zone’s minimum in the foot of the sheet, with «Send order», which stays on view while the fields scroll', async () => {
    const s = await delivery(TO('28001'), [{ ...CENTRE, min_order: 2000 }]);
    expect(s.inDoc('oo-order-sheet-hint')!.parentElement!.contains(s.inDoc('oo-order-sheet-submit'))).toBe(true);
  });

  it('sends once the dishes reach the minimum, without its charge', async () => {
    const s = await delivery(TO('28001'), [{ ...CENTRE, min_order: 1600 }]);
    expect(s.inDoc('oo-order-sheet-hint')).toBeNull();
    expect(submit(s)).toBe(false);
  });

  it('does not blame the minimum once it is reached, when «Send order» waits for something else', async () => {
    const zones = [{ ...CENTRE, min_order: 1600 }];
    const s = await setup([CROQUETTES], { ahead: TO('28001'), ways: ['delivery'], zones, closed: true });
    expect(submit(s)).toBe(true);
    expect(s.inDoc('oo-order-sheet-hint')).toBeNull();
  });

  it('a postal code corrected stays corrected when the sheet is closed to add a dish and opened again', async () => {
    const reason = 'We do not take orders to that postal code.';
    const refusal = { status: 422, code: 'invalid_payload', message: 'Check the highlighted details.', fields: { 'delivery.postal_code': reason } };
    const s = await setup([CROQUETTES], { ahead: TO('08001'), ways: ['pickup', 'delivery'], zones: [CENTRE], error: refusal });
    const shown = () => (s.inDoc('oo-delivery-postal-code') as HTMLElement & { errorText?: string }).errorText || '';
    expect(shown()).toBe(reason);
    s.inDoc('oo-delivery-postal-code')!.dispatchEvent(new Event('input', { bubbles: true }));
    await s.wrapper.setProps({ ahead: TO('28001') });
    expect(shown()).toBe('');

    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await settle();
    expect([shown(), words(s.inDoc('oo-order-delivery')!)]).toEqual(['', 'Delivery · €2.50']);
  });

  // The page empties the order it sent and closes the sheet at once: on its way out the sheet still shows what was sent.
  describe('while it closes', () => {
    let endLeaves: () => void = () => {};
    afterEach(() => endLeaves());
    const closeEmptied = async (s: Awaited<ReturnType<typeof setup>>) => {
      endLeaves = holdLeaveAnimations();
      await s.wrapper.setProps({ lines: [], open: false });
    };

    it('keeps the order it had: the one just sent never reads empty nor short of the minimum', async () => {
      const s = await delivery(TO('28001'));
      await closeEmptied(s);
      expect(s.inDoc('oo-order-empty')).toBeNull();
      expect(s.inDoc('oo-order-sheet-hint')).toBeNull();
      expect(s.inDoc('oo-order-line-1')).not.toBeNull();
      expect(s.inDoc('oo-order-total')!.textContent).toContain('€18.50');
    });

    it('keeps the server’s total it showed', async () => {
      const figures = { dishes: 1761, lines: [1761], delivery_fee: 0, total: 1761, failed: false };
      const s = await setup([CROQUETTES], { figures });
      endLeaves = holdLeaveAnimations();
      await s.wrapper.setProps({ lines: [], open: false, figures: { ...figures, dishes: 0, lines: [], total: 0 } });
      expect(s.inDoc('oo-order-total')!.textContent).toContain('€17.61');
    });

    it('sends nothing at a press', async () => {
      const s = await delivery(TO('28001'));
      await closeEmptied(s);
      await click(s.inDoc('oo-order-sheet-submit'));
      expect(s.wrapper.emitted('send')).toBeUndefined();
    });

    it('opened again, shows the order as it is now', async () => {
      const s = await delivery(TO('28001'));
      await closeEmptied(s);
      endLeaves();
      await settle();
      await s.wrapper.setProps({ open: true });
      await settle();
      expect(s.inDoc('oo-order-empty')).not.toBeNull();
      expect(s.inDoc('oo-order-line-1')).toBeNull();
    });
  });

  it('asks how and where the order goes, and gives back what is typed', async () => {
    const s = await delivery(TO('28001'));
    expect(s.inDoc('oo-ahead-way-delivery')!.getAttribute('aria-pressed')).toBe('true');
    await click(s.inDoc('oo-ahead-way-pickup'));
    expect(s.wrapper.emitted('update:ahead')?.at(-1)).toEqual([TO('28001', 'pickup')]);
  });

  it('speaks Spanish', async () => {
    const s = await delivery(TO('28001'), [{ ...CENTRE, min_order: 2000 }], 'es');
    expect(words(s.inDoc('oo-order-delivery')!)).toBe('Envío · 2,50 €');
    expect(words(s.inDoc('oo-order-sheet-hint')!)).toContain(
      'El pedido mínimo a domicilio en tu zona es de 20,00 €: añade algo más.',
    );
    const free = await delivery(TO('28002'), [FREE], 'es');
    expect(words(free.inDoc('oo-order-delivery')!)).toBe('Envío · Gratis');
  });
});

// While the business's prices do not carry the VAT (ONLINE_ORDER-F04, F09, F14), the server values the order: its
// total and its dishes are the server's, never the sum of what the lines show.
describe('BasketSheet with the server’s figures', () => {
  const CENTRE: MenuZoneOut = { postal_codes: ['28001'], min_order: 1700, delivery_fee: 275 };
  const sent = (s: Awaited<ReturnType<typeof setup>>) =>
    (s.inDoc('oo-order-sheet-submit') as HTMLElement & { disabled: boolean }).disabled;
  const valued = (figures: object, more: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') =>
    setup([CROQUETTES], { figures, ...more }, locale);

  it('shows the server’s total and each line’s share of it, not what the lines would add up to', async () => {
    const s = await valued({ dishes: 1761, lines: [1761], delivery_fee: 0, total: 1761, failed: false });
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€17.61');
    expect(s.inDoc('oo-order-line-1')!.innerHTML).toContain('€17.61');
    expect(sent(s)).toBe(false);
  });

  it('keeps «Send order» waiting while the total is worked out', async () => {
    const s = await valued({ dishes: null, lines: null, delivery_fee: null, total: null, failed: false });
    expect(s.inDoc('oo-order-total-pending')).not.toBeNull();
    expect(sent(s)).toBe(true);
  });

  it('says when the total could not be worked out, and still lets the order go: the server prices it', async () => {
    const s = await valued({ dishes: null, lines: null, delivery_fee: null, total: null, failed: true }, {}, 'es');
    expect(words(s.inDoc('oo-order-total')!)).toContain('Total no disponible ahora');
    expect(sent(s)).toBe(false);
  });

  it('reaches the zone’s minimum with the dishes as the server values them', async () => {
    const ahead: AheadDetails = { ...NO_DETAILS, way: 'delivery', postal_code: '28001' };
    // The lines add up to 16,00 €; with their VAT the server says 17,61 €, over the 17,00 € the zone asks.
    const figures = { dishes: 1761, lines: [1760], delivery_fee: 276, total: 2036, failed: false };
    const s = await valued(figures, { ahead, ways: ['delivery'], zones: [CENTRE] });
    expect(s.inDoc('oo-order-sheet-hint')).toBeNull();
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€20.36');
    // The till shares the VAT of the rate among the lines and the charge: each is said at its share.
    expect(s.inDoc('oo-order-line-1')!.innerHTML).toContain('€17.60');
    expect(words(s.inDoc('oo-order-delivery')!)).toBe('Delivery · €2.76');
  });
});
