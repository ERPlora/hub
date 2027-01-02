// Services → «Bonos y paquetes» (WORKBOOK «Pantallas · Bonos y paquetes»; SERVICE-F12 to F19, F30):
// the live `service.package.list` — Name, Discount, Closed price, Lines and Status —, «Search
// package…», the Status filter (Deleted = the deleted vouchers somebody bought). Above, «Vouchers with
// no customer» for whoever may see them. A row offers Edit, Movements, Sold vouchers and Delete (with
// its confirmation); in the deleted view only Movements and Sold vouchers, and the row opens the sales.
import { ConfirmDialog, DataTable, EmptyState } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { askToDelete, confirmDeletion } from '../../../../base/frontend/__tests__/table-delete';
import { expectClosedBeforeLeaving } from '../../../../base/frontend/__tests__/window-leaves';
import { business, click, EMPLOYEE, flush, MANAGER, type MountOptions, mountService, page, POLISH } from '../__tests__/mount-service';
import { grant } from '../__tests__/grant';
import { pkg } from '../__tests__/package';
import GrantsSheet from '../components/GrantsSheet.vue';
import MovementsSheet from '../components/MovementsSheet.vue';
import OrphansSheet from '../components/OrphansSheet.vue';
import PackageFormModal from '../components/PackageFormModal.vue';
import type { PackageOut } from '../../../../frontend/generated/operation-types/service';
import PackagesPage from './PackagesPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'service.package.list';
/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */
const ROWS = [
  pkg(),
  pkg({ id: 'p2', name: 'Bono color', discount_type: 'fixed', discount_percent_bp: 0, discount_amount: 500, discount: '€5.00', fixed_price: null, status: 'archived', is_active: false }),
];

async function setup(options: MountOptions = {}) {
  const m = await mountService(PackagesPage, { path: '/service/packages', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="service-packages-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id') ?? '');
  const actions = () => prop<Array<{ id: string }>>('actions').map((a) => a.id);
  return { ...m, table, prop, rows, cells, actions, list: () => m.params(OP), show: (data: unknown) => m.result(OP, data) };
}

describe('PackagesPage', () => {
  it('follows the packages by their order, with Name, Discount, Closed price, Lines and Status', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ sort: 'sort_order', limit: 50, offset: 0 }]);
    await s.show(page(ROWS));
    expect(s.prop('searchPlaceholder')).toBe('Search package…');
    expect(s.prop<{ add: string }>('labels').add).toBe('New package');
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['name', 'Name'],
      ['discount', 'Discount'],
      ['fixed_price', 'Closed price'],
      ['item_count', 'Lines'],
      ['status', 'Status'],
    ]);
    expect(s.cells(0).slice(0, 5)).toEqual(['Bono 5 cortes', '10.5%', '€90.00', '1', 'Active']);
    expect(s.cells(1).slice(1, 5)).toEqual(['€5.00', '—', '1', 'Archived']);
  });

  // flow service-business-currency: the closed price and an amount off are the business's currency.
  it('paints the closed price and an amount off in złoty for a business in Poland, never in euros', async () => {
    const s = await setup({ business: business(POLISH) });
    // The server writes the amount off in the business's currency, the words the file writes too.
    await s.show(page([ROWS[0], { ...ROWS[1], discount: 'zł 5.00' }]));
    expect(s.cells(0)[2].replace(/\s/g, ' ')).toBe('zł 90.00');
    expect(s.cells(1)[1].replace(/\s/g, ' ')).toBe('zł 5.00');
    expect(s.wrapper.text()).not.toContain('€');
  });

  it('a voucher with no discount says «—», never «-0 %» or «€0.00»', async () => {
    const s = await setup();
    await s.show(page([pkg({ discount_percent_bp: 0, discount: '' }), pkg({ id: 'p3', name: 'Bono uñas', discount_type: 'fixed', discount_percent_bp: 0, discount_amount: 0, discount: '' })]));
    expect([s.cells(0)[1], s.cells(1)[1]]).toEqual(['—', '—']);
  });

  describe('on a phone', () => {
    afterEach(() => vi.restoreAllMocks());

    it('keeps the name and the closed price, the row’s buttons folded into «⋮»; the rest waits under the row', async () => {
      layOutPhone();
      const s = await setup();
      await s.show(page(ROWS));
      expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Closed price']);
      expect(await openRow(s.wrapper, 'p2')).toEqual({ Discount: '€5.00', Lines: '1', Status: 'Archived' });
    });

    it('without row buttons the closed price stays in the table too', async () => {
      layOutPhone();
      const s = await setup({ session: EMPLOYEE });
      await s.show(page(ROWS));
      expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Closed price']);
    });
  });

  it('wears the gift on its empty list', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('icon')).toBe('gift-outline');
  });

  it('none at all says «No packages.»; the Status filter on Deleted is the deleted view', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No packages.');
    s.table().vm.$emit('filtersChange', { status: 'deleted', name: 'bono' });
    await flush();
    expect(s.list()).toEqual([{ status: 'deleted', name: 'bono', sort: 'sort_order', limit: 50, offset: 0 }]);
    expect(s.actions()).toEqual(['movements', 'grants']);
    s.table().vm.$emit('rowClick', pkg({ status: 'deleted' }));
    await flush();
    expect(s.wrapper.findComponent(GrantsSheet).props()).toMatchObject({ open: true, pkg: pkg({ status: 'deleted' }) });
  });

  it('a row offers Edit, Movements, Sold vouchers and Delete, and each opens its own', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.actions()).toEqual(['edit', 'movements', 'grants', 'delete']);
    s.table().vm.$emit('action', { actionId: 'movements', row: ROWS[0] });
    await flush();
    expect(s.wrapper.findComponent(MovementsSheet).props()).toMatchObject({ open: true, pkg: ROWS[0] });
    s.table().vm.$emit('action', { actionId: 'grants', row: ROWS[0] });
    await flush();
    expect(s.wrapper.findComponent(GrantsSheet).props()).toMatchObject({ open: true, pkg: ROWS[0] });
    s.table().vm.$emit('rowClick', ROWS[1]);
    await flush();
    expect([s.wrapper.findComponent(PackageFormModal).props('open'), s.wrapper.findComponent(PackageFormModal).props('pkg')]).toEqual([true, ROWS[1]]);
  });

  // hub#4179 (SERVICE-F16, F19): a package's sheet waits for its own rows, never shows those of the package opened before.
  it.each([
    { action: 'grants', op: 'service.grant.list' as const, sheet: GrantsSheet, row: (id: string) => grant({ id }) },
    { action: 'movements', op: 'service.movement.list' as const, sheet: MovementsSheet, row: (id: string) => ({ id, kind: 'consumed', at: '2026-10-10T10:00:00Z', service_name: 'Cut', uses_delta: -1, days_delta: 0 }) },
  ])('«$action» of a second package loads its own rows, never those of the first', async ({ action, op, sheet, row }) => {
    const s = await setup();
    await s.show(page(ROWS));
    const open = async (target: PackageOut) => {
      s.table().vm.$emit('action', { actionId: action, row: target });
      await flush();
    };
    const shown = () => {
      const inner = s.wrapper.findComponent(sheet).findComponent(DataTable as unknown as Component).props() as { rows: Array<{ id: string }>; loading: boolean };
      return [inner.rows.map((r) => r.id), inner.loading];
    };
    await open(ROWS[0]);
    await s.result(op, page([row('first')]), { package_id: 'p1' });
    expect(shown()).toEqual([['first'], false]);
    s.wrapper.findComponent(sheet).vm.$emit('update:open', false);
    await flush();
    await open(ROWS[1]);
    expect(shown()).toEqual([[], true]);
    await s.result(op, page([row('second')]), { package_id: 'p2' });
    expect(shown()).toEqual([['second'], false]);
  });

  // hub#1147: a package of one line says «its line», one of several «its 2 lines», never «line(s)».
  it.each([
    { locale: 'en' as const, count: 1, opening: 'Bono 5 cortes — the package and its line leave the catalogue' },
    { locale: 'en' as const, count: 2, opening: 'Bono 5 cortes — the package and its 2 lines leave the catalogue' },
    { locale: 'es' as const, count: 1, opening: 'Bono 5 cortes — el paquete y su línea salen del catálogo' },
    { locale: 'es' as const, count: 2, opening: 'Bono 5 cortes — el paquete y sus 2 líneas salen del catálogo' },
  ])('«Delete» of a package of $count line ($locale): «$opening…»', async ({ locale, count, opening }) => {
    const s = await setup({ locale });
    const row = pkg({ item_count: count });
    await s.show(page([row]));
    s.table().vm.$emit('action', { actionId: 'delete', row });
    await flush();
    expect(s.wrapper.findComponent(ConfirmDialog).props('message')).toMatch(new RegExp(`^${opening}`));
  });

  it('deletes after its confirmation, saying what happens to the vouchers sold', async () => {
    const s = await setup();
    const dialog = await askToDelete(s, page(ROWS), ROWS[0]);
    expect([dialog.props('title'), dialog.props('message')]).toEqual([
      'Delete package',
      'Bono 5 cortes — the package and its line leave the catalogue and can no longer be sold; vouchers already sold can still be spent, and you find them filtering Status by Deleted.',
    ]);
    expect(await confirmDeletion(s, dialog, 'p1')).toEqual([{ method: 'POST', path: '/api/service/packages/delete', query: {}, body: { id: 'p1' } }]);
  });

  it('«Vouchers with no customer» opens its sheet, for whoever may see them', async () => {
    const s = await setup();
    await click(s.inDoc('service-packages-orphans-open'));
    expect(s.wrapper.findComponent(OrphansSheet).props('open')).toBe(true);
  });

  it('«Vouchers with no customer» is out of the page while closed, and leaves only once its sheet has closed', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(OrphansSheet).exists()).toBe(false);
    await click(s.inDoc('service-packages-orphans-open'));
    await expectClosedBeforeLeaving(s.wrapper, OrphansSheet, () => click(s.inDoc('service-orphans-close')));
  });

  it('a manager edits and sees the orphans but does not delete; an employee only looks', async () => {
    const manager = await setup({ session: MANAGER });
    await manager.show(page(ROWS));
    expect(manager.actions()).toEqual(['edit', 'movements', 'grants']);
    expect(manager.inDoc('service-packages-orphans-open')).not.toBeNull();
    const employee = await setup({ session: EMPLOYEE });
    await employee.show(page(ROWS));
    expect([employee.prop('addable'), employee.prop('rowClickable'), employee.actions()]).toEqual([false, false, ['movements', 'grants']]);
    expect(employee.inDoc('service-packages-orphans-open')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect([s.prop('searchPlaceholder'), s.cells(1)[4]]).toEqual(['Buscar paquete…', 'Archivado']);
    expect(s.inDoc('service-packages-orphans-open')?.textContent).toContain('Bonos sin cliente');
  });
});

describe('PackagesPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});
