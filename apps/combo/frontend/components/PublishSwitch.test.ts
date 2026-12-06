// «Publish online» in the menu builder (COMBO-F16): a switch that saves on the spot. On, it says the address of the
// menus' public page, which opens in another tab, and, while the till does not offer the menu, that the page does not
// show it. A refusal puts the switch back and says why; without the right to manage menus it is seen and not moved.
import { describe, expect, it } from 'vitest';

import { EMPLOYEE, ionChecked, mountCombo, settle } from '../__tests__/mount-combo';
import type { ComboViewOut } from '../operations-public';
import PublishSwitch from './PublishSwitch.vue';

type Toggle = HTMLElement & { checked?: boolean; disabled?: boolean };

const URL = 'https://bar-pepe.erplora.com/p/bar-pepe/menu';
const MENU: ComboViewOut = {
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
  created_at: '2026-12-06T10:00:00Z',
  updated_at: '2026-12-06T10:00:00Z',
  groups: [],
  sellable: true,
  blockers: [],
  page_url: URL,
};

async function setup(menu: Partial<ComboViewOut> = {}, options: Parameters<typeof mountCombo>[1] = {}) {
  const m = await mountCombo(PublishSwitch, { props: { menu: { ...MENU, ...menu } }, ...options });
  await settle();
  const toggle = () => m.inDoc('combo-publish-toggle') as Toggle;
  return { ...m, toggle };
}

describe('PublishSwitch', () => {
  it('a menu not published says nothing of the page', async () => {
    const s = await setup();
    expect(s.toggle().textContent?.trim()).toBe('Publish online');
    expect(s.toggle().checked).toBe(false);
    expect(s.inDoc('combo-publish-url')).toBeNull();
  });

  it('publishes the menu the moment it is switched on', async () => {
    const s = await setup();
    s.answer(200, { ...MENU, is_published: true });
    await ionChecked(s.toggle(), true);
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/combo/combos/set_published', query: {}, body: { id: 'm1', is_published: true } },
    ]);
    expect(s.toggle().checked).toBe(true);
  });

  it('published, it says the page’s address, which opens in another tab', async () => {
    const s = await setup({ is_published: true });
    const link = s.inDoc('combo-publish-url') as HTMLAnchorElement;
    expect([link.textContent?.trim(), link.getAttribute('href'), link.target, link.rel]).toEqual([URL, URL, '_blank', 'noopener']);
    expect(s.inDoc('combo-publish-hidden')).toBeNull();
  });

  it('published but not on the till, it says the page does not show it', async () => {
    const s = await setup({ is_published: true, sellable: false });
    expect(s.inDoc('combo-publish-hidden')?.textContent?.trim()).toBe('Not shown on the page while the till does not offer it.');
  });

  it('a refusal puts the switch back and says why', async () => {
    const s = await setup();
    const message = 'That menu does not exist in this business.';
    s.answer(404, { error: { code: 'not_found', message } });
    await ionChecked(s.toggle(), true);
    await settle();
    expect(s.toggle().checked).toBe(false);
    expect(s.inDoc('combo-publish-error')?.textContent).toContain(message);
  });

  it('whoever may not manage menus sees it and cannot move it', async () => {
    const s = await setup({ is_published: true }, { session: EMPLOYEE });
    expect(s.toggle().disabled).toBe(true);
    expect(s.toggle().checked).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ is_published: true, sellable: false }, { locale: 'es' });
    expect(s.toggle().textContent?.trim()).toBe('Publicar en internet');
    expect(s.inDoc('combo-publish-hidden')?.textContent?.trim()).toBe('No se ve en la página mientras no salga en el TPV.');
  });
});
