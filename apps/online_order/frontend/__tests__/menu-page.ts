// The table's page as its tests mount it: a menu, a dish's options, the answers of the page's operations in turn and the
// helper that adds a dish to the order. Shared by the table's tests and the pickup ones (the same page without a code).
import type { ApiClient, ApiError } from '@erplora/ui/sdk';
import { vi } from 'vitest';
import { type Component, defineComponent, h, type Slots } from 'vue';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import TableMenu from '../components/TableMenu.vue';
import en from '../locale/en.json';
import es from '../locale/es.json';
import { PORTION } from '../lib/basket';
import type { PublicMenuOut, PublicOptionsOut, PublicOrdersOut, PublicSentOut } from '../operations';
import type { PublicCancelledOut } from '../operations/public-cancel';
import type { PublicQuoteOut } from '../operations/quote';
import { click, ionValue, mountInShell, settle } from './mount-online-order';
import { CROQUETTES_SENT, MONEY, SAUCES, VISITOR } from './table-page';

export const CODE = 'c'.repeat(22);
export const MENU: PublicMenuOut = {
  business_name: 'Casa Pepe',
  table_number: '4',
  zone_name: 'Terrace',
  ordering_open: true,
  pickup_off: false,
  delivery_off: false,
  delivery_zones: [],
  quoted_total: false,
  groups: [
    {
      name: 'Starters',
      items: [
        {
          id: 'p1',
          name: 'Croquettes',
          description: 'Six, of ham',
          price: 750,
          image_url: '/p/media/hub-1/inventory/products/cro.webp',
          allergens: ['gluten', 'milk'],
          ...PORTION,
        },
      ],
    },
    { name: '', items: [{ id: 'p2', name: 'Bread', description: '', price: 120, image_url: '', allergens: [], ...PORTION }] },
  ],
  combos: [
    {
      id: 'm1',
      name: 'Menu of the day',
      price: 1350,
      image_url: '',
      courses: [
        {
          id: 'k1',
          name: 'Mains',
          min_choices: 1,
          max_choices: 1,
          allow_repeat: false,
          choices: [{ id: 'c1', product_id: 'p-hake', name: 'Hake', price_delta: 200, allergens: ['fish'] }],
        },
      ],
    },
  ],
};
export const OPTIONS: PublicOptionsOut = { product_id: 'p1', groups: [SAUCES] };

export type Answer =
  | PublicMenuOut
  | PublicOptionsOut
  | PublicSentOut
  | PublicOrdersOut
  | PublicCancelledOut
  | PublicQuoteOut
  | ApiError
  | Error
  | 'hang'
  | Promise<PublicOptionsOut>;
export const SENT: PublicSentOut = { id: 'order-1', status: 'pending', total: 1600 };
export const SENT_ORDERS: PublicOrdersOut = { orders: [CROQUETTES_SENT] };
/** What the server says an order comes to while the business's prices do not carry the VAT. */
export const QUOTE: PublicQuoteOut = { dishes: 1650, lines: [1650], delivery_fee: 0, total: 1650 };

interface MenuSetup {
  menu: Answer;
  options: Answer;
  locale: 'en' | 'es';
  /** None: the page to order ahead for pickup. */
  code: string | null;
  /** What the page puts in the menu's slots. */
  slots?: Partial<Slots>;
}

/** The table's page of `CODE` with `menu` and `options` as the server's answers. */
export const setup = (menu: Answer = MENU, options: Answer = OPTIONS, locale: 'en' | 'es' = 'en') =>
  mountMenu({ menu, options, locale, code: CODE });

/** The table's page of `CODE`, with `slots` put in the menu as the page does. */
export const setupWithSlots = (slots: Partial<Slots>) =>
  mountMenu({ menu: MENU, options: OPTIONS, locale: 'en', code: CODE, slots });

/** The page to order ahead for pickup, the same page without a code. */
export const setupPickup = (menu: Answer, locale: 'en' | 'es' = 'en') =>
  mountMenu({ menu, options: OPTIONS, locale, code: null });

async function mountMenu({ menu, options, locale, code, slots }: MenuSetup) {
  const answers: Record<string, Answer[]> = {
    'online_order.public.menu': [menu],
    'online_order.public.options': [options],
    'online_order.public.send': [SENT],
    'online_order.public.orders': [SENT_ORDERS],
    'online_order.public.quote': [QUOTE],
  };
  const call = vi.fn(async (op: string) => {
    const queue = answers[op];
    if (!queue) throw new Error(`Unexpected operation: ${op}`);
    const answer = queue.length > 1 ? queue.shift()! : queue[0];
    if (answer === 'hang') return new Promise<never>(() => {});
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const component = slots
    ? defineComponent({ inheritAttrs: false, setup: (_, { attrs }) => () => h(TableMenu as Component, attrs, slots) })
    : TableMenu;
  const mounted = await mountInShell(
    component,
    { props: { api: { call } as unknown as ApiClient, money: MONEY, timeZone: 'Europe/Madrid', code: code ?? undefined }, locale, session: VISITOR },
    { path: code ? `/p/casa-pepe/order/${code}` : '/p/casa-pepe/order', session: VISITOR, messages: { en, es } },
  );
  await settle();
  return { ...mounted, call, answers };
}

export type MenuPage = Awaited<ReturnType<typeof mountMenu>>;

/** Adds the dish `id` with the options `picks`, `more` times one more unit and `note`, as a customer does. */
export async function addDish(s: MenuPage, id: string, how: { picks?: string[]; more?: number; note?: string } = {}) {
  await click(s.inDoc(`oo-menu-dish-${id}`));
  await settle();
  const { picks = [], more = 0, note = '' } = how;
  for (const pick of picks) await ionValue(s.inDoc(`oo-pick-check-${pick}`), true);
  for (let i = 0; i < more; i++) await click(s.inDoc('oo-dish-qty-plus'));
  if (note) await ionValue(s.inDoc('oo-dish-note'), note, 'ionInput');
  await click(s.inDoc('oo-menu-sheet-submit'));
}

/** On the page to order ahead, a bread ordered for pickup by Ana García at 13:30 and «Send order» pressed. */
export async function sendPickup(s: MenuPage): Promise<void> {
  await addDish(s, 'p2');
  await click(s.inDoc('oo-order-view'));
  await ionValue(s.inDoc('oo-pickup-name'), 'Ana García', 'ionInput');
  await ionValue(s.inDoc('oo-pickup-phone'), '600 111 222', 'ionInput');
  await pick(s.inDoc('oo-pickup-time')!, '13:30');
  await click(s.inDoc('oo-order-sheet-submit'));
  await settle();
}
