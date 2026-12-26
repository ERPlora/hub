// The answer of a new menu lost on its way (COMBO-F02): the server made it, the connection was cut and pressing «Save»
// again left two menus with the same name. The window says that it could not be confirmed, and pressing again is the
// same attempt, which the server answers with the menu it had made. Opened again, it is another one.
import { Combo } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { lastOfIsAnotherAttempt, openedAgain } from '../../../../base/frontend/__tests__/attempts';
import type { ComboOut } from '../operations';
import { business, click, ionValue, mountCombo, settle } from '../__tests__/mount-combo';
import MenuFormModal from './MenuFormModal.vue';

const SAID = {
  en: 'We couldn’t confirm whether the menu was created. Saving again won’t create it twice.',
  es: 'No hemos podido confirmar si el menú se creó. Si vuelves a guardar no se duplicará.',
};
const KEY = /^combo-menu-[0-9a-f-]{36}$/;
const MADE: ComboOut = {
  id: 'm9',
  name: 'Menu of the day',
  kitchen_name: '',
  price: 1350,
  supply_kind: 'service',
  tax_category_key: 'restaurant.food',
  tax_category_name: 'Restaurant — food',
  sort_order: 0,
  is_active: true,
  is_published: false,
  group_count: 0,
  created_at: '2026-10-15T10:00:00Z',
  updated_at: '2026-10-15T10:00:00Z',
};

async function lostOnce(locale: 'en' | 'es' = 'en') {
  const m = await mountCombo(MenuFormModal, { props: { open: false, combo: null }, locale, business: business() });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.live();
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`combo-menu-form-${name}`);
  const fill = async () => {
    await ionValue(field('name'), 'Menu of the day', 'ionInput');
    await ionValue(field('price'), '13,50', 'ionInput');
    m.wrapper.findComponent(Combo).vm.$emit('update:modelValue', { id: 'restaurant.food', label: 'Restaurant — food · 10%' });
    await settle();
  };
  const error = () => m.inDoc('combo-menu-form-error')?.textContent?.trim();
  const keys = () => m.sent().filter((call) => call.method === 'POST').map((call) => (call.body as { attempt_key?: string }).attempt_key);
  m.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
  await fill();
  await click(field('submit'));
  return { ...m, field, fill, error, keys };
}

describe('a new menu whose answer is lost on its way', () => {
  it.each(['en', 'es'] as const)('says that it could not be confirmed (%s)', async (locale) => {
    expect((await lostOnce(locale)).error()).toBe(SAID[locale]);
  });

  it('is the same attempt when pressed again, and closes', async () => {
    const s = await lostOnce();
    s.answer(201, { ...MADE, groups: [], sellable: false, blockers: [] });
    await click(s.field('submit'));
    const [lost, again] = s.keys();
    expect(lost).toMatch(KEY);
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('changed before pressing again, it says that the menu was already created, and pressing once more is another attempt', async () => {
    const s = await lostOnce();
    const made = 'The menu Menu of the day was already created.';
    s.answer(409, { error: { code: 'combo.attempt_key_reused', message: made } });
    await ionValue(s.field('price'), '14,50', 'ionInput');
    await click(s.field('submit'));
    expect(s.error()).toBe(made);
    await click(s.field('submit'));
    lastOfIsAnotherAttempt(3, s.keys(), KEY);
  });

  it('opened again, is another attempt', async () => {
    const s = await lostOnce();
    await openedAgain(s.wrapper);
    expect(s.error()).toBeUndefined();
    await s.fill();
    await click(s.field('submit'));
    lastOfIsAnotherAttempt(2, s.keys(), KEY);
  });
});
