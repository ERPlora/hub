// Price lists (PRICING-F01, F03, F04): a price list is a record in its own page (`/pricing/lists/<id>`), with «Copy link»
// in its bar for whoever sees it; a discount rule and a price of a list open in their window over their list with an
// address of their own (`open=<id>&modal=record`; the rules' table writes it with its prefix, `rules.open`). A reload or
// a link opens the window again, also when the record is not on the page of the list, read by its id. Closing it takes
// it out of the address. Only who manages prices opens one, as a tap on its row. The window carries «Copy link» and
// fills a phone's screen; «New rule» and «Add price» are the usual sheet, empty and without an address.
import { CopyLinkButton, DataTable } from '@erplora/ui/components';
import { AppPage, toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { business, priceItem, priceList, rule } from '../__tests__/fixtures';
import { EMPLOYEE, flush, type MountOptions, mountPricing, page } from '../__tests__/mount-pricing';
import PriceItemFormModal from '../components/PriceItemFormModal.vue';
import RuleFormModal from '../components/RuleFormModal.vue';
import RulesTable from '../components/RulesTable.vue';
import ListDetailPage from './ListDetailPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const RULES = [rule(), rule({ id: 'r2', name: 'Happy hour', code: 'HAPPY' })];
const ITEMS = [priceItem(), priceItem({ id: 'i2', min_quantity: '10.000', price: 1000 })];

const SCREENS = [
  {
    name: 'Discount rules',
    component: RulesTable,
    path: '/pricing/lists?view=rules',
    prefix: 'rules.',
    props: {},
    lists: [['pricing.rule.list', page(RULES)]],
    rows: RULES,
    elsewhere: rule({ id: 'r9', name: 'Winter', code: 'WINTER' }),
    detail: '/api/pricing/rules/detail',
    window: RuleFormModal,
    prop: 'rule',
  },
  {
    name: 'Prices of a list',
    component: ListDetailPage,
    path: '/pricing/lists/l1',
    prefix: '',
    props: { id: 'l1' },
    lists: [
      ['pricing.price_list.get', priceList()],
      ['pricing.price_item.list', page(ITEMS)],
    ],
    rows: ITEMS,
    elsewhere: { ...priceItem({ id: 'i9', name: 'Conditioner' }), label: 'Conditioner · VIP members' },
    detail: '/api/pricing/price_items/detail',
    window: PriceItemFormModal,
    prop: 'item',
  },
] as const;

describe.each(SCREENS)('$name: the record open in its window has its own address', (screen) => {
  itOpensItsRecordAtItsAddress<{ id: string }>({
    ...screen,
    mount: async (options: MountOptions) => {
      const m = await mountPricing(screen.component, { path: screen.path, props: { ...screen.props }, ...options });
      await m.live();
      await m.result('base.business.get', business());
      for (const [op, data] of screen.lists) await m.result(op as never, data);
      return m;
    },
    link: (id) => `${screen.path}${screen.path.includes('?') ? '&' : '?'}${screen.prefix}open=${id}&${screen.prefix}modal=record`,
    reader: EMPLOYEE,
  });
});

describe('ListDetailPage: the price list at its own address', () => {
  it('«Copy link» is in the bar once the list is on screen, also for whoever only sees prices', async () => {
    const m = await mountPricing(ListDetailPage, { path: '/pricing/lists/l1', props: { id: 'l1' }, session: EMPLOYEE });
    await m.live();
    const copy = () => m.wrapper.findComponent(AppPage).findComponent(CopyLinkButton);
    expect(copy().exists()).toBe(false);
    await m.result('pricing.price_list.get', priceList());
    expect(copy().attributes('data-testid')).toBe('pricing-detail-copy-link');
  });
});

describe('ListDetailPage: a deactivated list keeps its prices as they are', () => {
  it('a link to one of its prices opens no window once the list is known to be deactivated, and says nothing', async () => {
    const m = await mountPricing(ListDetailPage, { path: '/pricing/lists/l1?open=i1&modal=record', props: { id: 'l1' } });
    await m.live();
    await m.result('pricing.price_list.get', priceList({ is_active: false }));
    await m.result('pricing.price_item.list', page(ITEMS));
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:record', 'i1');
    await flush();
    expect([(table.props() as Record<string, unknown>).record, m.wrapper.findComponent(PriceItemFormModal).props('open')]).toEqual([null, false]);
    expect(vi.mocked(toastError)).not.toHaveBeenCalled();
  });
});
