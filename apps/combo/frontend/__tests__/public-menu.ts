// What the tests of the menus' public page share (COMBO-F17): a published menu as the page reads it, and how a test
// reads what a line of it says.
import type { PublicComboOut } from '../../../../frontend/generated/operation-types/combo';

/** «Menu of the day», 13,50 €: lentils (gluten, celery) and salad (−0,50 €) to start, hake (+2,00 €, fish) as a main. */
export const PUBLIC_MENU: PublicComboOut = {
  id: 'm1',
  name: 'Menu of the day',
  price: 1350,
  image_url: '/p/catalog/menus/menu_day.webp',
  groups: [
    {
      id: 'g1',
      name: 'Starters',
      options: [
        { id: 'o1', product_name: 'Lentils', price_delta: 0, allergens: ['gluten', 'celery'] },
        { id: 'o2', product_name: 'Salad', price_delta: -50, allergens: [] },
      ],
    },
    { id: 'g2', name: 'Mains', options: [{ id: 'o3', product_name: 'Hake', price_delta: 200, allergens: ['fish'] }] },
  ],
};

/** An element's text with the narrow and non-breaking spaces of a formatted amount as plain ones. */
export const text = (element: Element | null | undefined) => element?.textContent?.replace(/[  ]/g, ' ').trim();

/** What a choice line says, piece by piece: the dish, its supplement and its allergens, as the page lays them apart. */
export const choice = (root: { inDoc: (id: string) => HTMLElement | null }, id: string) =>
  [...(root.inDoc(`combo-door-choice-${id}`)?.querySelectorAll('.combo-door-menu__dish > span, .allergen-row') ?? [])]
    .map(text)
    .filter(Boolean)
    .join(' ');
