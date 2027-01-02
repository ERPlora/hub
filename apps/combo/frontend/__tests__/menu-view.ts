// A menu as its builder reads it (`combo.combo.get`, COMBO-F05, F16), for the tests of the builder and of its pieces.
import type { ComboViewOut, GroupOut, OptionOut } from '../../../../frontend/generated/operation-types/combo';

/** A choice of a course as the builder reads it: «Hake» on offer, with what a test changes. */
export const choice = (fields: Partial<OptionOut> = {}): OptionOut => ({
  id: 'o1',
  group_id: 'g1',
  product_id: 'p1',
  product_name: 'Hake',
  sku: 'HAK',
  catalog_price: 1400,
  price_delta: 0,
  is_available: true,
  always_on_menu: false,
  sort_order: 0,
  status: 'offered',
  ...fields,
});

export const course = (id: string, name: string, sort_order: number): GroupOut => ({
  id,
  combo_id: 'm1',
  name,
  min_choices: 1,
  max_choices: 1,
  allow_repeat: false,
  sort_order,
  options: [],
});

/** «Menu of the day», 13,50 € eaten in, not published, with three courses and one reason it is not on the till. */
export const MENU_VIEW: ComboViewOut = {
  id: 'm1',
  name: 'Menu of the day',
  kitchen_name: '',
  price: 1350,
  supply_kind: 'service',
  tax_category_key: 'restaurant.food',
  tax_category_name: 'Restaurant — food',
  sort_order: 0,
  is_active: true,
  is_published: false,
  group_count: 3,
  image: '',
  image_url: '',
  created_at: '2026-10-15T10:00:00Z',
  updated_at: '2026-10-15T10:00:00Z',
  groups: [course('g1', 'Starters', 0), course('g2', 'Mains', 1), course('g3', 'Drink', 2)],
  sellable: false,
  blockers: [{ code: 'combo.group_short', message: 'The course “Starters” has fewer choices on offer than it asks for.', group_id: 'g1' }],
  page_url: 'https://bar-pepe.erplora.com/p/bar-pepe/menu',
};
