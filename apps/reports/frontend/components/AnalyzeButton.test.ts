// «Analyze», the piece Reports puts on the toolbar of every list that downloads (REPORTS-F09): a new report whose
// starting data are that list, by the name of its read, with the filters it has set, its days among them (the server
// makes them the report's period), and its title as their name. In the toolbar, the chart icon alone, named and titled «Analyze»; in the folded menu of a
// phone, a row with its icon and its name. It asks `reports.report.create` once, opens the new report, and tells a
// refusal with its reason. Whether it is there at all (Reports on, «reports.manage») is the shell's (table-tools.ts).
import type { DataTableColumn, TableToolMenu } from '@erplora/ui/components';
import { HubIcon, toastError } from '@erplora/ui/shell';
import { IonButton, IonItem } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { flush, mountBase, OWNER } from '../../../../base/frontend/__tests__/mount-base';
import AnalyzeButton from './AnalyzeButton.vue';

const folded = vi.hoisted(() => ({ menu: undefined as TableToolMenu | undefined }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useTableToolMenu: () => folded.menu,
}));

afterEach(() => {
  folded.menu = undefined;
  vi.restoreAllMocks();
});

const REPORT = { id: 'r-7', title: '', sources: [], blocks: [] };
const COLUMNS = [
  { key: 'created_at', label: 'Date', filter: { type: 'daterange', keys: ['date_from', 'date_to'] } },
  { key: 'status', label: 'Status', filter: { type: 'select', options: [{ value: 'completed', label: 'Completed' }] } },
] as DataTableColumn<never>[];
const PROPS = {
  listQuery: { operation: 'expense.expense.list', params: { search: 'ana' } },
  title: 'Expenses',
  filterColumns: COLUMNS,
  filters: {},
};

/** Inventory's entries of the menu, as the session sends them: what names a screen. */
const MENU = [
  { id: 'inventory', label: 'Inventario', items: [{ path: '/inventory/categories', label: 'Categorías', icon: 'ion:pricetags-outline' }] },
];

const mount = (over: { props?: Record<string, unknown>; locale?: 'en' | 'es'; path?: string; menu?: typeof MENU } = {}) =>
  mountBase(AnalyzeButton, {
    locale: over.locale,
    path: over.path,
    session: { ...OWNER, menu: over.menu ?? [] },
    routes: ['/reports/reports/:id', '/inventory/categories'],
    props: { ...PROPS, ...over.props },
    onApi: () => Response.json(REPORT, { status: 201 }),
  });
type Mounted = Awaited<ReturnType<typeof mount>>;
const button = (m: Mounted) => m.wrapper.findComponent(IonButton);
const created = (m: Mounted) => m.sent().filter((call) => call.method === 'POST' && call.path === '/api/reports/reports');
/** Presses «Analyze» and waits for the report: what it asked for. */
async function analyzed(m: Mounted): Promise<unknown[]> {
  await button(m).trigger('click');
  await flush();
  await flush();
  return created(m).map((call) => call.body);
}

describe('AnalyzeButton', () => {
  it('is the chart icon alone in the toolbar, named and titled «Analyze», in both languages', async () => {
    expect(iconOnly(button(await mount()))).toEqual(iconOnlyNamed('Analyze'));
    expect(iconOnly(button(await mount({ locale: 'es' })))).toEqual(iconOnlyNamed('Analizar'));
    expect((await mount()).wrapper.getComponent(HubIcon).props('name')).toBe('ion:trending-up-outline');
  });

  it('opens a new report with the list by its read, its filters, its days among them, and its name', async () => {
    const params = {
      search: 'ana',
      status: 'completed',
      date_from: '2026-12-01',
      date_to: '2026-12-05',
      total_from: 0,
      tags: [],
      note: '',
      extra: undefined,
      limit: 50,
      offset: 100,
      sort: 'created_at',
      dir: 'desc',
      descending: true,
    };
    const filters = { status: 'completed', date_from: '2026-12-01', date_to: '2026-12-05' };
    const m = await mount({ props: { listQuery: { operation: 'expense.expense.list', params }, filters } });
    expect(await analyzed(m)).toEqual([
      {
        sources: [
          {
            key: 'expense.expense.list',
            params: { search: 'ana', status: 'completed', date_from: '2026-12-01', date_to: '2026-12-05', total_from: 0 },
            shown: ['Status: Completed', '“ana”'],
            name: 'Expenses',
          },
        ],
      },
    ]);
    expect(m.router.currentRoute.value.path).toBe('/reports/reports/r-7');
  });

  it('without a title, its screen names the list', async () => {
    const m = await mount({ props: { title: '', filterColumns: [], listQuery: { operation: 'inventory.category.list', params: {} } }, path: '/inventory/categories' });
    expect(await analyzed(m)).toEqual([{ sources: [{ key: 'inventory.category.list', params: {}, shown: [] }] }]);
    const screen = await mount({ props: { title: '', filterColumns: [] }, path: '/inventory/categories', menu: MENU });
    expect(await analyzed(screen)).toMatchObject([{ sources: [{ name: 'Categorías' }] }]);
  });

  it('leaves out of the header a day the list reads as its first and last one, and says a day it filters by as such', async () => {
    const day = (key: string, label: string) => ({ key, label, filter: { type: 'date' } });
    const columns = [day('due_date', 'Due'), day('received_since', 'Received since')];
    const filters = { due_date: '2026-12-24', received_since: '2026-12-20' };
    const params = { due_from: '2026-12-24', due_to: '2026-12-24', received_since: '2026-12-20' };
    const m = await mount({ props: { filterColumns: columns, filters, listQuery: { operation: 'task.task.list', params } } });
    expect(await analyzed(m)).toMatchObject([{ sources: [{ params, shown: ['Received since: Dec 20, 2026'] }] }]);
  });

  it('says at most what a report keeps of each filter', async () => {
    const columns = Array.from({ length: 20 }, (_, n) => ({ key: `f${n}`, label: `Filter ${n}`, filter: { type: 'text' } }));
    const filters = Object.fromEntries(columns.map((column) => [column.key, column.key === 'f0' ? 'x'.repeat(200) : 'on']));
    const [body] = (await analyzed(await mount({ props: { filterColumns: columns, filters } }))) as { sources: { shown: string[] }[] }[];
    expect(body.sources[0].shown).toHaveLength(12);
    expect(body.sources[0].shown[0]).toBe(`Filter 0: ${'x'.repeat(109)}…`);
  });

  it('asks once and spins while the report is made', async () => {
    let answer: (response: Response) => void = () => {};
    const m = await mount();
    m.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await button(m).trigger('click');
    await button(m).trigger('click');
    await flush();
    expect(created(m)).toHaveLength(1);
    expect(button(m).find('ion-spinner').exists()).toBe(true);
    expect(button(m).props('disabled')).toBe(true);
    answer(Response.json(REPORT, { status: 201 }));
    await flush();
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/reports/reports/r-7');
  });

  it('a refusal is told with its reason, stays on the list and can be tried again', async () => {
    const m = await mount();
    m.net.onApi(() => Response.json({ error: { code: 'permission_denied', message: 'You do not have permission to do that.' } }, { status: 403 }));
    await button(m).trigger('click');
    await flush();
    await flush();
    expect(toastError).toHaveBeenCalledWith('The report could not be opened: You do not have permission to do that.');
    expect(m.router.currentRoute.value.path).toBe('/');
    expect(button(m).find('ion-spinner').exists()).toBe(false);
    await button(m).trigger('click');
    await flush();
    expect(created(m)).toHaveLength(2);
  });

  it('in the folded menu of a phone it is a row with its icon and its name, that closes the menu and then analyzes', async () => {
    const closed: string[] = [];
    folded.menu = {
      closeThen(action) {
        closed.push('menu');
        action();
      },
    };
    const m = await mount({ locale: 'es' });
    expect(button(m).exists()).toBe(false);
    const row = m.wrapper.getComponent(IonItem);
    expect(row.text()).toBe('Analizar');
    expect(row.findComponent(HubIcon).props('name')).toBe('ion:trending-up-outline');
    await row.trigger('click');
    await flush();
    await flush();
    expect(closed).toEqual(['menu']);
    expect(created(m)).toHaveLength(1);
  });
});
