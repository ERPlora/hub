// TableMenu with a dish sold by weight (ONLINE_ORDER-F03, F04): the menu and the dish's sheet say what its price is
// for («€32.00 / kg»), and the customer orders it as the till sells it, typing how much in its unit (0.5 kg), priced
// once to the cent as the server prices it. The order shows the weight with its unit and sends it in that unit.
import { beforeEach, describe, expect, it } from 'vitest';

import { CODE, MENU, OPTIONS, setup } from '../__tests__/menu-page';
import { click, settle } from '../__tests__/mount-online-order';
import { words } from '../__tests__/table-page';
import type { MenuItemOut, PublicMenuOut } from '../operations';

beforeEach(() => sessionStorage.clear());

const PRAWNS: MenuItemOut = {
  id: 'p3',
  name: 'Prawns',
  description: 'Grilled',
  price: 3200,
  image_url: '',
  allergens: ['crustaceans'],
  unit: 'kg',
  step: '0.001',
  price_quantity: '1.000',
  pricing_unit: 'kg',
  price_ratio: [1, 1],
};
const WEIGHED: PublicMenuOut = { ...MENU, groups: [{ name: 'Seafood', items: [PRAWNS] }, ...MENU.groups] };
const NO_OPTIONS = { ...OPTIONS, product_id: 'p3', groups: [] };

async function typeQuantity(s: Awaited<ReturnType<typeof setup>>, value: string) {
  const field = s.inDoc('oo-dish-qty-field') as HTMLInputElement;
  field.value = value;
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await settle();
}

describe('TableMenu: a dish sold by weight', () => {
  it('says on the menu and in its sheet that its price is for a kilo', async () => {
    const s = await setup(WEIGHED, NO_OPTIONS);
    expect(words(s.inDoc('oo-menu-dish-p3')!)).toContain('€32.00 / kg');
    expect(words(s.inDoc('oo-menu-dish-p1')!)).toContain('€7.50');
    expect(words(s.inDoc('oo-menu-dish-p1')!)).not.toContain('/');
    await click(s.inDoc('oo-menu-dish-p3'));
    await settle();
    expect(words(s.inDoc('oo-dish-about')!)).toContain('€32.00 / kg');
    expect(words(s.inDoc('oo-dish-qty-unit')!)).toBe('kg');
  });

  it('orders the weight typed in its unit, priced as the till prices it', async () => {
    const s = await setup(WEIGHED, NO_OPTIONS);
    await click(s.inDoc('oo-menu-dish-p3'));
    await settle();
    await typeQuantity(s, '0.5');
    expect(words(s.inDoc('oo-menu-sheet-submit')!)).toBe('Add · €16.00');
    await click(s.inDoc('oo-menu-sheet-submit'));
    expect(words(s.inDoc('oo-order-view')!)).toBe('View order (1) · €16.00');
    await click(s.inDoc('oo-order-view'));
    const line = s.inDoc('oo-order-line-1')!;
    expect(words(line)).toContain('€16.00');
    expect(words(s.inDoc('oo-order-qty-1-unit')!)).toBe('kg');
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    expect(s.call).toHaveBeenCalledWith('online_order.public.send', {
      code: CODE,
      lines: [{ product_id: 'p3', option_ids: [], quantity: 0.5, notes: '' }],
    });
  });

  it('reads a weight typed in Spanish and prices it to the cent', async () => {
    const s = await setup(WEIGHED, NO_OPTIONS, 'es');
    expect(words(s.inDoc('oo-menu-dish-p3')!)).toContain('32,00 € / kg');
    await click(s.inDoc('oo-menu-dish-p3'));
    await settle();
    await typeQuantity(s, '0,532');
    expect(words(s.inDoc('oo-menu-sheet-submit')!)).toBe('Añadir · 17,02 €');
  });
});
