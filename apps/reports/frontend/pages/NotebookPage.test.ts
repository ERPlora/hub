import { EmptyState } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { reactive } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { business } from '../../../../base/frontend/__tests__/business';
import { flush, ionValue, mountReports } from '../__tests__/mount-reports';
import { block, report } from '../__tests__/fixtures';
import NotebookComposer from '../components/NotebookComposer.vue';
import PeriodPicker from '../components/PeriodPicker.vue';
import ReportBlock from '../components/ReportBlock.vue';
import NotebookPage from './NotebookPage.vue';

interface FakeAssistantState {
  busy: boolean;
  draft: string;
  files: unknown[];
  usage: null;
  thread: { bubbles: { id: string; role: string; text: string; question?: string; error?: string }[] };
}

const mocks = vi.hoisted(() => ({
  ask: vi.fn(),
  retry: vi.fn(),
  confirm: vi.fn(async () => true),
  state: null as unknown as FakeAssistantState,
}));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  useAssistant: () => ({ state: mocks.state, ask: mocks.ask, retry: mocks.retry }),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));

beforeEach(() => {
  mocks.ask.mockReset();
  mocks.ask.mockResolvedValue(undefined);
  mocks.retry.mockReset();
  mocks.confirm.mockClear();
  mocks.state = reactive({ busy: false, draft: '', files: [], usage: null, thread: { bubbles: [] } });
});

async function setup(saved = report()) {
  const m = await mountReports(NotebookPage, {
    props: { id: 'r1' },
    stubs: { IonLabel: { template: '<span><slot /></span>' } },
    answers: {
      '/api/reports/reports/detail': [200, saved],
      '/api/reports/blocks/recalculate': [200, block()],
      '/api/reports/tools': [200, { tools: [] }],
    },
  });
  const stream = await m.live();
  await m.result(stream, 'base.business.get', business());
  await flush();
  return m;
}

describe('NotebookPage', () => {
  it('reads the report once, shows its title, sources and period, and recalculates each block', async () => {
    const m = await setup();
    const page = m.wrapper.getComponent(AppPage);
    expect(page.props()).toMatchObject({ title: 'November review', backHref: '/reports/reports' });
    expect(m.find('notebook-title').attributes('aria-label')).toBe('Report title');
    expect(m.wrapper.text()).toContain('Sales');
    expect(m.wrapper.text()).toContain('completed');
    expect(m.wrapper.text()).toContain('This month');
    expect(m.sent().filter((call) => call.path === '/api/reports/reports/detail')).toHaveLength(1);
    expect(m.sent().filter((call) => call.path === '/api/reports/blocks/recalculate').map((call) => call.body)).toEqual([{ id: 'b1' }]);
    expect(m.params('reports.report.detail')).toEqual([]);
    expect(m.wrapper.findAllComponents(ReportBlock)).toHaveLength(1);
  });

  it('shows suggested questions for an empty notebook and asks one through the shared assistant', async () => {
    const m = await setup({ ...report(), saved: false, title: '', blocks: [] });
    expect(m.wrapper.getComponent(EmptyState).props('heading')).toBe('What would you like to see?');
    await m.wrapper.get('[data-testid="notebook-suggestion-0"]').trigger('click');
    expect(mocks.ask).toHaveBeenCalledWith('How much did I sell this month?');
    expect(m.sent().filter((call) => call.path === '/api/reports/blocks/run')).toEqual([]);
  });

  it('sends the composer text to the same assistant without a second chat', async () => {
    const m = await setup();
    await ionValue(m.find('notebook-question').element, 'Sales by hour', 'ionInput');
    await m.wrapper.get('[data-testid="notebook-ask"]').trigger('click');
    expect(mocks.ask).toHaveBeenCalledWith('Sales by hour');
    expect(m.wrapper.findAllComponents(NotebookComposer)).toHaveLength(1);
  });

  it('shows a calculating block while its assistant turn is running', async () => {
    const m = await setup({ ...report(), saved: false, title: '', blocks: [] });
    let finish: () => void = () => {};
    mocks.ask.mockImplementationOnce(() => {
      mocks.state.busy = true;
      return new Promise<void>((resolve) => (finish = resolve));
    });
    await m.wrapper.get('[data-testid="notebook-suggestion-0"]').trigger('click');
    expect(m.find('notebook-pending').text()).toContain('Calculating');
    finish();
    mocks.state.busy = false;
    await flush();
    expect(m.find('notebook-pending').exists()).toBe(false);
  });

  it('saves an unsaved report with its first request as the proposed title', async () => {
    const m = await setup({ ...report(), saved: false, title: '' });
    await m.find('notebook-save').trigger('click');
    expect(m.find('notebook-save-modal').exists()).toBe(true);
    m.answerBy({ '/api/reports/reports/save': [200, { ...report(), title: 'Sales this month', saved: true }] });
    await m.find('notebook-save-modal-submit').trigger('click');
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/reports/save')?.body).toEqual({ id: 'r1', title: 'Sales this month' });
  });

  it('changes the period through its command and recalculates', async () => {
    const m = await setup();
    await m.find('notebook-period').trigger('click');
    m.answerBy({
      '/api/reports/reports/period': [200, { ...report(), period: 'last_7_days' }],
      '/api/reports/blocks/recalculate': [200, block()],
    });
    m.wrapper.getComponent(PeriodPicker).vm.$emit('submit', { period: 'last_7_days', period_from: null, period_to: null });
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/reports/period')?.body).toEqual({ id: 'r1', period: 'last_7_days', period_from: null, period_to: null });
  });

  it('uses block commands for chart, duplicate, move and confirmed delete', async () => {
    const m = await setup({ ...report(), blocks: [block('b1'), { ...block('b2'), position: 2 }] });
    m.answerBy({
      '/api/reports/blocks/chart': [200, { ...block('b1'), chart: 'bar' }],
      '/api/reports/blocks/duplicate': [201, { ...block('copy'), position: 2 }],
      '/api/reports/blocks/move': [200, { ...block('b1'), position: 2 }],
      '/api/reports/blocks/delete': [200, { id: 'b1' }],
      '/api/reports/blocks/recalculate': [200, block()],
    });
    const first = m.wrapper.findAllComponents(ReportBlock)[0];
    first.vm.$emit('chart', block('b1'), 'bar');
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/chart')?.body).toEqual({ id: 'b1', chart: 'bar' });
    first.vm.$emit('duplicate', block('b1'));
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/duplicate')?.body).toEqual({ id: 'b1' });
    first.vm.$emit('down', block('b1'));
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/move')?.body).toEqual({ id: 'b1', position: 2 });
    first.vm.$emit('delete', block('b1'));
    await flush();
    expect(mocks.confirm).toHaveBeenCalled();
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/delete')?.body).toEqual({ id: 'b1' });
  });

  it('keeps a recalculation refusal beside its block with Retry', async () => {
    const m = await setup();
    m.answerBy({ '/api/reports/blocks/recalculate': [503, { error: { code: 'busy', message: 'Busy now' } }] });
    m.wrapper.getComponent(ReportBlock).vm.$emit('recalculate', block());
    await flush();
    expect(m.find('notebook-block-error-b1').text()).toContain('Busy now');
    m.answerBy({ '/api/reports/blocks/recalculate': [200, block()] });
    await m.find('notebook-block-retry-b1').trigger('click');
    await flush();
    expect(m.find('notebook-block-error-b1').exists()).toBe(false);
  });

  it('asks for a change against the selected block', async () => {
    const m = await setup();
    m.wrapper.getComponent(ReportBlock).vm.$emit('change', { block: block(), request: 'Group by week' });
    await flush();
    expect(mocks.ask).toHaveBeenCalledWith('Group by week');
  });
});
