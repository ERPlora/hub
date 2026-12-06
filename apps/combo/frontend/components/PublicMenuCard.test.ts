// One menu of the menus' public page (COMBO-F17): its photo when the business's Hub serves it, its name and its closed
// price in the business's money (a dash while it is unknown, never a euro), and each course with what can be picked,
// each with its supplement with its sign and its allergens.
import { describe, expect, it } from 'vitest';

import { mountCombo, settle } from '../__tests__/mount-combo';
import type { PublicComboOut } from '../operations-public';
import PublicMenuCard from './PublicMenuCard.vue';

const EUR = { currency: 'EUR', decimals: 2 };
const MENU: PublicComboOut = {
  id: 'm1',
  name: 'Menu of the day',
  price: 1350,
  image_url: '/p/catalog/menus/menu_day.webp',
  groups: [
    {
      id: 'g1',
      name: 'Starters',
      options: [
        { id: 'o1', product_name: 'Lentils', price_delta: 0, allergens: ['gluten'] },
        { id: 'o2', product_name: 'Salad', price_delta: -50, allergens: [] },
      ],
    },
    { id: 'g2', name: 'Mains', options: [{ id: 'o3', product_name: 'Hake', price_delta: 200, allergens: ['fish'] }] },
  ],
};

async function setup(menu: Partial<PublicComboOut> = {}, money: typeof EUR | null = EUR, locale: 'en' | 'es' = 'en') {
  const m = await mountCombo(PublicMenuCard, { props: { menu: { ...MENU, ...menu }, money: money ?? undefined }, locale });
  await settle();
  return m;
}

const text = (element: Element | null | undefined) => element?.textContent?.replace(/[\u00a0\u202f]/g, ' ').trim();

/** What a choice line says, piece by piece: the dish, its supplement and its allergens, as the page lays them apart. */
const choice = (root: { inDoc: (id: string) => HTMLElement | null }, id: string) =>
  [...(root.inDoc(`combo-door-choice-${id}`)?.querySelectorAll('.combo-door-menu__dish > span, .allergen-row') ?? [])]
    .map(text)
    .filter(Boolean)
    .join(' ');

describe('PublicMenuCard', () => {
  it('says the menu, its price and each course with its choices, supplements and allergens', async () => {
    const s = await setup();
    expect(text(s.inDoc('combo-door-menu-m1-name'))).toBe('Menu of the day');
    expect(text(s.inDoc('combo-door-menu-m1-price'))).toBe('€13.50');
    const card = s.inDoc('combo-door-menu-m1');
    expect([...(card?.querySelectorAll('.combo-door-menu__course-name') ?? [])].map(text)).toEqual(['Starters', 'Mains']);
    expect(choice(s, 'o1')).toBe('Lentils Allergens: Gluten');
    expect(choice(s, 'o2')).toBe('Salad -€0.50');
    expect(choice(s, 'o3')).toBe('Hake +€2.00 Allergens: Fish');
  });

  it('shows the photo the business’s Hub serves, named by the menu', async () => {
    const s = await setup();
    const photo = s.inDoc('combo-door-menu-m1')?.querySelector('img');
    expect([photo?.getAttribute('src'), photo?.getAttribute('alt')]).toEqual(['/p/catalog/menus/menu_day.webp', 'Photo of Menu of the day']);
  });

  it('without a photo, or with one from another site, shows none', async () => {
    for (const image_url of ['', 'https://elsewhere.example/menu.webp']) {
      const s = await setup({ image_url });
      expect(s.inDoc('combo-door-menu-m1')?.querySelector('img')).toBeNull();
    }
  });

  it('until the business’s money is known its prices are a dash, never a euro', async () => {
    const s = await setup({}, null);
    expect(text(s.inDoc('combo-door-menu-m1-price'))).toBe('—');
    expect(s.inDoc('combo-door-menu-m1')?.textContent).not.toContain('€');
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, EUR, 'es');
    expect(text(s.inDoc('combo-door-menu-m1-price'))).toBe('13,50 €');
    expect(choice(s, 'o3')).toBe('Hake +2,00 € Alérgenos: Pescado');
  });
});
