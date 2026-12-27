// The check column (WORKBOOK «Vender» — «Cuenta»): the bar (park, customer, open checks, close), the
// heading (title and chips), the lines and the foot, from what the page knows of the check. It paints and
// asks; the page writes. «Open checks» opens its dropdown here, and Android's Back closes it (base's `erplora:back`).
import { describe, expect, it } from 'vitest';
import { h, ref } from 'vue';

import { SHELL_BACK_EVENT } from '@erplora/ui/shell';
import { click, errorFrame, ionValue, mountSale, settle } from '../../__tests__/mount-sale';
import { plain } from '../../lib/format';
import { line, order, preview, settings } from './__tests__/fixtures';
import CartFooter from './CartFooter.vue';
import CartHeading from './CartHeading.vue';
import CartLines from './CartLines.vue';
import CartToolbar from './CartToolbar.vue';
import KitchenTickets from './KitchenTickets.vue';
import OpenChecksPopover from './OpenChecksPopover.vue';
import PosCart from './PosCart.vue';

const CHECK = order({ label: 'Table 4', discount_percent: '10.00', lines: [line({ id: 'l1' }), line({ id: 'l2', product_id: 'p2' })] });

function props(over: Record<string, unknown> = {}) {
  return {
    order: CHECK,
    label: 'Table 4',
    total: 270,
    figures: preview({ ticket_discount_amount: 30 }),
    marks: ['l2'],
    staffNames: { s1: 'Marta' },
    settings: settings(),
    customerName: 'Lucía',
    staffId: 's1',
    staffName: 'Marta',
    needsCustomer: false,
    busy: false,
    drawer: false,
    openChecks: 2,
    ...over,
  };
}

async function setup(over: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountSale(
    { setup: () => () => h(PosCart, props(over), { customer: () => h('button', { 'data-testid': 'slot-customer' }, 'Lucía') }) },
    { locale },
  );
  return { ...m, cart: () => m.wrapper.findComponent(PosCart) };
}

describe('PosCart', () => {
  it('hands each piece what it paints', async () => {
    const m = await setup();
    expect(m.wrapper.findComponent(CartToolbar).props()).toMatchObject({ parkingEnabled: true, hasLines: true, openChecks: 2, drawer: false });
    expect(m.find('slot-customer').exists()).toBe(true);
    expect(m.wrapper.findComponent(CartHeading).props()).toMatchObject({ label: 'Table 4', customerName: 'Lucía', staffId: 's1', staffName: 'Marta' });
    expect(m.wrapper.findComponent(CartLines).props()).toMatchObject({ lines: CHECK.lines, marks: ['l2'], allowDiscounts: true });
    expect(m.wrapper.findComponent(CartFooter).props()).toMatchObject({
      hasLines: true,
      total: 270,
      discountPercent: '10.00',
      ticketDiscount: 30,
      blockedReason: null,
    });
    expect(m.find('pos-cart').attributes('id')).toBe('pos-cart-drawer');
  });

  it('with prices without VAT, the foot says the tax the total adds to the lines, by its name (SALE-F34)', async () => {
    const vat = preview().breakdown[0];
    const net = (breakdown = [{ ...vat, label: 'vat' }]) => preview({ tax_included: false, tax_total: 1856, breakdown });
    const taxAdded = async (figures: unknown) =>
      (await setup({ figures }, 'es')).wrapper.findComponent(CartFooter).props('taxAdded');
    expect(await taxAdded(net())).toEqual({ label: 'IVA', amount: 1856 });
    expect(await taxAdded(net([{ ...vat, label: 'vat' }, { ...vat, label: 'surcharge' }]))).toEqual({ label: 'Impuestos', amount: 1856 });
    expect(await taxAdded(preview({ tax_total: 1856 }))).toBeNull();
    expect(await taxAdded(undefined)).toBeNull();
  });

  it('the table button sits before the customer’s, and the heading names the check’s table (SALE-F19)', async () => {
    const m = await mountSale({
      setup: () => () =>
        h(PosCart, props({ tableNumber: '4' }), {
          table: () => h('button', { 'data-testid': 'slot-table' }, 'Table'),
          customer: () => h('button', { 'data-testid': 'slot-customer' }, 'Lucía'),
        }),
    });
    const slot = m.wrapper.find('.pos-toolbar__slot');
    expect(slot.findAll('button').map((b) => b.attributes('data-testid'))).toEqual(['slot-table', 'slot-customer']);
    expect(m.wrapper.findComponent(CartHeading).props('tableNumber')).toBe('4');
    const bare = await setup();
    expect(bare.wrapper.findComponent(CartHeading).props('tableNumber')).toBeNull();
  });

  it('the heading says when an online order opened the check (ONLINE_ORDER-F08)', async () => {
    const online = await setup({ order: order({ source: 'online' }) });
    expect(online.wrapper.findComponent(CartHeading).props('online')).toBe(true);
    for (const over of [{}, { order: null }]) {
      expect((await setup(over)).wrapper.findComponent(CartHeading).props('online')).toBe(false);
    }
  });

  it('without a check: no lines, nothing to charge, the total is zero', async () => {
    const m = await setup({ order: null, label: '', total: undefined, marks: [] });
    expect(m.wrapper.findComponent(CartLines).props('lines')).toEqual([]);
    expect(m.wrapper.findComponent(CartFooter).props()).toMatchObject({ hasLines: false, total: 0 });
  });

  it('a check the till knows but whose lines are on their way says it loads, never that it is empty nor a total of 0 (hub#4941)', async () => {
    const m = await setup({ order: null, label: '', total: undefined, marks: [], reading: true, kitchen: true }, 'es');
    expect(m.find('pos-cart-reading-loading').text()).toBe('Cargando la cuenta…');
    expect(m.find('pos-cart-empty').exists()).toBe(false);
    expect(m.find('pos-cart-round-empty').exists()).toBe(false);
    expect(m.wrapper.findComponent(CartFooter).props()).toMatchObject({ hasLines: false, total: undefined });
  });

  it('a required customer that is missing blocks Charge with its reason', async () => {
    const m = await setup({ needsCustomer: true, customerName: null }, 'es');
    expect(m.wrapper.findComponent(CartFooter).props('blockedReason')).toBe(
      'Este negocio exige un cliente en cada venta. Elige uno para seguir con el cobro.',
    );
  });

  it('opens and closes the open checks', async () => {
    const m = await setup();
    expect(m.wrapper.findComponent(OpenChecksPopover).exists()).toBe(false);
    m.wrapper.findComponent(CartToolbar).vm.$emit('toggleChecks');
    await m.wrapper.vm.$nextTick();
    expect(m.wrapper.findComponent(OpenChecksPopover).props()).toMatchObject({ currentId: 'o1', parkingEnabled: true, hasLines: true });
    m.wrapper.findComponent(OpenChecksPopover).vm.$emit('close');
    await m.wrapper.vm.$nextTick();
    expect(m.wrapper.findComponent(OpenChecksPopover).exists()).toBe(false);
  });

  it('Android’s Back closes the open checks and the check stays; closed, Back is the shell’s', async () => {
    const m = await setup();
    const pressBack = () => {
      const ask = new CustomEvent(SHELL_BACK_EVENT, { cancelable: true });
      window.dispatchEvent(ask);
      return ask.defaultPrevented;
    };
    m.wrapper.findComponent(CartToolbar).vm.$emit('toggleChecks');
    await m.wrapper.vm.$nextTick();
    expect(pressBack()).toBe(true);
    await m.wrapper.vm.$nextTick();
    expect(m.wrapper.findComponent(OpenChecksPopover).exists()).toBe(false);
    expect(m.find('pos-cart').exists()).toBe(true);
    expect(pressBack()).toBe(false);
  });

  it('passes every request up', async () => {
    const m = await setup();
    const L = CHECK.lines[0];
    m.wrapper.findComponent(CartToolbar).vm.$emit('park');
    m.wrapper.findComponent(CartToolbar).vm.$emit('close');
    m.wrapper.findComponent(CartHeading).vm.$emit('rename', 'T5');
    m.wrapper.findComponent(CartHeading).vm.$emit('staff');
    m.wrapper.findComponent(CartHeading).vm.$emit('askCustomer');
    const lines = m.wrapper.findComponent(CartLines);
    lines.vm.$emit('mark', L);
    lines.vm.$emit('quantity', L, '2');
    lines.vm.$emit('discount', L);
    lines.vm.$emit('note', L);
    lines.vm.$emit('gift', L);
    lines.vm.$emit('staff', L);
    lines.vm.$emit('void', L);
    const foot = m.wrapper.findComponent(CartFooter);
    foot.vm.$emit('discount');
    foot.vm.$emit('prebill');
    foot.vm.$emit('charge');
    const cart = m.cart();
    expect(cart.emitted('park')).toHaveLength(1);
    expect(cart.emitted('close')).toHaveLength(1);
    expect(cart.emitted('rename')).toEqual([['T5']]);
    expect(cart.emitted('staff')).toHaveLength(1);
    expect(cart.emitted('askCustomer')).toHaveLength(1);
    expect(cart.emitted('mark')).toEqual([[L]]);
    expect(cart.emitted('quantity')).toEqual([[L, '2']]);
    for (const event of ['lineDiscount', 'note', 'gift', 'lineStaff', 'voidLine']) expect(cart.emitted(event), event).toEqual([[L]]);
    for (const event of ['ticketDiscount', 'prebill', 'charge']) expect(cart.emitted(event), event).toHaveLength(1);
  });

  it('the dropdown resumes a check and parks this one', async () => {
    const m = await setup();
    await click(m.find('pos-open-checks').element);
    const popover = m.wrapper.findComponent(OpenChecksPopover);
    const row = { id: 'o2' };
    popover.vm.$emit('resume', row);
    popover.vm.$emit('park');
    expect(m.cart().emitted('resume')).toEqual([[row]]);
    expect(m.cart().emitted('park')).toHaveLength(1);
  });
});

describe('PosCart: Charge with lines marked (SALE-F22)', () => {
  const COFFEE = line({ id: 'coffee', product_id: 'p2' });
  const BILL = order({ lines: [line({ id: 'l1' }), COFFEE] });

  async function marking(first: string[]) {
    const marks = ref(first);
    const m = await mountSale(
      { setup: () => () => h(PosCart, props({ order: BILL, total: 750, figures: preview(), marks: marks.value })) },
      { locale: 'es' },
    );
    await m.live();
    return { ...m, mark: async (next: string[]) => ((marks.value = next), await settle()) };
  }

  it('a check of 7,50 € with a coffee of 1,80 € marked: Charge says what the server values those lines at', async () => {
    const m = await marking(['coffee']);
    expect(m.params('sale.checkout.preview')).toEqual([{ order_id: BILL.id, line_ids: ['coffee'] }]);
    await m.result('sale.checkout.preview', preview({ total: 180 }));
    expect(plain(m.find('pos-charge').attributes('aria-label') ?? '')).toBe('Cobrar 1 línea · 1,80 €');
    expect(plain(m.find('pos-total').text())).toBe('7,50 €');
  });

  it('with nothing marked, Charge says the whole check and nothing else is valued', async () => {
    const m = await marking([]);
    expect(m.params('sale.checkout.preview')).toEqual([]);
    expect(plain(m.find('pos-charge').attributes('aria-label') ?? '')).toBe('Cobrar · 7,50 €');
  });

  it('marking another line shows a dash until the server values the new set, never the last one’s amount', async () => {
    const m = await marking(['coffee']);
    await m.result('sale.checkout.preview', preview({ total: 180 }));
    await m.mark(['l1', 'coffee']);
    expect(plain(m.find('pos-charge').attributes('aria-label') ?? '')).toBe('Cobrar 2 líneas · —');
    const both = { order_id: BILL.id, line_ids: ['l1', 'coffee'] };
    await m.reopen();
    expect(m.params('sale.checkout.preview')).toContainEqual(both);
    await m.resultOn(m.net.lastStream(), 'sale.checkout.preview', preview({ total: 750 }), 1, both);
    expect(plain(m.find('pos-charge').attributes('aria-label') ?? '')).toBe('Cobrar 2 líneas · 7,50 €');
    await m.mark([]);
    expect(plain(m.find('pos-charge').attributes('aria-label') ?? '')).toBe('Cobrar · 7,50 €');
  });

  it('when the server cannot value the marked lines, the foot says why in its words and Charge shows a dash', async () => {
    const m = await marking(['coffee']);
    m.net.lastStream().push(errorFrame(m.subId('sale.checkout.preview'), 'sale.order_changed'));
    await m.reopen();
    expect(m.find('pos-preview-error').text()).toBe('msg sale.order_changed');
    expect(plain(m.find('pos-charge').attributes('aria-label') ?? '')).toBe('Cobrar 1 línea · —');
    await m.mark([]);
    expect(m.find('pos-preview-error').exists()).toBe(false);
  });
});

describe('PosCart: «Check» and «Current order» with Kitchen (SALE-F20)', () => {
  const SENT = line({ id: 'l3', product_id: 'p3', round_no: 1, fired_at: '2026-10-20T12:00:00Z' });
  const WITH_ROUND = order({ lines: [line({ id: 'l1' }), line({ id: 'l2', product_id: 'p2' }), SENT] });

  it('without Kitchen there are no tabs: the check is all there is', async () => {
    const m = await setup();
    expect(m.find('pos-cart-tabs').exists()).toBe(false);
  });

  it('says how many items wait to be sent, also to a screen reader', async () => {
    const m = await setup({ kitchen: true, order: WITH_ROUND }, 'es');
    const tab = m.find('pos-cart-tab-round');
    expect(tab.attributes('aria-label')).toBe('Comanda actual, 2 artículos por enviar');
    expect(m.find('pos-cart-tab-round-badge').text()).toBe('2');
    expect(m.find('pos-cart-tab-check').attributes('aria-selected')).toBe('true');
    expect(m.wrapper.findComponent(CartLines).props('lines')).toHaveLength(3);
    const one = await setup({ kitchen: true, order: order({ lines: [line({ id: 'l1' }), SENT] }) }, 'es');
    expect(one.find('pos-cart-tab-round').attributes('aria-label')).toBe('Comanda actual, 1 artículo por enviar');
  });

  it('«Current order» shows only what is pending, with the send bar; a send goes up with its rush', async () => {
    const m = await setup({ kitchen: true, order: WITH_ROUND }, 'es');
    await ionValue(m.find('pos-cart-tabs').element, 'round');
    expect(m.find('pos-cart-tab-round').attributes('aria-selected')).toBe('true');
    expect(m.wrapper.findComponent(CartLines).props('lines').map((l: { id: string }) => l.id)).toEqual(['l1', 'l2']);
    expect(m.find('pos-cart-round-hint').text()).toContain('Revisa cantidades');
    await click(m.find('pos-kitchen-send').element);
    expect(m.cart().emitted('send')).toEqual([[false]]);
  });

  it('«Check», the tab a check opens on, offers «Send order (N)» while something waits; a send goes up from there (hub#1017)', async () => {
    const m = await setup({ kitchen: true, order: WITH_ROUND }, 'es');
    expect(m.find('pos-cart-tab-check').attributes('aria-selected')).toBe('true');
    expect(m.find('pos-kitchen-send').attributes('aria-label')).toBe('Enviar comanda (2)');
    await click(m.find('pos-kitchen-send').element);
    expect(m.cart().emitted('send')).toEqual([[false]]);
    // It is the same bar on both tabs, and it goes with nothing left to send or without Kitchen.
    await click(m.find('pos-cart-tab-round').element);
    expect(m.find('pos-kitchen-send').attributes('aria-label')).toBe('Enviar comanda (2)');
    for (const over of [{ order: order({ lines: [SENT] }) }, { kitchen: false }]) {
      const none = await setup({ kitchen: true, order: WITH_ROUND, ...over });
      expect(none.find('pos-kitchen-send').exists(), JSON.stringify(Object.keys(over))).toBe(false);
    }
  });

  it('«Send order» takes the tap while a write of the check is on its way, as «Charge» does (hub#4522)', async () => {
    // A weight typed into a line is saved as its box loses focus: by the very tap on «Send order».
    const m = await setup({ kitchen: true, order: WITH_ROUND, busy: true }, 'es');
    // Ionic's `disabled` is a property of the element, not an attribute.
    expect((m.find('pos-kitchen-send').element as HTMLElement & { disabled?: boolean }).disabled).toBe(false);
    await click(m.find('pos-kitchen-send').element);
    expect(m.cart().emitted('send')).toEqual([[false]]);
  });

  it('another check on screen, or the till opened anew on one, starts on «Check» with «Send order (N)» in it (hub#1017)', async () => {
    const shown = ref<ReturnType<typeof order> | null>(order({ id: 'o9', lines: [line({ id: 'l1' })] }));
    const m = await mountSale({ setup: () => () => h(PosCart, props({ kitchen: true, order: shown.value })) }, { locale: 'en' });
    await click(m.find('pos-cart-tab-round').element);
    shown.value = order({ id: 'o10', lines: [line({ id: 'l2' }), line({ id: 'l3', product_id: 'p3' })] });
    await settle();
    expect(m.find('pos-cart-tab-check').attributes('aria-selected')).toBe('true');
    expect(m.find('pos-kitchen-send').attributes('aria-label')).toBe('Send order (2)');
  });

  it('«Orders · N» follows the check’s kitchen tickets in the head of what it sent, only when they can be seen (KITCHEN-F19)', async () => {
    const m = await setup({ kitchen: true, kitchenTickets: true, order: WITH_ROUND });
    const tickets = m.wrapper.findComponent(KitchenTickets);
    expect(tickets.exists()).toBe(true);
    expect(tickets.props('orderId')).toBe(WITH_ROUND.id);
    for (const over of [{ kitchenTickets: false }, { kitchenTickets: true, order: order({ lines: [line({ id: 'l1' })] }) }]) {
      const without = await setup({ kitchen: true, order: WITH_ROUND, ...over });
      expect(without.wrapper.findComponent(KitchenTickets).exists()).toBe(false);
    }
  });

  it('the first line opening the check keeps «Current order»; another check starts on «Check» (KITCHEN-F18)', async () => {
    const shown = ref<ReturnType<typeof order> | null>(null);
    const m = await mountSale(
      { setup: () => () => h(PosCart, props({ kitchen: true, order: shown.value })) },
      { locale: 'en' },
    );
    await ionValue(m.find('pos-cart-tabs').element, 'round');
    shown.value = order({ id: 'o9', lines: [line({ id: 'l1' })] });
    await settle();
    expect(m.find('pos-cart-tab-round').attributes('aria-selected')).toBe('true');
    expect(m.find('pos-kitchen-send').exists()).toBe(true);
    shown.value = order({ id: 'o10', lines: [line({ id: 'l2' })] });
    await settle();
    expect(m.find('pos-cart-tab-check').attributes('aria-selected')).toBe('true');
  });

  it('on a low phone the bar and the foot stay put and what is between them scrolls as one (hub#630)', async () => {
    const m = await setup({ kitchen: true });
    const scroll = m.wrapper.find('.pos-cart__scroll');
    expect(scroll.exists()).toBe(true);
    // The heading, the tabs and the lines scroll together…
    expect(scroll.findComponent(CartHeading).exists()).toBe(true);
    expect(scroll.find('[data-testid="pos-cart-tabs"]').exists()).toBe(true);
    expect(scroll.findComponent(CartLines).exists()).toBe(true);
    // …the bar and the foot (with «Charge») never do.
    expect(scroll.findComponent(CartToolbar).exists()).toBe(false);
    expect(scroll.findComponent(CartFooter).exists()).toBe(false);
    await ionValue(m.find('pos-cart-tabs').element, 'round');
    // «Send order» rides with them: outside, on a low phone it ate all of what scrolls, tabs and lines (hub#787).
    expect(scroll.find('[data-testid="pos-kitchen-send"]').exists()).toBe(true);
    // The phone's drawer scrolls the whole middle; the side column keeps its heading and scrolls the lines.
    expect(m.find('pos-cart').classes()).not.toContain('pos-cart--drawer');
    const phone = await setup({ drawer: true });
    expect(phone.find('pos-cart').classes()).toContain('pos-cart--drawer');
  });

  it('with everything sent «Current order» says so and offers no send', async () => {
    const m = await setup({ kitchen: true, order: order({ lines: [SENT] }) }, 'es');
    expect(m.find('pos-cart-tab-round').attributes('aria-label')).toBe('Comanda actual');
    await ionValue(m.find('pos-cart-tabs').element, 'round');
    expect(m.find('pos-cart-round-empty').text()).toContain('Todo está enviado');
    expect(m.find('pos-kitchen-send').exists()).toBe(false);
  });
});
