// What the tests of Sales share: the rows of a page of sales, `setup()`, which mounts the page and follows its live
// list, and a clock that reads 9:00 on 14 October 2026, the business day the periods count from.
import { DataTable } from '@erplora/ui/components';
import { pressRowAction } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, vi } from 'vitest';
import type { Component } from 'vue';

import { plain } from '../lib/format';
import SalesPage from '../pages/SalesPage.vue';
import { flush, type MountOptions, mountSale } from './mount-sale';
import { saleRow as row } from './sale-row';

export const OP = 'sale.sale.list';

/** What a person reads in `el`: its texts in order, one space apart. */
function words(el: Element): string {
  const out: string[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = plain(node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text) out.push(text);
  }
  return out.join(' ');
}
export const TODAY = { date_from: '2026-10-14', date_to: '2026-10-14' };

export const ROWS = [
  row('s1', { customer_name: 'Lucía Pérez' }),
  row('s2', { status: 'voided', refundable_total: 0, payment_method_name: 'Card' }),
  row('s3', { status: 'refunded', refunded_total: 1250, refundable_total: 0, has_refunds: true }),
  row('s4', { refunded_total: 750, refundable_total: 500, has_refunds: true }),
  row('s5', { document_type: 'invoice' }),
];
export const PAGE = { rows: ROWS, total: 5, limit: 50, offset: 0 };
export const EMPTY = { rows: [], total: 0, limit: 50, offset: 0 };

/** Every test runs at 9:00 on 14 October 2026, and the globals a test stubs go with it. */
export function fixedClockEachTest(): void {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 14, 9, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
}

export async function setup(options: MountOptions = {}) {
  const m = await mountSale(SalesPage, { path: '/sale/sales', ...options });
  const call = await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="sales-table-row"]');
  const cells = (i: number) => rows()[i].findAll(':scope > th, :scope > td').map((c) => words(c.element));
  /** A period chip's text, from its markup (happy-dom reads an upgraded Ionic element's text as empty). */
  const chip = (p: string) => m.find(`sales-range-${p}`).element.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  /** The list's params (one window but after «Load more»). */
  const list = () => m.params(OP);
  async function show(page: unknown) {
    await m.result(OP, page, { offset: 0 });
  }
  async function showOnNewStream(page: unknown) {
    await m.reopen();
    await show(page);
  }
  /** Picks a period, as `ion-segment` says it (`ionChange` with the value). */
  async function period(value: string) {
    m.find('sales-range').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    await flush();
    await m.reopen();
  }
  /** What the table's funnel applies (`v-model:filters`): the filters by name, as typed. */
  async function filter(values: Record<string, string>) {
    table().vm.$emit('update:filters', values);
    await flush();
    await m.reopen();
  }
  async function action(id: string, actionId: string) {
    await pressRowAction(m.wrapper, id, actionId);
    await flush();
  }
  const businessDayCalls = () => m.sent().filter((c) => c.path === '/api/sale/business_day');
  return { ...m, paramsOf: m.params, call, table, prop, rows, cells, chip, list, show, showOnNewStream, period, filter, action, businessDayCalls };
}

/** The list on its second page, then filtered on the server by status, payment and total (in cents). */
export async function filterFromSecondPage(s: Awaited<ReturnType<typeof setup>>): Promise<void> {
  await s.show({ ...PAGE, total: 120 });
  await s.find('sales-table-page-next').trigger('click');
  await flush();
  await s.filter({ status: 'voided', payment_method_name: 'Cash', total_min: '10', total_max: '12,5' });
}
