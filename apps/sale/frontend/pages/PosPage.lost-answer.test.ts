// Sales & POS → Sell, a line a sheet adds to an open check whose answer is lost on its way: a menu (SALE-F12,
// COMBO-F07), a dish with its options (SALE-F11), an open price (SALE-F09) or a service at the amount typed (SALE-F38).
// The server added it, the connection was cut and pressing «Add» again left the line twice on the check. The sheet says
// that it could not be confirmed, and pressing again is the same attempt, which the server answers with the check it
// had made. Opened again, the sheet is another attempt.
import type { VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { itAnswersALostWrite, type LostOnce, pressedWithTheAnswerLost } from '../../../../base/frontend/__tests__/attempts';
import { click, MANAGER, settle } from '../__tests__/mount-sale';
import { freshEachTest, setup } from '../__tests__/pos-page';
import ComboSheet from '../components/pos/ComboSheet.vue';
import ModifierSheet from '../components/pos/ModifierSheet.vue';
import OpenPriceSheet from '../components/pos/OpenPriceSheet.vue';
import PosCatalog from '../components/pos/PosCatalog.vue';
import ServicePriceSheet from '../components/pos/ServicePriceSheet.vue';
import { line, order, product, service } from '../components/pos/__tests__/fixtures';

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

/** The till with Menus on: tapping the menu opens its sheet, where «Hake» is picked and «Add» pressed. */
async function tillWithMenus(locale: 'en' | 'es' = 'en') {
  const s = await setup({ session: WITH_MENUS, locale });
  const openIt = async () => {
    s.wrapper.findComponent(PosCatalog).vm.$emit('combo', MENU);
    await settle();
  };
  const press = async () => {
    await click(s.inDoc('pos-menu-add'));
    await settle();
  };
  return { s, openIt, press, fill: () => click(s.inDoc('pos-menu-dish-hake')) };
}

type Till = Awaited<ReturnType<typeof setup>>;

/** A sheet that lives in the page: opening it is `openIt` (tapping what opens it), closing it is the sheet's own way
 *  out, and whether it is open is what the page tells it. */
function sheetIn(s: Till, sheet: Component, openIt: () => Promise<void>): LostOnce['wrapper'] {
  const found = () => s.wrapper.findComponent(sheet as never) as unknown as VueWrapper;
  return {
    setProps: async ({ open }: { open: boolean }) => {
      if (open) return openIt();
      found().vm.$emit('update:open', false);
      await settle();
    },
    emitted: (event: string) => (event === 'update:open' ? [[(found().props() as { open?: boolean }).open]] : undefined),
  } as unknown as LostOnce['wrapper'];
}

async function lostOnce(locale: 'en' | 'es' = 'en') {
  const { s, openIt, press, fill } = await tillWithMenus(locale);
  await s.addProduct();
  await openIt();
  return pressedWithTheAnswerLost(s, {
    wrapper: sheetIn(s, ComboSheet, openIt),
    fill,
    press,
    change: () => click(s.inDoc('pos-menu-dish-steak')),
    error: () => s.inDoc('pos-menu-error')?.textContent?.trim(),
    posts: () => s.sent().filter((call) => call.path === '/api/sale/orders/add_combo_line'),
  });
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
    const { s, openIt, press, fill } = await tillWithMenus();
    s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    await openIt();
    await fill();
    await press();
    expect(s.sent().filter((call) => call.method === 'POST').map((call) => [call.path, call.body])).toEqual([['/api/sale/orders', { combo_lines: [{ combo_id: 'm1', choices: [{ option_id: 'hake', quantity: 1 }] }] }]]);
    expect(s.inDoc('pos-menu-error')?.textContent?.trim()).toBe(
      'Could not connect to the server. Check your connection and try again in a few seconds.',
    );
  });
});

const WITH_DISH = order({ id: 'o1', version: 2, lines: [line({ id: 'l1' }), line({ id: 'l2', product_id: 'p9', name: 'Burger' })] });

describe('a dish with its options added to the check whose answer is lost on its way', () => {
  const WITH_MODIFIERS = { ...MANAGER, permissions: [...MANAGER.permissions, 'modifier.view'], apps: [{ label: 'modifier', state: 'on' as const }] };
  const option = (id: string, name: string) => ({ id, name, kitchen_name: '', price_delta: 100, tax_category_key: null, is_default: false });
  const EXTRAS = {
    product_id: 'p9',
    product_name: 'Burger',
    groups: [
      { id: 'g1', name: 'Extras', kitchen_name: '', min_choices: 0, max_choices: 0, allow_repeat: false, is_required: false, options: [option('cheese', 'Cheese'), option('bacon', 'Bacon')] },
    ],
  };
  const BURGER = product({ id: 'p9', name: 'Burger', price: 800 });

  async function dishLostOnce(locale: 'en' | 'es' = 'en') {
    const s = await setup({ session: WITH_MODIFIERS, locale });
    // Modifiers answers the burger's groups, and none for the product the check is opened with.
    const routed = (reply: (call: { url: string }) => Response | Promise<Response>) =>
      s.net.onApi((call) => {
        if (!call.url.startsWith('/api/modifier/groups/for_target')) return reply(call);
        return Response.json(call.url.includes('p9') ? EXTRAS : { product_id: 'p1', product_name: 'Coffee', groups: [] });
      });
    routed(() => Response.json(order({ id: 'o1', version: 1, lines: [line({ id: 'l1' })] })));
    s.wrapper.findComponent(PosCatalog).vm.$emit('add', product({ id: 'p1' }));
    await settle();
    const openIt = async () => {
      s.wrapper.findComponent(PosCatalog).vm.$emit('add', BURGER);
      await settle();
    };
    await openIt();
    const till = { ...s, net: { onApi: routed }, answer: (status: number, body: unknown) => routed(() => Response.json(body, { status })) };
    return pressedWithTheAnswerLost(till, {
      wrapper: sheetIn(s, ModifierSheet, openIt),
      fill: () => click(s.inDoc('pos-option-cheese')),
      press: async () => {
        await click(s.inDoc('pos-options-add'));
        await settle();
      },
      change: () => click(s.inDoc('pos-option-bacon')),
      error: () => s.inDoc('pos-options-error')?.textContent?.trim(),
      posts: () => s.sent().filter((call) => call.path === '/api/sale/orders/add_line'),
    });
  }

  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the item was added to the check. Adding it again won’t add it twice.',
      es: 'No hemos podido confirmar si el artículo se añadió a la cuenta. Si vuelves a añadirlo no se duplicará.',
    },
    key: /^sale-item-[0-9a-f-]{36}$/,
    made: [200, WITH_DISH],
    reused: 'sale.attempt_key_reused',
    lostOnce: dishLostOnce,
  });
});

/** A sheet whose «Add» hands the page a figure: `typed` is the one it hands, which `change` makes another. */
function figureSheet(s: Till, sheet: Component, openIt: () => Promise<void>, add: (figure: number) => unknown) {
  let typed = 0;
  return {
    wrapper: sheetIn(s, sheet, openIt),
    fill: async () => {
      typed = 300;
    },
    press: async () => {
      (s.wrapper.findComponent(sheet as never) as unknown as VueWrapper).vm.$emit('add', add(typed));
      await settle();
    },
    change: async () => {
      typed = 350;
    },
  };
}

describe('an open price added to the check whose answer is lost on its way', () => {
  async function openPriceLostOnce(locale: 'en' | 'es' = 'en') {
    const s = await setup({ locale });
    await s.addProduct();
    const openIt = async () => {
      s.wrapper.findComponent(PosCatalog).vm.$emit('openPrice');
      await settle();
    };
    await openIt();
    return pressedWithTheAnswerLost(s, {
      ...figureSheet(s, OpenPriceSheet, openIt, (cents) => ({ unit_price: cents, department_id: 'd1', name: 'Fruit' })),
      error: () => s.inDoc('pos-open-price-error')?.textContent?.trim(),
      posts: () => s.sent().filter((call) => call.path === '/api/sale/orders/add_open_line'),
    });
  }

  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the amount was added to the check. Adding it again won’t add it twice.',
      es: 'No hemos podido confirmar si el importe se añadió a la cuenta. Si vuelves a añadirlo no se duplicará.',
    },
    key: /^sale-open-price-[0-9a-f-]{36}$/,
    made: [200, order({ id: 'o1', version: 2, lines: [line({ id: 'l1' }), line({ id: 'l2', product_id: null, name: 'Fruit' })] })],
    reused: 'sale.attempt_key_reused',
    lostOnce: openPriceLostOnce,
  });
});

describe('a service at the amount typed added to the check whose answer is lost on its way', () => {
  const WITH_SERVICES = { ...MANAGER, permissions: [...MANAGER.permissions, 'service.view_service'], apps: [{ label: 'service', state: 'on' as const }] };
  const COLOUR = service({ id: 'sv2', name: 'Colour', pricing_type: 'from', price: 6500 });

  async function serviceLostOnce(locale: 'en' | 'es' = 'en') {
    const s = await setup({ session: WITH_SERVICES, locale });
    await s.addProduct();
    const openIt = async () => {
      s.wrapper.findComponent(PosCatalog).vm.$emit('service', COLOUR);
      await settle();
    };
    await openIt();
    return pressedWithTheAnswerLost(s, {
      ...figureSheet(s, ServicePriceSheet, openIt, (cents) => cents * 20),
      error: () => s.inDoc('pos-service-price-error')?.textContent?.trim(),
      posts: () => s.sent().filter((call) => call.path === '/api/sale/orders/add_service_line'),
    });
  }

  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the service was added to the check. Adding it again won’t add it twice.',
      es: 'No hemos podido confirmar si el servicio se añadió a la cuenta. Si vuelves a añadirlo no se duplicará.',
    },
    key: /^sale-service-[0-9a-f-]{36}$/,
    made: [200, order({ id: 'o1', version: 2, lines: [line({ id: 'l1' }), line({ id: 'l2', product_id: null, service_id: 'sv2', name: 'Colour' })] })],
    reused: 'sale.attempt_key_reused',
    lostOnce: serviceLostOnce,
  });

  it('a service of a fixed price, tapped, sends no key: every tap is one more', async () => {
    const s = await setup({ session: WITH_SERVICES });
    await s.addProduct();
    s.wrapper.findComponent(PosCatalog).vm.$emit('service', service({ id: 'sv1' }));
    await settle();
    expect(s.writes().at(-1)).toEqual(['/api/sale/orders/add_service_line', { order_id: 'o1', service_id: 'sv1' }]);
  });
});

it('a product without options, tapped, sends no key: every tap is one more', async () => {
  const s = await setup();
  await s.addProduct();
  await s.addProduct('p2');
  expect(s.writes().at(-1)).toEqual(['/api/sale/orders/add_line', { order_id: 'o1', product_id: 'p2' }]);
});
