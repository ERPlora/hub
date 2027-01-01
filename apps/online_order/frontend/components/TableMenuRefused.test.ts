// The table's page when what the customer picked is no longer offered (ONLINE_ORDER-F03, F04): the refusal of the order
// is said under the line it is about, in sight, naming the option that is gone, and the menu is read again so that it
// stops offering it. A dish taken off the menu before anything was sent says so when it is opened, with nothing to
// retry. An order that is sent says so in sight, wherever on the menu the customer was.
import { ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { addDish, MENU, type MenuPage, SENT, setup, setupPickup } from '../__tests__/menu-page';
import { click, settle } from '../__tests__/mount-online-order';
import { words } from '../__tests__/table-page';
import type { PublicMenuOut } from '../../../../frontend/generated/operation-types/online_order';

const REASON = 'This is no longer on the menu: take it out of your order and send it again.';
/** The menu once the bread is gone. */
const WITHOUT_BREAD: PublicMenuOut = { ...MENU, groups: [MENU.groups[0]] };
const refusedAt = (place: number) => new ApiError(409, 'online_order.not_on_menu', REASON, { [`lines.${place}`]: REASON });

let scrolled: string[] = [];
beforeEach(() => {
  sessionStorage.clear();
  scrolled = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolled.push(this.getAttribute('data-testid') ?? '');
  });
});
afterEach(() => vi.restoreAllMocks());

async function send(s: MenuPage) {
  await click(s.inDoc('oo-order-view'));
  await click(s.inDoc('oo-order-sheet-submit'));
  await settle();
}

/** Croquettes and bread in the order, sent and refused for the bread, which leaves the menu. */
async function breadGone(locale: 'en' | 'es' = 'en') {
  const s = await setup(MENU, undefined, locale);
  await addDish(s, 'p1', { picks: ['o1'] });
  await addDish(s, 'p2');
  s.answers['online_order.public.send'] = [refusedAt(1), SENT];
  s.answers['online_order.public.menu'] = [WITHOUT_BREAD];
  await send(s);
  return s;
}

describe('TableMenu: what is refused of a line', () => {
  it('is said under that line alone, once and in sight', async () => {
    const s = await breadGone();
    expect(words(s.inDoc('oo-order-refused-2')!)).toContain(REASON);
    expect(s.inDoc('oo-order-refused-1')).toBeNull();
    expect(s.inDoc('oo-order-sheet-error')).toBeNull();
    expect(scrolled).toContain('oo-order-refused-2');
  });

  it('reads the menu again, which stops offering the dish, and keeps the order', async () => {
    const s = await breadGone();
    expect(s.inDoc('oo-menu-dish-p2')).toBeNull();
    expect(s.inDoc('oo-menu-dish-p1')).not.toBeNull();
    expect(s.inDoc('oo-order-line-1')).not.toBeNull();
    expect(s.inDoc('oo-order-line-2')).not.toBeNull();
  });

  it('keeps the menu it had when it cannot be read again', async () => {
    const s = await setup();
    await addDish(s, 'p2');
    s.answers['online_order.public.send'] = [refusedAt(0)];
    s.answers['online_order.public.menu'] = [new ApiError(0, 'network_error', 'offline')];
    await send(s);
    expect(s.inDoc('oo-menu-error')).toBeNull();
    expect(s.inDoc('oo-order-refused-1')).not.toBeNull();
  });

  it('stays on its line when the one above it goes, and goes with its own', async () => {
    const s = await breadGone();
    await click(s.inDoc('oo-order-qty-1-minus'));
    expect(s.inDoc('oo-order-refused-2')).not.toBeNull();
    await click(s.inDoc('oo-order-qty-2-minus'));
    expect(s.inDoc('oo-order-refused-2')).toBeNull();
  });

  it('names the option that is gone and how to go on', async () => {
    const texts = {
      en: '“Aioli” is no longer offered with this dish: take it out of your order and add it again.',
      es: '«Aioli» ya no se ofrece con este plato: quítalo de tu pedido y vuelve a añadirlo.',
    };
    for (const locale of ['en', 'es'] as const) {
      const s = await setup(MENU, undefined, locale);
      await addDish(s, 'p1', { picks: ['o1'] });
      const reason = 'This option is not offered with this product.';
      s.answers['online_order.public.send'] = [
        new ApiError(409, 'modifier.option_not_offered', reason, { 'lines.0': reason, 'lines.0.option_ids.o1': reason }),
      ];
      await send(s);
      expect(words(s.inDoc('oo-order-refused-1')!)).toContain(texts[locale]);
      s.wrapper.unmount();
    }
  });
});

describe('TableMenu: a dish taken off the menu while it is read', () => {
  it('says so when it is opened, with nothing to retry, and the menu stops offering it', async () => {
    for (const [locale, text] of [['en', 'This dish is no longer on the menu.'], ['es', 'Este plato ya no está en la carta.']] as const) {
      const s = await setup(MENU, new ApiError(404, 'online_order.not_on_menu', 'This dish is not on the menu.'), locale);
      s.answers['online_order.public.menu'] = [WITHOUT_BREAD];
      await click(s.inDoc('oo-menu-dish-p2'));
      await settle();
      expect(words(s.inDoc('oo-menu-dish-gone')!)).toContain(text);
      expect(s.inDoc('oo-menu-options-retry')).toBeNull();
      expect((s.inDoc('oo-menu-sheet-submit') as unknown as { disabled: boolean }).disabled).toBe(true);
      expect(s.inDoc('oo-menu-dish-p2')).toBeNull();
      s.wrapper.unmount();
    }
  });
});

describe('TableMenu: an order sent', () => {
  it('says it is sent, in sight, above «Your orders»', async () => {
    const s = await setup();
    await addDish(s, 'p2');
    await send(s);
    const said = s.inDoc('oo-order-sent')!;
    expect(words(said)).toContain('Order sent');
    expect(scrolled).toContain('oo-order-sent');
    expect(said.compareDocumentPosition(s.inDoc('oo-sent-orders')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('comes into view again for the next order, and goes as the customer starts another', async () => {
    const s = await setup();
    for (const id of ['order-1', 'order-2']) {
      s.answers['online_order.public.send'] = [{ ...SENT, id }];
      await addDish(s, 'p2');
      expect(s.inDoc('oo-order-sent')).toBeNull();
      scrolled = [];
      await send(s);
      expect(scrolled).toContain('oo-order-sent');
    }
  });

  it('is not said of an order the restaurant turned down', async () => {
    const s = await setup();
    s.answers['online_order.public.orders'] = [
      { orders: [{ id: 'order-1', status: 'rejected', lines: [], total: 120, created_at: '2026-12-02T13:05:00Z', channel: 'dine_in', time: null }] },
    ];
    await addDish(s, 'p2');
    await send(s);
    expect(s.inDoc('oo-sent-order-order-1')).not.toBeNull();
    expect(s.inDoc('oo-order-sent')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setup(MENU, undefined, 'es');
    await addDish(s, 'p2');
    await send(s);
    expect(words(s.inDoc('oo-order-sent')!)).toContain('Pedido enviado');
  });

  it('says so on the page to order ahead too', async () => {
    const s = await setupPickup({ ...MENU, table_number: null });
    await addDish(s, 'p2');
    await send(s);
    expect(s.inDoc('oo-order-sent')).not.toBeNull();
  });
});
