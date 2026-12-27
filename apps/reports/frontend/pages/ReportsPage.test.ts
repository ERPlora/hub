// Reports (REPORTS-F07): the saved reports in a server-side table — Report, Changed, Saved by, Blocks and Calculated —,
// the most recently changed first, a page at a time, searched by title and sortable by title or change. A row opens
// its notebook; Rename, Duplicate and Delete are its actions for whoever manages; «+» starts a new report.
import { DataTable, EmptyState, InlineFeedback } from '@erplora/ui/components';
import { AppPage, toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, offeredRowActions, openRow, pressRowAction, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { attemptKeys, lastOfIsAnotherAttempt, lostAnswer } from '../../../../base/frontend/__tests__/attempts';
import { business } from '../../../../base/frontend/__tests__/business';
import { formatMoment } from '../../../../base/frontend/lib/home-dates';
import { layOutPhone } from '../../../../frontend/testing/table-box';
import { errorFrame, flush, mountReports, MANAGER, VIEWER } from '../__tests__/mount-reports';
import { EMPTY_PAGE, PAGE, reportRow } from '../__tests__/fixtures';
import ReportsPage from './ReportsPage.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(async () => true) }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

const FIRST = { sort: '-updated_at', limit: 50, offset: 0 };

async function setup(options: Parameters<typeof mountReports>[1] = {}) {
  const m = await mountReports(ReportsPage, options);
  const stream = await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  return { ...m, stream, table, prop };
}

async function withRow(options: Parameters<typeof mountReports>[1] = {}) {
  const m = await setup(options);
  await m.result(m.stream, 'reports.report.list', PAGE);
  return m;
}

describe('ReportsPage', () => {
  it('lists the saved reports from the server, the most recently changed first, a page at a time', async () => {
    const m = await setup();
    expect(m.wrapper.getComponent(AppPage).props('title')).toBe('Reports');
    expect(m.params('reports.report.list')).toEqual([FIRST]);
    expect(m.prop('loading')).toBe(true);
    await m.result(m.stream, 'reports.report.list', { ...PAGE, total: 120 });
    expect([m.prop('serverSide'), m.prop('total'), m.prop('loading')]).toEqual([true, 120, false]);
    m.table().vm.$emit('pageChange', 1);
    await flush();
    expect(m.params('reports.report.list')).toEqual([{ ...FIRST, offset: 50 }]);
  });

  it('paints each report with when it changed, who saved it, its blocks and when its reader calculated it', async () => {
    const m = await withRow();
    expect(m.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Report', 'Changed', 'Saved by', 'Blocks', 'Calculated']);
    const row = PAGE.rows[0];
    expect(rowCells(m.wrapper, 'r1')).toEqual([
      'November review',
      formatMoment(row.updated_at, 'en', { timeZone: undefined })!.text,
      'Ana',
      '2',
      formatMoment(row.calculated_at!, 'en', { timeZone: undefined })!.text,
    ]);
    await m.result(m.stream, 'reports.report.list', { ...PAGE, rows: [{ ...reportRow(), calculated_at: null }] }, 2);
    expect(rowCells(m.wrapper, 'r1')[4]).toBe('Not calculated yet');
  });

  it.each([
    ['Europe/Madrid', /^6:25\sAM$/],
    ['America/Los_Angeles', /^Yesterday 9:25\sPM$/],
  ])('says when a report changed and was calculated on the clock of a business in %s, whatever the device’s', async (timezone, said) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-25T10:00:00Z') });
    try {
      const m = await setup({ business: business({ timezone }) });
      const at = '2026-12-25T05:25:00Z';
      await m.result(m.stream, 'reports.report.list', { ...PAGE, rows: [{ ...PAGE.rows[0], updated_at: at, calculated_at: at }] });
      const cells = rowCells(m.wrapper, 'r1');
      expect([cells[1], cells[4]]).toEqual([expect.stringMatching(said), expect.stringMatching(said)]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('says only the time of a calculation made today, and the date of an earlier one', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-05T12:00:00Z') });
    try {
      const m = await setup();
      const calculated = () => rowCells(m.wrapper, 'r1')[4];
      await m.result(m.stream, 'reports.report.list', { ...PAGE, rows: [{ ...PAGE.rows[0], calculated_at: '2026-12-05T11:59:00Z' }] });
      expect(calculated()).toMatch(/^\d{1,2}:\d{2}\s?[AP]M$/);
      await m.result(m.stream, 'reports.report.list', { ...PAGE, rows: [{ ...PAGE.rows[0], calculated_at: '2026-12-03T12:00:00Z' }] }, 2);
      expect(calculated()).toContain('Dec 3');
      expect(calculated()).not.toContain('2026');
    } finally {
      vi.useRealTimers();
    }
  });

  it('on a phone, each report with when it changed; the rest waits under the row', async () => {
    layOutPhone();
    const m = await withRow();
    expect(columnHeaders(m.wrapper)).toEqual(['Report', 'Changed']);
    expect(await openRow(m.wrapper, 'r1')).toMatchObject({ 'Saved by': 'Ana', Blocks: '2' });
  });

  it('sorts on the server by the title or by when it changed, from the first page', async () => {
    const m = await withRow();
    expect(m.prop<Array<{ key: string; sortable?: boolean }>>('columns').filter((c) => c.sortable).map((c) => c.key)).toEqual([
      'title',
      'updated_at',
    ]);
    expect([m.prop('sort'), m.prop('sortDir')]).toEqual(['updated_at', 'desc']);
    m.table().vm.$emit('pageChange', 1);
    m.table().vm.$emit('sortChange', { sort: 'title', dir: 'asc' });
    await flush();
    expect(m.params('reports.report.list')).toEqual([{ ...FIRST, sort: 'title' }]);
  });

  it('opens a report from its row', async () => {
    const m = await withRow();
    expect(m.prop('rowClickable')).toBe(true);
    m.table().vm.$emit('rowClick', PAGE.rows[0]);
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/reports/reports/r1');
  });

  it('searches by title on the server and distinguishes no results from no reports', async () => {
    const m = await withRow();
    expect(m.prop('searchPlaceholder')).toBe('Search reports…');
    m.table().vm.$emit('update:search', ' november ');
    await flush();
    expect(m.params('reports.report.list').at(-1)).toMatchObject({ search: 'november', offset: 0 });
    await m.result(m.net.lastStream(), 'reports.report.list', EMPTY_PAGE, 1, { ...FIRST, search: 'november' });
    expect(m.wrapper.getComponent(EmptyState).props('heading')).toBe('No results');
    m.table().vm.$emit('update:search', '');
    await flush();
    await m.result(m.net.lastStream(), 'reports.report.list', EMPTY_PAGE, 1, FIRST);
    expect(m.wrapper.getComponent(EmptyState).props('heading')).toBe('No reports yet');
  });

  it('offers New report as the table’s «+», and only in the empty state when there are no reports', async () => {
    const m = await setup();
    await m.result(m.stream, 'reports.report.list', EMPTY_PAGE);
    expect(m.prop('hideToolbarWhenEmpty')).toBe(true);
    expect(m.find('reports-empty-new').exists()).toBe(true);
    await m.result(m.stream, 'reports.report.list', PAGE, 2);
    expect([m.prop('addable'), m.prop<{ add: string }>('labels').add]).toEqual([true, 'New report']);
    expect(m.find('reports-empty-new').exists()).toBe(false);
  });

  it('shows a load error with Retry and an inactive app without the table', async () => {
    const m = await withRow();
    const id = m.stream.subs.find((sub) => sub.op === 'reports.report.list')!.id;
    await m.setLocale('es');
    expect(m.wrapper.getComponent(AppPage).props('title')).toBe('Informes');
    m.net.lastStream().push(errorFrame(id, 'reports.down'));
    await flush();
    const box = m.wrapper.find('.data-table__error');
    expect(box.text().startsWith('No se han podido cargar los informes.')).toBe(true);
    expect(box.find('.data-table__error-reason').text()).toBe('msg reports.down');
    await m.find('reports-list-retry').trigger('click');
    m.net.lastStream().push(errorFrame(id, 'app_inactive'));
    await flush();
    expect(m.find('reports-inactive').exists()).toBe(true);
    expect(m.wrapper.getComponent(InlineFeedback).text()).toContain('msg app_inactive');
    expect(m.table().exists()).toBe(false);
  });

  it('opens the empty notebook of a new report at once, with no data to choose first', async () => {
    const m = await setup();
    await m.result(m.stream, 'reports.report.list', EMPTY_PAGE);
    m.answerBy({ '/api/reports/reports': [201, { id: 'new-1' }] });
    await m.find('reports-empty-new').trigger('click');
    await flush();
    expect(m.sent().filter((call) => call.path === '/api/reports/reports').map((call) => call.body)).toEqual([{}]);
    expect(m.sent().some((call) => call.path === '/api/reports/sources')).toBe(false);
    expect(m.wrapper.find('[data-testid="report-source-picker"]').exists()).toBe(false);
    expect(m.router.currentRoute.value.path).toBe('/reports/reports/new-1');
  });

  it('the table’s «+» opens the empty notebook of a new report too', async () => {
    const m = await withRow();
    m.answerBy({ '/api/reports/reports': [201, { id: 'new-2' }] });
    m.table().vm.$emit('add');
    await flush();
    expect(m.sent().filter((call) => call.path === '/api/reports/reports').map((call) => call.body)).toEqual([{}]);
    expect(m.router.currentRoute.value.path).toBe('/reports/reports/new-2');
  });

  it('says why a new report could not be opened and stays on the list', async () => {
    const m = await setup();
    await m.result(m.stream, 'reports.report.list', EMPTY_PAGE);
    m.answerBy({ '/api/reports/reports': [403, { error: { code: 'permission_denied', message: 'No permission' } }] });
    await m.find('reports-empty-new').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith('The action could not be completed: No permission');
    expect(m.router.currentRoute.value.path).toBe('/reports/reports');
  });

  it('offers Rename, Duplicate and Delete as icons named for the report', async () => {
    const m = await withRow();
    expect(offeredRowActions(m.wrapper, 'r1')).toEqual(['rename', 'duplicate', 'delete']);
    expect(m.prop<Array<{ id: string; label: string; icon?: string }>>('actions').map((a) => [a.id, a.label, Boolean(a.icon)])).toEqual([
      ['rename', 'Rename', true],
      ['duplicate', 'Duplicate', true],
      ['delete', 'Delete', true],
    ]);
  });

  it('renames a report through its command', async () => {
    const m = await withRow();
    await pressRowAction(m.wrapper, 'r1', 'rename');
    await flush();
    (m.wrapper.vm as unknown as { renameTitle: string }).renameTitle = 'Renamed';
    await flush();
    m.answerBy({ '/api/reports/reports/rename': [200, { id: 'r1' }] });
    await m.find('report-rename-modal-submit').trigger('click');
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/reports/rename')?.body).toEqual({ id: 'r1', title: 'Renamed' });
  });

  it('duplicates a report through its command', async () => {
    const m = await withRow();
    m.answerBy({ '/api/reports/reports/duplicate': [201, { id: 'copy' }] });
    await pressRowAction(m.wrapper, 'r1', 'duplicate');
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/reports/duplicate')?.body).toEqual({
      id: 'r1',
      attempt_key: expect.stringMatching(/^report-copy-[0-9a-f-]{36}$/),
    });
  });

  it.each([
    ['en', 'We couldn’t confirm whether the report was duplicated. Duplicating it again won’t make another copy.'],
    ['es', 'No hemos podido confirmar si el informe se duplicó. Si vuelves a duplicarlo no se hará otra copia.'],
  ] as const)('a copy whose answer was lost says so, and duplicating the same report again is the same attempt (%s)', async (locale, said) => {
    const m = await withRow({ locale });
    m.answerBy({ '/api/reports/reports/duplicate': lostAnswer });
    await pressRowAction(m.wrapper, 'r1', 'duplicate');
    await flush();
    expect(toastError).toHaveBeenCalledWith(said);
    m.answerBy({ '/api/reports/reports/duplicate': [201, { id: 'copy' }] });
    for (let press = 0; press < 2; press += 1) {
      await pressRowAction(m.wrapper, 'r1', 'duplicate');
      await flush();
    }
    expect(toastSuccess).toHaveBeenCalledTimes(2);
    lastOfIsAnotherAttempt(3, attemptKeys(m.sent(), '/api/reports/reports/duplicate'), /^report-copy-[0-9a-f-]{36}$/);
  });

  it('asks before deleting a report and then deletes it', async () => {
    const m = await withRow();
    m.answerBy({ '/api/reports/reports/delete': [200, { id: 'r1' }] });
    await pressRowAction(m.wrapper, 'r1', 'delete');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ tone: 'danger' }));
    expect(m.sent().find((call) => call.path === '/api/reports/reports/delete')?.body).toEqual({ id: 'r1' });
  });

  it('offers management only with its permission', async () => {
    const m = await withRow({ session: VIEWER });
    expect([m.prop('addable'), m.prop('actions')]).toEqual([false, []]);
    expect(m.prop('rowClickable')).toBe(true);
    expect(MANAGER.permissions).toContain('reports.manage');
  });

  it('speaks Spanish', async () => {
    const m = await withRow({ locale: 'es' });
    expect(m.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Informe', 'Cambiado', 'Guardado por', 'Bloques', 'Calculado']);
    expect(m.prop<Array<{ label: string }>>('actions').map((a) => a.label)).toEqual(['Renombrar', 'Duplicar', 'Eliminar']);
  });
});
