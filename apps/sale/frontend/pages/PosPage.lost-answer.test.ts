// Sales & POS → Sell, a menu added to an open check whose answer is lost on its way (SALE-F12, COMBO-F07): the server
// added it, the connection was cut and pressing «Add» again left the menu twice on the check. The sheet says that it
// could not be confirmed, and pressing again is the same attempt, which the server answers with the check it had made.
// Opened again, the sheet is another attempt.
import { describe, expect, it } from 'vitest';

import { itAnswersALostWrite, type LostOnce } from '../../../../base/frontend/__tests__/attempts';
import { click, MANAGER, settle } from '../__tests__/mount-sale';
import { freshEachTest, setup } from '../__tests__/pos-page';
import ComboSheet from '../components/pos/ComboSheet.vue';
import PosCatalog from '../components/pos/PosCatalog.vue';
import { line, order } from '../components/pos/__tests__/fixtures';

freshEachTest();

const WITH_MENUS = { ...MANAGER, permissions: [...MANAGER.permissions, 'combo.view'], apps: [{ label: 'combo', state: 'on' as const }] };
const dish = (id: string, name: string) => ({ id, product_id: `p-${id}`, product_name: name, sku: '', price_delta: 0 });
const MENU = {
  id: 'm1',
  name: 'Menu of the day',
  kitchen_name: 'MENU',
  price: 600,
  supply_kind: 'service' as const,
  sort_order: 0,
  groups: [
    { id: 'mains', name: 'Mains', min_choices: 1, max_choices: 1, allow_repeat: false, options: [dish('hake', 'Hake'), dish('steak', 'Steak')] },
  ],
};
const WITH_MENU = order({ id: 'o1', version: 2, lines: [line({ id: 'l1' }), line({ id: 'l2', product_id: null, name: 'Menu of the day' })] });

async function lostOnce(locale: 'en' | 'es' = 'en') {
  const s = await setup({ session: WITH_MENUS, locale });
  await s.addProduct();
  const sheet = () => s.wrapper.findComponent(ComboSheet);
  const openIt = async () => {
    s.wrapper.findComponent(PosCatalog).vm.$emit('combo', MENU);
    await settle();
  };
  const fill = () => click(s.inDoc('pos-menu-dish-hake'));
  const press = async () => {
    await click(s.inDoc('pos-menu-add'));
    await settle();
  };
  s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
  await openIt();
  await fill();
  await press();
  // The sheet lives in the page: opening it is tapping the menu, closing it is the sheet's own way out, and whether it
  // is open is what the page tells it.
  const wrapper = {
    setProps: async ({ open }: { open: boolean }) => {
      if (open) return openIt();
      sheet().vm.$emit('update:open', false);
      await settle();
    },
    emitted: (event: string) => (event === 'update:open' ? [[sheet().props('open')]] : undefined),
  } as unknown as LostOnce['wrapper'];
  return {
    wrapper,
    fill,
    press,
    change: () => click(s.inDoc('pos-menu-dish-steak')),
    error: () => s.inDoc('pos-menu-error')?.textContent?.trim(),
    keys: () =>
      s
        .sent()
        .filter((call) => call.path === '/api/sale/orders/add_combo_line')
        .map((call) => (call.body as { attempt_key?: string }).attempt_key),
    answer: (status: number, body: unknown) => s.net.onApi(() => Response.json(body, { status })),
  };
}

describe('a menu added to the check whose answer is lost on its way', () => {
  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the menu was added to the check. Adding it again won’t add it twice.',
      es: 'No hemos podido confirmar si el menú se añadió a la cuenta. Si vuelves a añadirlo no se duplicará.',
    },
    key: /^sale-menu-[0-9a-f-]{36}$/,
    made: [200, WITH_MENU],
    reused: 'sale.attempt_key_reused',
    lostOnce,
  });
});

describe('the first menu of a check, which opens it', () => {
  it('goes without a key, and a lost answer does not promise that adding it again is safe', async () => {
    const s = await setup({ session: WITH_MENUS });
    s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    s.wrapper.findComponent(PosCatalog).vm.$emit('combo', MENU);
    await settle();
    await click(s.inDoc('pos-menu-dish-hake'));
    await click(s.inDoc('pos-menu-add'));
    await settle();
    expect(s.writes()).toEqual([['/api/sale/orders', { combo_lines: [{ combo_id: 'm1', choices: [{ option_id: 'hake', quantity: 1 }] }] }]]);
    expect(s.inDoc('pos-menu-error')?.textContent?.trim()).toBe(
      'Could not connect to the server. Check your connection and try again in a few seconds.',
    );
  });
});
