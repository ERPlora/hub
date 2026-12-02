// TableMenu (ONLINE_ORDER-F03, F04, F06): what a customer sees on their phone after scanning their table's QR. The
// business's menu by category, each dish with its photo, description, allergens and price, and the set menus; the table
// and its zone above it. Opening a dish shows its options, read then; opening a set menu, its courses. An order sent
// shows above the menu with its status. A QR that is no longer active says so and nothing of the business; a menu that
// could not be loaded, why, with «Retry». Outside the opening hours, when the business orders only within them, the
// menu shows but says orders are not taken now, and the order is not sent (ONLINE_ORDER-F07).
import { ApiError, type ApiClient } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { click, ionValue, mountInShell, settle } from '../__tests__/mount-online-order';
import { MONEY, SAUCES, VISITOR, words } from '../__tests__/table-page';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { PublicMenuOut, PublicOptionsOut, PublicOrdersOut, PublicSentOut } from '../operations';
import TableMenu from './TableMenu.vue';

const CODE = 'c'.repeat(22);
const MENU: PublicMenuOut = {
  business_name: 'Casa Pepe',
  table_number: '4',
  zone_name: 'Terrace',
  ordering_open: true,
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
        },
      ],
    },
    { name: '', items: [{ id: 'p2', name: 'Bread', description: '', price: 120, image_url: '', allergens: [] }] },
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
          choices: [{ id: 'c1', name: 'Hake', price_delta: 200, allergens: ['fish'] }],
        },
      ],
    },
  ],
};
const OPTIONS: PublicOptionsOut = { product_id: 'p1', groups: [SAUCES] };

type Answer =
  | PublicMenuOut
  | PublicOptionsOut
  | PublicSentOut
  | PublicOrdersOut
  | ApiError
  | Error
  | 'hang'
  | Promise<PublicOptionsOut>;
const SENT: PublicSentOut = { id: 'order-1', status: 'pending', total: 1600 };
const SENT_ORDERS: PublicOrdersOut = {
  orders: [
    {
      id: 'order-1',
      status: 'pending',
      lines: [{ name: 'Croquettes', quantity: 2, picks: ['Aioli'], notes: 'No salt' }],
      total: 1600,
      created_at: '2026-12-02T13:05:00Z',
    },
  ],
};

beforeEach(() => sessionStorage.clear());

async function setup(menu: Answer = MENU, options: Answer = OPTIONS, locale: 'en' | 'es' = 'en') {
  const answers: Record<string, Answer[]> = {
    'online_order.public.menu': [menu],
    'online_order.public.options': [options],
    'online_order.public.send': [SENT],
    'online_order.public.orders': [SENT_ORDERS],
  };
  const call = vi.fn(async (op: string) => {
    const queue = answers[op];
    if (!queue) throw new Error(`Unexpected operation: ${op}`);
    const answer = queue.length > 1 ? queue.shift()! : queue[0];
    if (answer === 'hang') return new Promise<never>(() => {});
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const mounted = await mountInShell(
    TableMenu,
    { props: { api: { call } as unknown as ApiClient, money: MONEY, code: CODE }, locale, session: VISITOR },
    { path: `/p/casa-pepe/order/${CODE}`, session: VISITOR, messages: { en, es } },
  );
  await settle();
  return { ...mounted, call, answers };
}

const NOT_ACTIVE = new ApiError(404, 'online_order.qr_not_active', 'This QR is no longer active; ask the staff for help.');

describe('TableMenu', () => {
  it('reads the menu of its table’s code, in the call’s body', async () => {
    const s = await setup();
    expect(s.call).toHaveBeenCalledWith('online_order.public.menu', { code: CODE });
  });

  it('names the business and the table with its zone above the menu', async () => {
    const s = await setup();
    expect(s.inDoc('oo-menu-business')?.textContent?.trim()).toBe('Casa Pepe');
    expect(words(s.inDoc('oo-menu-table')!)).toBe('Table 4 · Terrace');
  });

  it('lists each category with its dishes: photo, description, allergens and price; those in none under «More dishes»', async () => {
    const s = await setup();
    const groups = s.wrapper.findAll('[data-testid="oo-menu-group"]');
    expect(groups.map((group) => group.find('ion-list-header').text())).toEqual([
      'Menus',
      'Starters',
      'More dishes',
    ]);
    const croquettes = s.inDoc('oo-menu-dish-p1')!;
    expect(words(croquettes)).toContain('Croquettes');
    expect(words(croquettes)).toContain('Six, of ham');
    expect(words(croquettes)).toContain('Allergens: Gluten, Milk');
    expect(words(croquettes)).toContain('€7.50');
    expect(croquettes.querySelector('img')?.getAttribute('src')).toBe('/p/media/hub-1/inventory/products/cro.webp');
    expect(croquettes.querySelector('img')?.getAttribute('alt')).toBe('Photo of Croquettes');
    expect(s.inDoc('oo-menu-dish-p2')?.querySelector('img')).toBeNull();
  });

  it('shows a set menu with its price and its courses', async () => {
    const s = await setup();
    const combo = s.inDoc('oo-menu-combo-m1')!;
    expect(words(combo)).toContain('Menu of the day');
    expect(words(combo)).toContain('€13.50');
    expect(words(combo)).toContain('Mains');
  });

  it('opens a dish with its options, read when it opens', async () => {
    const s = await setup();
    await click(s.inDoc('oo-menu-dish-p1'));
    await settle();
    expect(s.call).toHaveBeenCalledWith('online_order.public.options', { code: CODE, product_id: 'p1' });
    const sheet = s.inDoc('oo-menu-sheet')!;
    expect(words(sheet)).toContain('Croquettes');
    expect(words(sheet)).toContain('Six, of ham');
    expect(words(sheet)).toContain('Sauces');
    expect(words(sheet)).toContain('Optional · up to 2');
    expect(words(s.inDoc('oo-pick-o1')!)).toBe('Aioli Allergens: Egg +€0.50');
    expect(words(s.inDoc('oo-pick-o2')!)).toBe('Brava');
  });

  it('says why a dish’s options could not be read, and reads them again', async () => {
    const s = await setup(MENU, new ApiError(0, 'network_error', 'offline'));
    await click(s.inDoc('oo-menu-dish-p1'));
    await settle();
    expect(words(s.inDoc('oo-menu-options-error')!)).toContain('Its options could not be loaded.');
    s.answers['online_order.public.options'] = [OPTIONS];
    await click(s.inDoc('oo-menu-options-retry'));
    await settle();
    expect(s.inDoc('oo-menu-options-error')).toBeNull();
    expect(words(s.inDoc('oo-menu-sheet')!)).toContain('Sauces');
  });

  it('opens a set menu with its courses and their dishes, with nothing to read', async () => {
    const s = await setup();
    await click(s.inDoc('oo-menu-combo-m1'));
    await settle();
    expect(s.call).not.toHaveBeenCalledWith('online_order.public.options', expect.anything());
    expect(words(s.inDoc('oo-menu-sheet')!)).toContain('Choose 1');
    expect(words(s.inDoc('oo-pick-c1')!)).toBe('Hake Allergens: Fish +€2.00');
  });

  it('draws no photo from another site', async () => {
    const elsewhere = { ...MENU.groups[0].items[0], image_url: 'https://evil.example/cro.webp' };
    const s = await setup({ ...MENU, groups: [{ name: 'Starters', items: [elsewhere] }] });
    expect(s.inDoc('oo-menu-dish-p1')?.querySelector('img')).toBeNull();
    await click(s.inDoc('oo-menu-dish-p1'));
    await settle();
    expect(s.inDoc('oo-menu-sheet')?.querySelector('ion-img')).toBeNull();
  });

  it('opens a set menu without the error of the dish opened before it', async () => {
    const s = await setup(MENU, new ApiError(0, 'network_error', 'offline'));
    await click(s.inDoc('oo-menu-dish-p1'));
    await settle();
    expect(s.inDoc('oo-menu-options-error')).not.toBeNull();
    await click(s.inDoc('oo-menu-combo-m1'));
    await settle();
    expect(s.inDoc('oo-menu-options-error')).toBeNull();
    expect(words(s.inDoc('oo-menu-sheet')!)).toContain('Hake');
  });

  it('paints the options of the dish open now, not a late answer for the one opened before', async () => {
    let answerFirst: (read: PublicOptionsOut) => void = () => {};
    const late = new Promise<PublicOptionsOut>((resolve) => {
      answerFirst = resolve;
    });
    const toppings: PublicOptionsOut = {
      product_id: 'p2',
      groups: [
        {
          id: 'g2',
          name: 'Toppings',
          min_choices: 0,
          max_choices: 0,
          allow_repeat: false,
          options: [{ id: 'o3', name: 'Olive oil', price_delta: 0, allergens: [] }],
        },
      ],
    };
    const s = await setup(MENU, OPTIONS);
    s.answers['online_order.public.options'] = [late, toppings];
    await click(s.inDoc('oo-menu-dish-p1'));
    await click(s.inDoc('oo-menu-dish-p2'));
    await settle();
    answerFirst(OPTIONS);
    await settle();
    const sheet = words(s.inDoc('oo-menu-sheet')!);
    expect([sheet.includes('Toppings'), sheet.includes('Sauces')]).toEqual([true, false]);
  });

  it('says it is loading the menu until it arrives', async () => {
    const s = await setup('hang');
    expect(words(s.inDoc('oo-menu-loading')!)).toContain('Loading the menu…');
  });

  it('says a QR that is no longer active, and nothing of the business', async () => {
    const s = await setup(NOT_ACTIVE);
    expect(words(s.inDoc('oo-menu-not-active')!)).toContain('This QR is no longer active');
    expect(words(s.inDoc('oo-menu-not-active')!)).toContain('Ask the staff for help.');
    expect(s.inDoc('oo-menu-business')).toBeNull();
    expect(s.inDoc('oo-menu-retry')).toBeNull();
  });

  it('says the menu could not be loaded, and reads it again', async () => {
    const s = await setup(new ApiError(500, 'server_error', 'boom'));
    expect(words(s.inDoc('oo-menu-error')!)).toContain('The menu could not be loaded.');
    s.answers['online_order.public.menu'] = [MENU];
    await click(s.inDoc('oo-menu-retry'));
    await settle();
    expect(s.inDoc('oo-menu-error')).toBeNull();
    expect(s.inDoc('oo-menu-dish-p1')).not.toBeNull();
  });

  it('says there is nothing on the menu yet', async () => {
    const s = await setup({ ...MENU, groups: [], combos: [] });
    expect(words(s.inDoc('oo-menu-empty')!)).toContain('No dishes on the menu yet');
    expect(words(s.inDoc('oo-menu-table')!)).toBe('Table 4 · Terrace');
  });

  it('speaks Spanish to a phone in Spanish', async () => {
    const s = await setup({ ...MENU, zone_name: null }, OPTIONS, 'es');
    expect(words(s.inDoc('oo-menu-table')!)).toBe('Mesa 4');
    expect(words(s.inDoc('oo-menu-dish-p1')!)).toContain('Alérgenos: Gluten, Leche');
    expect(s.wrapper.find('[data-testid="oo-menu-group"] ion-list-header').text()).toBe('Menús');
  });

  it('does not show the late failure of the options of the dish opened before', async () => {
    let failFirst: (error: Error) => void = () => {};
    const late = new Promise<PublicOptionsOut>((_resolve, reject) => {
      failFirst = reject;
    });
    const s = await setup(MENU, OPTIONS);
    s.answers['online_order.public.options'] = [late, OPTIONS];
    await click(s.inDoc('oo-menu-dish-p1'));
    await click(s.inDoc('oo-menu-dish-p2'));
    await settle();
    failFirst(new ApiError(500, 'server_error', 'boom'));
    await settle();
    expect(s.inDoc('oo-menu-options-error')).toBeNull();
    expect(words(s.inDoc('oo-menu-sheet')!)).toContain('Aioli');
  });
});

/** Adds the dish `id` with the options `picks`, `more` times one more unit and `note`, as a customer does. */
async function addDish(s: Awaited<ReturnType<typeof setup>>, id: string, picks: string[] = [], more = 0, note = '') {
  await click(s.inDoc(`oo-menu-dish-${id}`));
  await settle();
  for (const pick of picks) await ionValue(s.inDoc(`oo-pick-check-${pick}`), true);
  for (let i = 0; i < more; i++) await click(s.inDoc('oo-dish-qty-plus'));
  if (note) await ionValue(s.inDoc('oo-dish-note'), note, 'ionInput');
  await click(s.inDoc('oo-menu-sheet-submit'));
}

/** Adds a bread and sends the order, which the server answers with `answers` in turn. */
async function sendFailing(s: Awaited<ReturnType<typeof setup>>, ...answers: Answer[]) {
  s.answers['online_order.public.send'] = answers;
  await addDish(s, 'p2');
  await click(s.inDoc('oo-order-view'));
  await click(s.inDoc('oo-order-sheet-submit'));
  await settle();
}

const disabled = (el: Element | null) => (el as Element & { disabled: boolean }).disabled;

describe('TableMenu: the order', () => {
  it('adds a dish with an option, its quantity and a note, and shows the order with its total', async () => {
    const s = await setup();
    expect(s.inDoc('oo-order-view')).toBeNull();
    await addDish(s, 'p1', ['o1'], 1, 'No salt');
    expect(words(s.inDoc('oo-order-view')!)).toBe('View order (2) · €16.00');
  });

  it('waits to add a dish until each group has what it asks', async () => {
    const required = { ...OPTIONS, groups: [{ ...OPTIONS.groups[0], min_choices: 1, max_choices: 1 }] };
    const s = await setup(MENU, required);
    await click(s.inDoc('oo-menu-dish-p1'));
    await settle();
    expect(disabled(s.inDoc('oo-menu-sheet-submit'))).toBe(true);
    await ionValue(s.inDoc('oo-pick-check-o2'), true);
    expect(disabled(s.inDoc('oo-menu-sheet-submit'))).toBe(false);
  });

  it('waits to add a dish whose options could not be read', async () => {
    const s = await setup(MENU, new ApiError(500, 'server_error', 'boom'));
    await click(s.inDoc('oo-menu-dish-p1'));
    await settle();
    expect(s.inDoc('oo-menu-options-error')).not.toBeNull();
    expect(disabled(s.inDoc('oo-menu-sheet-submit'))).toBe(true);
  });

  it('takes from one to twenty of a dish, as the order is taken', async () => {
    const s = await setup();
    await click(s.inDoc('oo-menu-dish-p2'));
    expect(disabled(s.inDoc('oo-dish-qty-minus'))).toBe(true);
    const field = s.inDoc('oo-dish-qty-field') as HTMLInputElement;
    field.value = '20';
    field.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(disabled(s.inDoc('oo-dish-qty-plus'))).toBe(true);
    expect(words(s.inDoc('oo-menu-sheet-submit')!)).toBe('Add · €24.00');
  });

  it('adds a set menu with a dish of each course', async () => {
    const s = await setup();
    await click(s.inDoc('oo-menu-combo-m1'));
    expect(disabled(s.inDoc('oo-menu-sheet-submit'))).toBe(true);
    await ionValue(s.inDoc('oo-pick-check-c1'), true);
    await click(s.inDoc('oo-menu-sheet-submit'));
    expect(words(s.inDoc('oo-order-view')!)).toBe('View order (1) · €15.50');
  });

  it('sends the order by ids, and says the restaurant will confirm it', async () => {
    const s = await setup();
    await addDish(s, 'p1', ['o1'], 1, 'No salt');
    await click(s.inDoc('oo-menu-combo-m1'));
    await ionValue(s.inDoc('oo-pick-check-c1'), true);
    await click(s.inDoc('oo-menu-sheet-submit'));
    await click(s.inDoc('oo-order-view'));
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    expect(s.call).toHaveBeenCalledWith('online_order.public.send', {
      code: CODE,
      lines: [
        { product_id: 'p1', option_ids: ['o1'], quantity: 2, notes: 'No salt' },
        { combo_id: 'm1', choices: [{ option_id: 'c1', quantity: 1 }], quantity: 1, notes: '' },
      ],
    });
    expect(s.call).toHaveBeenCalledWith('online_order.public.orders', { code: CODE, ids: ['order-1'] });
    const sent = s.inDoc('oo-sent-order-order-1')!;
    expect(sent.getAttribute('data-status')).toBe('pending');
    expect(words(sent)).toContain('The restaurant will confirm it shortly.');
    expect(s.inDoc('oo-order-view')).toBeNull();
  });

  it('stops showing the menu and the orders once the QR is no longer active', async () => {
    const s = await setup();
    s.answers['online_order.public.orders'] = [NOT_ACTIVE];
    await addDish(s, 'p2');
    await click(s.inDoc('oo-order-view'));
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    expect(words(s.inDoc('oo-menu-not-active')!)).toContain('This QR is no longer active');
    expect(s.inDoc('oo-sent-orders')).toBeNull();
    expect(s.inDoc('oo-menu-business')).toBeNull();
  });

  it('says why the order was refused and keeps it to send again', async () => {
    const s = await setup();
    const refusal = 'This is no longer on the menu: take it out of your order and send it again.';
    await sendFailing(s, new ApiError(409, 'online_order.not_on_menu', refusal), SENT);
    expect(words(s.inDoc('oo-order-sheet')!)).toContain(refusal);
    expect(s.inDoc('oo-sent-orders')).toBeNull();
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    expect(s.inDoc('oo-sent-orders')).not.toBeNull();
  });

  it('says there is no connection when the order does not get through', async () => {
    const s = await setup();
    await sendFailing(s, new TypeError('Failed to fetch'));
    expect(words(s.inDoc('oo-order-sheet')!)).toContain('No connection. Check it and send the order again.');
  });

  it('takes a line of one out with one less', async () => {
    const s = await setup();
    await addDish(s, 'p2');
    await click(s.inDoc('oo-order-view'));
    await click(s.inDoc('oo-order-qty-1-minus'));
    expect(words(s.inDoc('oo-order-empty')!)).toContain('Your order is empty');
    expect(s.inDoc('oo-order-view')).toBeNull();
  });

  it('speaks Spanish when it is sent', async () => {
    const s = await setup(MENU, OPTIONS, 'es');
    await addDish(s, 'p2');
    expect(words(s.inDoc('oo-order-view')!)).toBe('Ver pedido (1) · 1,20 €');
    await click(s.inDoc('oo-order-view'));
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    expect(words(s.inDoc('oo-sent-order-order-1')!)).toContain('El local lo confirmará enseguida.');
  });
});

describe('TableMenu: outside the opening hours', () => {
  const CLOSED = 'Orders are not being taken right now';

  it('shows the menu but says orders are not taken now, and the order is not sent', async () => {
    const s = await setup({ ...MENU, ordering_open: false });
    expect(words(s.inDoc('oo-menu-closed')!)).toContain(CLOSED);
    expect(s.inDoc('oo-menu-dish-p1')).not.toBeNull();
    await addDish(s, 'p2');
    await click(s.inDoc('oo-order-view'));
    expect(words(s.inDoc('oo-order-sheet')!)).toContain(CLOSED);
    expect(disabled(s.inDoc('oo-order-sheet-submit'))).toBe(true);
  });

  it('when the hours end while ordering, the refusal turns the page closed and keeps the order', async () => {
    const s = await setup();
    expect(s.inDoc('oo-menu-closed')).toBeNull();
    await sendFailing(s, new ApiError(409, 'online_order.closed', 'Orders are not being taken right now. Ask the staff.'));
    expect(s.inDoc('oo-menu-closed')).not.toBeNull();
    expect(disabled(s.inDoc('oo-order-sheet-submit'))).toBe(true);
    expect(s.inDoc('oo-order-line-1')).not.toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setup({ ...MENU, ordering_open: false }, OPTIONS, 'es');
    expect(words(s.inDoc('oo-menu-closed')!)).toContain('Ahora no se aceptan pedidos');
    expect(words(s.inDoc('oo-menu-closed')!)).toContain('Pregunta al personal.');
  });
});
