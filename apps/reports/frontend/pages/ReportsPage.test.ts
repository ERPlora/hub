import { EmptyState, InlineFeedback } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { formatMoment } from '../../../../base/frontend/lib/home-dates';
import { errorFrame, flush, ionValue, mountReports, MANAGER, VIEWER } from '../__tests__/mount-reports';
import { EMPTY_PAGE, PAGE, SOURCES } from '../__tests__/fixtures';
import ReportCard from '../components/ReportCard.vue';
import ReportsPage from './ReportsPage.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(async () => true) }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

async function setup(options: Parameters<typeof mountReports>[1] = {}) {
  const m = await mountReports(ReportsPage, options);
  const stream = await m.live();
  return { ...m, stream };
}

async function withCard(options: Parameters<typeof mountReports>[1] = {}) {
  const m = await setup(options);
  await m.result(m.stream, 'reports.report.list', PAGE);
  return m;
}

describe('ReportsPage', () => {
  it('follows the saved reports and shows their entity cards with author and calculation time', async () => {
    const m = await setup();
    expect(m.wrapper.getComponent(AppPage).props('title')).toBe('Reports');
    expect(m.params('reports.report.list')).toEqual([{ limit: 50, offset: 0 }]);
    expect(m.find('reports-loading').exists()).toBe(true);
    await m.result(m.stream, 'reports.report.list', PAGE);
    const card = m.wrapper.get('[data-report-id="r1"]');
    expect(card.text()).toContain('November review');
    expect(card.text()).toContain('2 blocks');
    expect(card.text()).toContain('Ana');
    expect(card.text()).toContain(formatMoment(PAGE.rows[0].calculated_at!, 'en')!.text);
    expect(m.find('reports-loading').exists()).toBe(false);
  });

  it('says only the time of a calculation made today, and the date of an earlier one', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-05T12:00:00Z') });
    try {
      const m = await setup();
      const card = () => m.wrapper.get('[data-report-id="r1"]').text();
      await m.result(m.stream, 'reports.report.list', { ...PAGE, rows: [{ ...PAGE.rows[0], calculated_at: '2026-12-05T11:59:00Z' }] });
      expect(card()).toMatch(/Calculated \d{1,2}:\d{2}\s?[AP]M/);
      expect(card()).not.toContain('Dec');
      await m.result(m.stream, 'reports.report.list', { ...PAGE, rows: [{ ...PAGE.rows[0], calculated_at: '2026-12-03T12:00:00Z' }] });
      expect(card()).toContain('Calculated Dec 3');
      expect(card()).not.toContain('2026');
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens a report from its card', async () => {
    const m = await withCard();
    await m.wrapper.get('[data-testid="report-open-r1"]').trigger('click');
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/reports/reports/r1');
  });

  it('searches by title on the server and distinguishes no results from no reports', async () => {
    const m = await withCard();
    await ionValue(m.find('reports-search').element, ' november ', 'ionInput');
    await flush();
    expect(m.params('reports.report.list').at(-1)).toMatchObject({ search: 'november', offset: 0 });
    await m.result(m.net.lastStream(), 'reports.report.list', EMPTY_PAGE, 1, { search: 'november', limit: 50, offset: 0 });
    expect(m.wrapper.getComponent(EmptyState).props('heading')).toBe('No results');
    await ionValue(m.find('reports-search').element, '', 'ionInput');
    await m.result(m.net.lastStream(), 'reports.report.list', EMPTY_PAGE, 1, { limit: 50, offset: 0 });
    expect(m.wrapper.getComponent(EmptyState).props('heading')).toBe('No reports yet');
  });

  it('offers New report only in the empty state when there are no reports', async () => {
    const m = await setup();
    await m.result(m.stream, 'reports.report.list', EMPTY_PAGE);
    expect(m.find('reports-new').exists()).toBe(false);
    expect(m.find('reports-empty-new').exists()).toBe(true);
    await m.result(m.stream, 'reports.report.list', PAGE);
    expect(m.find('reports-new').exists()).toBe(true);
    expect(m.find('reports-empty-new').exists()).toBe(false);
  });

  it('shows a load error with Retry and an inactive app without cards', async () => {
    const m = await withCard();
    const id = m.stream.subs.find((sub) => sub.op === 'reports.report.list')!.id;
    await m.setLocale('es');
    expect(m.wrapper.getComponent(AppPage).props('title')).toBe('Informes');
    m.net.lastStream().push(errorFrame(id, 'reports.down'));
    await flush();
    expect(m.wrapper.getComponent(InlineFeedback).text()).toContain('msg reports.down');
    await m.find('reports-retry').trigger('click');
    m.net.lastStream().push(errorFrame(id, 'app_inactive'));
    await flush();
    expect(m.find('reports-inactive').exists()).toBe(true);
    expect(m.wrapper.find('[data-report-id]').exists()).toBe(false);
  });

  it('asks for the data of a new report and opens the unsaved notebook it creates', async () => {
    const m = await setup();
    await m.result(m.stream, 'reports.report.list', EMPTY_PAGE);
    m.answerBy({ '/api/reports/sources': [200, { sources: SOURCES }] });
    await m.find('reports-empty-new').trigger('click');
    expect(m.find('report-source-picker').exists()).toBe(true);
    await ionValue(m.find('report-source-select').element, 'products');
    m.answerBy({ '/api/reports/reports': [201, { id: 'new-1' }] });
    await m.find('report-source-picker-submit').trigger('click');
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/reports')?.body).toEqual({ sources: [{ key: 'products', params: {} }] });
    expect(m.router.currentRoute.value.path).toBe('/reports/reports/new-1');
  });

  it('renames a report through its command', async () => {
    const m = await withCard();
    m.wrapper.getComponent(ReportCard).vm.$emit('rename', PAGE.rows[0]);
    await flush();
    (m.wrapper.vm as unknown as { renameTitle: string }).renameTitle = 'Renamed';
    await flush();
    m.answerBy({ '/api/reports/reports/rename': [200, { id: 'r1' }] });
    await m.find('report-rename-modal-submit').trigger('click');
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/reports/rename')?.body).toEqual({ id: 'r1', title: 'Renamed' });
  });

  it('duplicates a report through its command', async () => {
    const m = await withCard();
    m.answerBy({ '/api/reports/reports/duplicate': [201, { id: 'copy' }] });
    m.wrapper.getComponent(ReportCard).vm.$emit('duplicate', PAGE.rows[0]);
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/reports/duplicate')?.body).toEqual({ id: 'r1' });
  });

  it('asks before deleting a report and then deletes it', async () => {
    const m = await withCard();
    m.answerBy({ '/api/reports/reports/delete': [200, { id: 'r1' }] });
    m.wrapper.getComponent(ReportCard).vm.$emit('delete', PAGE.rows[0]);
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ tone: 'danger' }));
    expect(m.sent().find((call) => call.path === '/api/reports/reports/delete')?.body).toEqual({ id: 'r1' });
  });

  it('offers management only with its permission', async () => {
    const m = await withCard({ session: VIEWER });
    expect(m.find('reports-new').exists()).toBe(false);
    expect(m.wrapper.text()).not.toContain('Rename');
    expect(MANAGER.permissions).toContain('reports.manage');
  });
});
