// What the tests of the menu dialog share: a menu as the list shows it and `setup()`, which opens the dialog on it (or on
// a new one) with the business known.
import { Combo } from '@erplora/ui/components';

import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import MenuFormModal from '../components/MenuFormModal.vue';
import type { ComboOut } from '../../../../frontend/generated/operation-types/combo';
import { business, mountCombo, settle } from './mount-combo';

export type Control = HTMLElement & { label?: string; value?: unknown; errorText?: string; disabled?: boolean; checked?: boolean };

export const MENU: ComboOut = {
  id: 'm1',
  name: 'Menu of the day',
  kitchen_name: 'MENU',
  price: 1350,
  supply_kind: 'service',
  tax_category_key: 'restaurant.food',
  tax_category_name: 'Restaurant — food',
  sort_order: 2,
  is_active: true,
  is_published: false,
  group_count: 3,
  image: '',
  image_url: '',
  created_at: '2026-10-15T10:00:00Z',
  updated_at: '2026-10-15T10:00:00Z',
};

/** `answer`: what the business answers when the stream opens, one in Spain, in euros, unless a test says another
 *  (`null`: it opens and the business does not answer yet; «Save» waits for it, hub#918). */
export async function setup(combo: ComboOut | null = null, locale: 'en' | 'es' = 'en', answer: BusinessOut | null = business()) {
  const m = await mountCombo(MenuFormModal, { props: { open: false, combo }, locale, business: answer });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.live();
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`combo-menu-form-${name}`) as Control;
  const save = () => m.inDoc('combo-menu-form-submit') as Control;
  const tax = () => m.wrapper.findComponent(Combo);
  return { ...m, field, save, tax };
}
