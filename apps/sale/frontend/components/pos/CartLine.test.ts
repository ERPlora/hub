// A line of the check (WORKBOOK «Vender»): name, price per unit, discount mark or «Comp», note and
// professional underneath; the discount, note and gift buttons and the quantity selector. A line sent
// to the kitchen only shows its quantity, «Order N», the gift button and ⊗ «Void this item». Tapping the
// line (not its buttons) marks it for a partial charge (SALE-F22). The amount is the server's `line_total`.
import { QuantityStepper } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import type { AllergenCode } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';

import { click, mountSale } from '../../__tests__/mount-sale';
import { plain } from '../../lib/format';
import { line } from './__tests__/fixtures';
import CartLine from './CartLine.vue';

async function setup(over: Parameters<typeof line>[0] = {}, props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const mounted = await mountSale(CartLine, {
    props: { line: line(over), markable: true, marked: false, staffName: null, allowDiscounts: true, ...props },
    locale,
  });
  await mounted.live();
  return mounted;
}

const menuDish = (id: string, allergens: AllergenCode[], allergy_in_dish: AllergenCode[] = []) => ({
  option_id: id,
  group_name: 'Mains',
  product_id: id,
  product_name: id,
  category_id: null,
  is_service: false,
  quantity: 1,
  price_delta: 0,
  tax_category_key: null,
  amount: null,
  modifiers: [],
  allergens,
  allergy_in_dish,
});

const menu = (components: ReturnType<typeof menuDish>[]) => ({ combo_id: 'm1', kitchen_name: 'MENU', supply_kind: 'service' as const, split: false, components });

describe('CartLine: what it shows', () => {
  it('names the dishes of a menu under it, in course order, with how many of each (SALE-F12)', async () => {
    const dish = (product_name: string, quantity = 1) => ({
      option_id: product_name,
      group_name: 'Primeros',
      product_id: `p-${product_name}`,
      product_name,
      category_id: null,
      is_service: false,
      quantity,
      price_delta: 0,
      tax_category_key: null,
      amount: null,
      modifiers: [],
      allergens: [],
      allergy_in_dish: [],
    });
    const combo = { combo_id: 'm1', kitchen_name: 'MENU', supply_kind: 'service' as const, split: false, components: [dish('Lentejas'), dish('Café', 2)] };
    const m = await setup({ name: 'Menú del día', product_id: null, combo }, {}, 'es');
    expect(m.find('pos-line-l1-dishes').text()).toBe('Lentejas, 2× Café');
    const plainLine = await setup({}, {}, 'es');
    expect(plainLine.find('pos-line-l1-dishes').exists()).toBe(false);
  });

  it('names its options of Modifiers under it, in the order chosen (SALE-F11)', async () => {
    const pick = (name: string, own_line = false) => ({
      option_id: name,
      group_id: 'g1',
      group_name: 'Extras',
      name,
      kitchen_name: name,
      price_delta: 100,
      tax_category_key: null,
      own_line,
    });
    const m = await setup({ modifiers: [pick('Queso'), pick('Refresco', true)] }, {}, 'es');
    expect(m.find('pos-line-l1-options').text()).toBe('Queso, Refresco');
    const plainLine = await setup({}, {}, 'es');
    expect(plainLine.find('pos-line-l1-options').exists()).toBe(false);
  });

  it('the name, the price per unit and the server’s amount for the line', async () => {
    const m = await setup({ quantity: '2.000', line_total: 300 }, {}, 'es');
    const row = m.find('pos-line-l1');
    expect(row.attributes('data-product-id')).toBe('p1');
    expect(row.find('h3').text()).toBe('Café con leche');
    expect(plain(row.find('.pos-line__price').text())).toBe('1,50 €');
    expect(plain(row.find('.pos-line__amount').text())).toBe('3,00 €');
    expect(m.wrapper.findComponent(QuantityStepper).props()).toMatchObject({ quantity: '2.000', unit: 'ud', decimals: true, testid: 'pos-qty' });
  });

  it('a price by weight says its unit', async () => {
    const m = await setup({ unit: 'kg', pricing_unit: 'kg', unit_price: 1200 }, {}, 'es');
    expect(plain(m.find('pos-line-l1').find('.pos-line__price').text())).toBe('12,00 € / kg');
  });

  it('marks a discount, a gift (with its reason, struck amount), the note and the professional', async () => {
    const m = await setup(
      { discount_percent: '10.00', is_gift: true, gift_reason: 'Birthday', notes: 'No ice', staff_id: 's1' },
      { staffName: 'Marta' },
      'es',
    );
    const row = m.find('pos-line-l1');
    expect(row.find('.pos-line__gift').text()).toBe('Invitación');
    expect(row.find('.pos-line__meta').text()).toContain('Birthday');
    expect(plain(row.find('.pos-line__discount').text())).toBe('−10 %');
    expect(m.find('pos-line-l1-discount').findComponent(HubIcon).props('name')).toBe('ion:pricetag');
    expect(row.find('.pos-line__amount').classes()).toContain('pos-line__amount--gift');
    expect(row.find('.pos-line__note').text()).toBe('No ice');
    const staff = m.find('pos-line-l1-staff');
    expect(staff.text()).toBe('Marta');
    expect(staff.attributes('title')).toBe('De quién es esta línea');
    // In the button's icon slot, where Ionic leaves a gap before the name: loose beside it, they touch.
    expect(staff.find('ion-icon').attributes('slot')).toBe('start');
  });

  it('a comped line strikes through what it gives away, not the 0 it charges (SALE-F15)', async () => {
    const m = await setup({ quantity: '2.000', is_gift: true, gift_reason: 'Invitación', line_total: 0, gift_amount: 300 }, {}, 'es');
    const amount = m.find('pos-line-l1').find('.pos-line__amount');
    expect(plain(amount.text())).toBe('3,00 €');
    expect(amount.classes()).toContain('pos-line__amount--gift');
  });

  it('a line that is not comped shows what it charges, not struck through', async () => {
    const m = await setup({ quantity: '2.000', line_total: 300, gift_amount: 0 }, {}, 'es');
    const amount = m.find('pos-line-l1').find('.pos-line__amount');
    expect(plain(amount.text())).toBe('3,00 €');
    expect(amount.classes()).not.toContain('pos-line__amount--gift');
  });

  it('a professional whose name is not known yet is «the assigned professional»', async () => {
    const m = await setup({ staff_id: 's9' });
    expect(m.find('pos-line-l1-staff').text()).toBe('the assigned professional');
  });

  it('shows localized allergens, the allergy and only a real match', async () => {
    const m = await setup({ allergens: ['milk', 'gluten'], allergy: ['gluten', 'fish'], allergy_in_dish: ['gluten'] }, {}, 'es');
    expect(m.find('pos-line-l1-allergens').text()).toBe('Alérgenos: Gluten, Leche');
    expect(m.find('pos-line-l1-allergy').text()).toContain('Alergia: Gluten, Pescado');
    expect(m.find('pos-line-l1-allergy-match').text()).toBe('El plato lleva Gluten');
    const noMatch = await setup({ allergens: ['milk'], allergy: ['gluten'], allergy_in_dish: [] }, {}, 'es');
    expect(noMatch.find('pos-line-l1-allergy').text()).toContain('Alergia: Gluten');
    expect(noMatch.find('pos-line-l1-allergy-match').exists()).toBe(false);
    const plainLine = await setup({ allergens: [], allergy: [], allergy_in_dish: [] }, {}, 'es');
    expect(plainLine.find('pos-line-l1-allergens').exists()).toBe(false);
    expect(plainLine.find('pos-line-l1-allergy').exists()).toBe(false);
  });

  it('shows each menu dish with its own allergens and allergy match', async () => {
    const combo = menu([menuDish('Burger', ['gluten', 'milk'], ['milk']), menuDish('Salad', [])]);
    const m = await setup({ product_id: null, allergens: [], allergy: ['milk'], allergy_in_dish: [], combo }, {}, 'es');
    expect(m.find('pos-line-l1-dish-allergens-Burger').text()).toBe('Burger · Alérgenos: Gluten, Leche');
    expect(m.find('pos-line-l1-dish-allergens-Salad').exists()).toBe(false);
    expect(m.find('pos-line-l1-allergy').text()).toContain('Burger lleva Leche');
  });

  it('in a menu, warns only on the dishes that carry the allergy, naming only what each carries', async () => {
    const combo = menu([menuDish('Burger', ['gluten', 'milk'], ['milk']), menuDish('Salad', ['celery'])]);
    const m = await setup({ product_id: null, allergens: [], allergy: ['gluten', 'fish', 'milk'], allergy_in_dish: [], combo }, {}, 'es');
    expect(m.find('pos-line-l1-allergy-dish-match-Burger').text()).toBe('Burger lleva Leche');
    expect(m.find('pos-line-l1-allergy-dish-match-Salad').exists()).toBe(false);
    expect(m.find('pos-line-l1-allergy-match').exists()).toBe(false);
  });

  it('calls a comp by one word in its mark, under its name and in its button (SALE-F15)', async () => {
    const words = async (locale: 'en' | 'es', gift_reason: string) => {
      const m = await setup({ is_gift: true, gift_reason }, {}, locale);
      return [m.find('pos-line-l1').find('.pos-line__gift').text(), plain(m.find('pos-line-l1').find('.pos-line__meta').text()), m.find('pos-line-l1-gift').attributes('title')];
    };
    expect(await words('en', 'Comp')).toEqual(['Comp', '€1.50 · Comp', 'Comp / un-comp line']);
    expect(await words('es', 'Invitación')).toEqual(['Invitación', '1,50 € · Invitación', 'Invitar / quitar invitación']);
  });

  it('no professional line when the line has none (it goes with the check’s)', async () => {
    const m = await setup();
    expect(m.find('pos-line-l1-staff').exists()).toBe(false);
  });
});

describe('CartLine: actions', () => {
  it('discount, note, gift, professional and quantity are asked up', async () => {
    const m = await setup({ staff_id: 's1' });
    await click(m.find('pos-line-l1-discount').element);
    await click(m.find('pos-line-l1-note').element);
    await click(m.find('pos-line-l1-gift').element);
    await click(m.find('pos-line-l1-staff').element);
    m.wrapper.findComponent(QuantityStepper).vm.$emit('change', '3');
    expect(Object.keys(m.wrapper.emitted())).toEqual(expect.arrayContaining(['discount', 'note', 'gift', 'staff', 'quantity']));
    expect(m.wrapper.emitted('quantity')).toEqual([['3']]);
    expect(m.wrapper.emitted('mark')).toBeUndefined();
    expect(m.find('pos-line-l1-discount').attributes('title')).toBe('Line discount');
    expect(m.find('pos-line-l1-note').attributes('title')).toBe('Note');
    expect(m.find('pos-line-l1-gift').attributes('title')).toBe('Comp / un-comp line');
  });

  it('the discount button is an outlined tag until the line has a discount, then a filled one', async () => {
    const m = await setup();
    expect(m.find('pos-line-l1-discount').findComponent(HubIcon).props('name')).toBe('ion:pricetag-outline');
  });

  it('the gift button is an outlined gift until the line is comped, then a filled green one', async () => {
    const open = await setup();
    const giftButton = open.find('pos-line-l1-gift');
    expect(giftButton.findComponent(HubIcon).props('name')).toBe('ion:gift-outline');
    expect(giftButton.classes()).not.toContain('pos-line__icon--success');
    const comped = await setup({ is_gift: true, gift_reason: 'Birthday' });
    const compedButton = comped.find('pos-line-l1-gift');
    expect(compedButton.findComponent(HubIcon).props('name')).toBe('ion:gift');
    expect(compedButton.classes()).toContain('pos-line__icon--success');
    expect(compedButton.attributes('aria-pressed')).toBe('true');
  });

  it('no discount button when the business does not allow discounts', async () => {
    const m = await setup({}, { allowDiscounts: false });
    expect(m.find('pos-line-l1-discount').exists()).toBe(false);
  });

  it('tapping the line marks it; its circle says so', async () => {
    const m = await setup();
    await click(m.find('pos-line-l1').element);
    expect(m.wrapper.emitted('mark')).toHaveLength(1);
    const marked = await setup({}, { marked: true });
    expect(marked.find('pos-line-l1').classes()).toContain('pos-line--marked');
    expect(marked.find('pos-line-l1-mark').attributes('aria-pressed')).toBe('true');
  });

  it('a lone line is not markable: no circle, the tap does nothing', async () => {
    const m = await setup({}, { markable: false });
    expect(m.find('pos-line-l1-mark').exists()).toBe(false);
    await click(m.find('pos-line-l1').element);
    expect(m.wrapper.emitted('mark')).toBeUndefined();
  });
});

describe('CartLine: sent to the kitchen', () => {
  const sent = { fired_at: '2026-10-14T10:00:00Z', round_no: 2, quantity: '3.000', staff_id: 's1' };

  it('shows «Order N», ×quantity, the gift and ⊗ «Void this item»; quantity, note and discount stay', async () => {
    const m = await setup(sent, {}, 'es');
    const row = m.find('pos-line-l1');
    expect(row.find('.pos-line__round').text()).toBe('Comanda 2');
    expect(row.find('.pos-line__qty').text()).toBe('×3');
    expect(m.wrapper.findComponent(QuantityStepper).exists()).toBe(false);
    for (const id of ['discount', 'note']) expect(m.find(`pos-line-l1-${id}`).exists()).toBe(false);
    expect((m.find('pos-line-l1-staff').element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
    const voiding = m.find('pos-line-l1-void');
    expect(voiding.attributes('aria-label')).toBe('Anular este artículo');
    await click(voiding.element);
    expect(m.wrapper.emitted('void')).toHaveLength(1);
  });

  it('a line sold by the kilo says its quantity with its unit, never «×0,5» (hub#3632)', async () => {
    const m = await setup({ ...sent, quantity: '0.500', unit: 'kg', price_quantity: '1.000', pricing_unit: 'kg' }, {}, 'es');
    expect(m.find('pos-line-l1').find('.pos-line__qty').text()).toBe('0,5 kg');
  });

  it('comps it with the gift, as a line still to send, and says when it is comped (SALE-F15)', async () => {
    const m = await setup(sent, {}, 'es');
    const gift = m.find('pos-line-l1-gift');
    expect(gift.attributes('aria-label')).toBe('Invitar / quitar invitación');
    expect(gift.attributes('aria-pressed')).toBe('false');
    await click(gift.element);
    expect(m.wrapper.emitted('gift')).toHaveLength(1);
    expect(m.wrapper.emitted('void')).toBeUndefined();
    const comped = await setup({ ...sent, is_gift: true, line_total: 0 }, {}, 'es');
    expect(comped.find('pos-line-l1-gift').attributes('aria-pressed')).toBe('true');
    expect(comped.find('pos-line-l1').find('.pos-line__gift').text()).toBe('Invitación');
  });

  it('a sent line a voucher pays offers no gift: the voucher is undone first', async () => {
    const m = await setup({ ...sent, service_id: 's1', paid_by_voucher: true, voucher_session_id: 'r1', voucher_name: 'Bono' });
    expect(m.find('pos-line-l1-gift').exists()).toBe(false);
    expect(m.find('pos-line-l1-void').exists()).toBe(true);
  });
});

describe('CartLine: a line a voucher pays (SALE-F27)', () => {
  const covered = { service_id: 's1', is_service: true, paid_by_voucher: true, voucher_session_id: 'r1', voucher_name: 'Bono 5 cortes', line_total: 0 };

  it('says it is already paid with the voucher, at 0, and only lets the note change or the line go', async () => {
    const m = await setup(covered, {}, 'es');
    const row = m.find('pos-line-l1');
    expect(m.find('pos-line-l1-voucher').text()).toBe('Ya pagado · Bono 5 cortes');
    expect(plain(row.find('.pos-line__amount').text())).toBe('0,00 €');
    expect(m.find('pos-line-l1-discount').exists()).toBe(false);
    expect(m.find('pos-line-l1-gift').exists()).toBe(false);
    expect(m.wrapper.findComponent(QuantityStepper).exists()).toBe(false);
    expect(m.find('pos-line-l1-note').exists()).toBe(true);
    await click(m.find('pos-line-l1-remove').element);
    expect(m.wrapper.emitted('quantity')).toEqual([['0']]);
  });

  it('a line no voucher pays keeps its buttons', async () => {
    const m = await setup({ service_id: 's1', is_service: true });
    expect(m.find('pos-line-l1-voucher').exists()).toBe(false);
    expect(m.find('pos-line-l1-remove').exists()).toBe(false);
    expect(m.wrapper.findComponent(QuantityStepper).exists()).toBe(true);
  });
});
