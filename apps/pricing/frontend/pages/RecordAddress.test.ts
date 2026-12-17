// Price lists (PRICING-F01, F03, F04): a price list is a record in its own page (`/pricing/lists/<id>`), with «Copy link»
// in its bar for whoever sees it; a discount rule and a price of a list open in their window over their list with an
// address of their own (`open=<id>&modal=record`; the rules' table writes it with its prefix, `rules.open`). A reload or
// a link opens the window again, also when the record is not on the page of the list, read by its id. Closing it takes
// it out of the address. Only who manages prices opens one, as a tap on its row. The window carries «Copy link» and
// fills a phone's screen; «New rule» and «Add price» are the usual sheet, empty and without an address.
import { CopyLinkButton, DataTable, FormModal } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { business, priceItem, priceList, rule } from '../__tests__/fixtures';
import { EMPLOYEE, flush, type MountOptions, mountPricing, page } from '../__tests__/mount-pricing';
import PriceItemFormModal from '../components/PriceItemFormModal.vue';
import RuleFormModal from '../components/RuleFormModal.vue';
import RulesTable from '../components/RulesTable.vue';
import ListDetailPage from './ListDetailPage.vue';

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
  async function setup(options: MountOptions = {}) {
    const m = await mountPricing(screen.component, { path: screen.path, props: { ...screen.props }, ...options });
    await m.live();
    await m.result('base.business.get', business());
    for (const [op, data] of screen.lists) await m.result(op as never, data);
    const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
    const window = () => m.wrapper.findComponent(screen.window as Component);
    const said = (name: string) => (window().props() as Record<string, unknown>)[name];
    const form = () => window().findComponent(FormModal);
    /** The record the table keeps in the address. */
    const record = () => (table().props() as Record<string, unknown>).record;
    const reads = () => m.sent().filter((call) => call.path === screen.detail);
    const link = (id: string) => `${screen.path}${screen.path.includes('?') ? '&' : '?'}${screen.prefix}open=${id}&${screen.prefix}modal=record`;
    return { ...m, table, window, said, form, record, reads, link };
  }

  it('a tap on a row opens it in its window and names it to the table, which keeps it in the address; closing it takes it out', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', screen.rows[1]);
    await flush();
    expect([s.record(), s.said('open'), s.said(screen.prop)]).toEqual([screen.rows[1].id, true, screen.rows[1]]);
    expect(s.reads()).toEqual([]);
    s.window().vm.$emit('update:open', false);
    await flush();
    expect([s.record(), s.said('open')]).toEqual([null, false]);
  });

  it('its «Edit» opens the same window at the same address', async () => {
    const s = await setup();
    s.table().vm.$emit('action', { actionId: 'edit', row: screen.rows[0] });
    await flush();
    expect([s.record(), s.said('open'), s.said(screen.prop)]).toEqual([screen.rows[0].id, true, screen.rows[0]]);
  });

  it('a link to one that is not on the page of the list reads it by its id and opens it', async () => {
    const probe = await setup();
    const path = probe.link(screen.elsewhere.id);
    probe.wrapper.unmount();
    const s = await setup({ path, answers: { [screen.detail]: [200, screen.elsewhere] } });
    await flush();
    expect(s.reads().map((call) => call.query)).toEqual([{ id: screen.elsewhere.id }]);
    expect([s.record(), s.said('open'), s.said(screen.prop)]).toEqual([screen.elsewhere.id, true, screen.elsewhere]);
  });

  it('who does not manage prices gets no window from a link, and nothing is read', async () => {
    const probe = await setup();
    const path = probe.link(screen.rows[0].id);
    probe.wrapper.unmount();
    const s = await setup({ session: EMPLOYEE, path });
    await flush();
    expect(s.window().exists() ? s.said('open') : false).toBe(false);
    expect([s.record(), s.reads()]).toEqual([null, []]);
  });

  it('the window carries «Copy link» and fills a phone; «New» is the sheet without it and without an address', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', screen.rows[0]);
    await flush();
    expect([s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    s.window().vm.$emit('update:open', false);
    await flush();
    s.table().vm.$emit('add');
    await flush();
    expect([s.said(screen.prop), s.said('open'), s.form().props('copyLink'), s.form().props('phoneLayout'), s.record()]).toEqual([
      null,
      true,
      false,
      'sheet',
      null,
    ]);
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
