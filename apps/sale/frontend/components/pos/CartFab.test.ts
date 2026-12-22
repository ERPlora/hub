// The phone's cart button (WORKBOOK «Vender»: «the floating button with the total»): a cart while the
// check is empty; with items, a pill with the server's total and how many, and a name that says both.
import { describe, expect, it, vi } from 'vitest';

import { HubIcon } from '@erplora/ui/shell';

import { click, mountSale } from '../../__tests__/mount-sale';
import { plain } from '../../lib/format';
import CartFab from './CartFab.vue';

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', attachTo?: HTMLElement) {
  const mounted = await mountSale(CartFab, { props: { count: 0, total: undefined, expanded: false, ...props }, locale, attachTo });
  await mounted.live();
  return mounted;
}

describe('CartFab', () => {
  it('with an empty check it is only the cart, «Open cart»', async () => {
    const m = await setup({}, 'es');
    const fab = m.find('pos-cart-fab');
    expect(fab.element.tagName.toLowerCase()).toBe('ion-fab-button');
    expect(fab.findComponent(HubIcon).props('name')).toBe('ion:cart-outline');
    expect(fab.find('.pos-fab__icon').exists()).toBe(true);
    expect([fab.attributes('aria-label'), fab.attributes('title')]).toEqual(['Abrir carrito', 'Abrir carrito']);
    expect(fab.attributes('aria-controls')).toBe('pos-cart-drawer');
    expect(fab.attributes('aria-expanded')).toBe('false');
    expect(fab.attributes('data-has-items')).toBeUndefined();
    expect(m.find('pos-cart-fab-total').exists()).toBe(false);
  });

  it('with items, the total and the count, said in words too (one and many)', async () => {
    const one = await setup({ count: 1, total: 150 }, 'es');
    expect(plain(one.find('pos-cart-fab').attributes('aria-label') ?? '')).toBe('Abrir carrito, 1 artículo, total 1,50 €');
    const many = await setup({ count: 3, total: 1250 });
    const fab = many.find('pos-cart-fab');
    expect(fab.attributes('data-has-items')).toBe('true');
    expect(plain(many.find('pos-cart-fab-total').text())).toBe('€12.50');
    expect(many.find('pos-cart-fab-count').text()).toBe('3');
    expect([fab.attributes('aria-label'), fab.attributes('title')]).toEqual(Array(2).fill('Open cart, 3 items, total €12.50'));
  });

  it('a screen reader hears the count and the total of now, not the ones it had when Ionic drew the button', async () => {
    const m = await setup({ count: 1, total: undefined }, 'es', document.body);
    const native = () => m.find('pos-cart-fab').element.shadowRoot?.querySelector('button');
    const heard = () => plain(native()?.getAttribute('aria-label') ?? '');
    await vi.waitFor(() => expect(heard()).toBe('Abrir carrito, 1 artículo, total —'));

    await m.wrapper.setProps({ total: 950 });
    await vi.waitFor(() => expect(heard()).toBe('Abrir carrito, 1 artículo, total 9,50 €'));
    await m.wrapper.setProps({ count: 0, total: 0, expanded: true });
    await vi.waitFor(() => expect([heard(), native()?.getAttribute('aria-expanded')]).toEqual(['Abrir carrito', 'true']));
    m.wrapper.unmount();
  });

  it('the count sits beside the round button, which would cut it at its corner, and its name already says it', async () => {
    const m = await setup({ count: 3, total: 1250 });
    const count = m.find('pos-cart-fab-count');
    expect(count.element.closest('ion-fab-button')).toBeNull();
    expect(count.element.closest('ion-fab')).not.toBeNull();
    expect(count.attributes('aria-hidden')).toBe('true');
  });

  it('opens the drawer', async () => {
    const m = await setup({ count: 2, total: 300 });
    await click(m.find('pos-cart-fab').element);
    expect(m.wrapper.emitted('open')).toHaveLength(1);
  });
});
