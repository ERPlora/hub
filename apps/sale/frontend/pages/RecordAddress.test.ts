// Sales & POS → Sections, Quick notes and Sales (SALE-F35, SALE-F36, SALE-F29): a section, a quick note and the
// document of a sale open in their window over the list with an address of their own (`open=<id>&modal=record`, kept
// by the table): a reload or a link opens them again, also when the page of the list does not show them, read by their
// id. Closing the window takes it out of the address. A section and a quick note open for whoever changes the till
// settings, as a tap on their row; a sale's document, for everyone who sees the sales. Each window carries «Copy link».
import { DataTable, PaperModal } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, type MountOptions, mountSale } from '../__tests__/mount-sale';
import { fixedClockEachTest, PAGE as SALES, setup as salesPage } from '../__tests__/sales-page';
import { saleRow } from '../__tests__/sale-row';
import DepartmentFormModal from '../components/backoffice/DepartmentFormModal.vue';
import QuickNoteFormModal from '../components/backoffice/QuickNoteFormModal.vue';
import DocumentModal from '../components/document/DocumentModal.vue';
import type { DepartmentOut, QuickNoteOut } from '../operations/settings';
import DepartmentsPage from './DepartmentsPage.vue';
import QuickNotesPage from './QuickNotesPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

const page = <T>(rows: T[]) => ({ rows, total: rows.length, limit: 50, offset: 0 });
const section = (id: string, name: string): DepartmentOut => ({
  id,
  name,
  tax_category_key: 'food.basic',
  tax_category_name: 'Basic food',
  tax_rate_pct: '4.00',
  sort_order: 0,
});
const note = (id: string, text: string): QuickNoteOut => ({ id, text, sort_order: 0 });

const SCREENS = [
  {
    name: 'Sections',
    page: DepartmentsPage,
    path: '/sale/departments',
    list: 'sale.department.list',
    rows: [section('d1', 'Fruit and veg'), section('d2', 'Butchery')],
    elsewhere: section('d9', 'Bakery'),
    detail: '/api/sale/departments/detail',
    window: DepartmentFormModal,
    prop: 'department',
  },
  {
    name: 'Quick notes',
    page: QuickNotesPage,
    path: '/sale/quick_notes',
    list: 'sale.quick_note.list',
    rows: [note('n1', 'No salt'), note('n2', 'Well done')],
    elsewhere: note('n9', 'No ice'),
    detail: '/api/sale/quick_notes/detail',
    window: QuickNoteFormModal,
    prop: 'note',
  },
] as const;

describe.each(SCREENS)('$name: the record open in its window has its own address', (screen) => {
  itOpensItsRecordAtItsAddress<{ id: string }>({
    ...screen,
    mount: async (options: MountOptions) => {
      const m = await mountSale(screen.page, { path: screen.path, ...options });
      await m.live();
      await m.result(screen.list as never, page([...screen.rows]));
      return m;
    },
    link: (id) => `${screen.path}?open=${id}&modal=record`,
    reader: EMPLOYEE,
  });
});

describe("SalesPage: a sale's document opens in its window at an address of its own", () => {
  fixedClockEachTest();

  const DETAIL = '/api/sale/sales/detail';
  const [first, second] = SALES.rows;
  const elsewhere = saleRow('s9', { business_day: '2026-09-02', created_at: '2026-09-02T10:05:00Z' });

  async function opened(options: MountOptions = {}) {
    const s = await salesPage(options);
    await s.show(SALES);
    const table = () => s.wrapper.findComponent(DataTable as unknown as Component);
    const window = () => s.wrapper.findComponent(DocumentModal);
    /** What the table keeps in the address, whether the window is open, and on which sale. */
    const shown = () => [(table().props() as Record<string, unknown>).record, window().props('open'), window().props('saleId')];
    const reads = () => s.sent().filter((call) => call.path === DETAIL);
    async function act(target: 'table' | 'window', event: string, payload?: unknown): Promise<void> {
      (target === 'table' ? table() : window()).vm.$emit(event, payload);
      await flush();
    }
    return { ...s, window, shown, reads, act };
  }

  it('a tap on a row opens its document and names it to the table, which keeps it in the address; closing it takes it out', async () => {
    const s = await opened();
    await s.act('table', 'rowClick', second);
    expect(s.shown()).toEqual([second.id, true, second.id]);
    expect(s.reads()).toEqual([]);
    await s.act('window', 'update:open', false);
    expect(s.shown().slice(0, 2)).toEqual([null, false]);
  });

  it('its «Document» opens the same window at the same address', async () => {
    const s = await opened();
    await s.action(first.id, 'document');
    expect(s.shown()).toEqual([first.id, true, first.id]);
  });

  it('a link to a sale the period does not show reads it by its id and opens its document', async () => {
    const s = await opened({ path: `/sale/sales?open=${elsewhere.id}&modal=record`, answers: { [DETAIL]: [200, elsewhere] } });
    await flush();
    expect(s.reads().map((call) => call.query)).toEqual([{ sale_id: elsewhere.id }]);
    expect(s.shown()).toEqual([elsewhere.id, true, elsewhere.id]);
  });

  it('a link to a sale that is not there says why and opens nothing', async () => {
    const gone = 'That sale does not exist in this business.';
    vi.mocked(toastError).mockClear();
    const s = await opened({
      path: '/sale/sales?open=s404&modal=record',
      answers: { [DETAIL]: [404, { error: { code: 'sale.sale_not_found', message: gone } }] },
    });
    await flush();
    expect(toastError).toHaveBeenCalledWith(gone);
    expect(s.shown().slice(0, 2)).toEqual([null, false]);
  });

  it('the window carries «Copy link», its icon beside its ✕', async () => {
    const s = await opened();
    await s.act('table', 'rowClick', first);
    expect(s.window().findComponent(PaperModal).props('copyLink')).toBe(true);
  });
});
