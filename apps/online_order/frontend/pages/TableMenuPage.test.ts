// The table's page reads the table's check alongside its menu and puts it in the menu's slot; the same page without a
// code, to order ahead for pickup, has no table: it reads no check and puts nothing there. The menu gets the business's
// clock the public door read from the page.
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { h, type SetupContext } from 'vue';

const route = vi.hoisted(() => ({ params: {} as Record<string, string> }));
const useTablePay = vi.hoisted(() => vi.fn(() => ({ marker: 'pay' })));
const api = vi.hoisted(() => ({ call: vi.fn() }));
const doors = vi.hoisted(() => [] as { operations: string[] }[]);

vi.mock('vue-router', () => ({ useRoute: () => route }));
vi.mock('@erplora/ui/sdk', () => ({ useLiveClient: () => ({ config: {} }) }));
vi.mock('../../../../base/frontend/lib/public-door', () => ({
  openPublicDoor: (_config: unknown, door: { operations: string[] }) => {
    doors.push(door);
    return { api, money: { value: undefined }, timeZone: 'Atlantic/Canary' };
  },
}));
vi.mock('../composables/useTablePay', () => ({ useTablePay }));
vi.mock('../components/TableMenu.vue', () => ({
  default: (_: unknown, { attrs, slots }: SetupContext) =>
    h('div', { 'data-testid': 'menu', 'data-code': attrs.code ?? '', 'data-time-zone': attrs['time-zone'] ?? '' }, slots.check?.({ orders: [] })),
}));
vi.mock('../components/TableCheck.vue', () => ({ default: () => h('div', { 'data-testid': 'check' }) }));

import TableMenuPage from './TableMenuPage.vue';

const CODE = 'c'.repeat(22);

beforeEach(() => useTablePay.mockClear());

describe('TableMenuPage', () => {
  it('opens through its door every operation the menu calls, the total of an order among them', () => {
    route.params = { slug: 'casa-pepe' };
    mount(TableMenuPage);
    expect(doors.at(-1)!.operations).toEqual(
      expect.arrayContaining(['online_order.public.menu', 'online_order.public.send', 'online_order.public.quote']),
    );
  });

  it('reads the check of the table its code opens and puts it in the menu', () => {
    route.params = { slug: 'casa-pepe', code: CODE };
    const page = mount(TableMenuPage);
    expect(useTablePay).toHaveBeenCalledExactlyOnceWith(api, CODE);
    expect(page.find('[data-testid=menu]').attributes('data-code')).toBe(CODE);
    expect(page.find('[data-testid=check]').exists()).toBe(true);
  });

  it('reads no check and shows none on the page to order ahead for pickup, which has no table', () => {
    route.params = { slug: 'casa-pepe' };
    const page = mount(TableMenuPage);
    expect(useTablePay).not.toHaveBeenCalled();
    expect(page.find('[data-testid=menu]').attributes('data-code')).toBe('');
    expect(page.find('[data-testid=check]').exists()).toBe(false);
  });

  it('gives the menu the business’s clock the public door read from the page, for the hours of the orders sent', () => {
    route.params = { slug: 'casa-pepe', code: CODE };
    expect(mount(TableMenuPage).find('[data-testid=menu]').attributes('data-time-zone')).toBe('Atlantic/Canary');
  });
});
