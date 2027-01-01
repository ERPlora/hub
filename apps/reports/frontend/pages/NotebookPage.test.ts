import { type AssistantPageTool, AssistantMarkdown, CopyLinkButton, EmptyState } from '@erplora/ui/components';
import { AppPage, toastError, toastInfo } from '@erplora/ui/shell';
import { reactive, toValue } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { lostAnswer } from '../../../../base/frontend/__tests__/attempts';
import { business } from '../../../../base/frontend/__tests__/business';
import { widget } from '../../../../base/frontend/__tests__/home-fixtures';
import { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';
import { type Answers, flush, ionValue, mountReports } from '../__tests__/mount-reports';
import { block, report, SOURCES } from '../__tests__/fixtures';
import type { BlockRunOut } from '../../../../frontend/generated/operation-types/reports';
import NotebookComposer from '../components/NotebookComposer.vue';
import PeriodPicker from '../components/PeriodPicker.vue';
import ReportBlock from '../components/ReportBlock.vue';
import { pageCall } from '../../../../base/frontend/__tests__/page-call';
import NotebookPage from './NotebookPage.vue';

const PLAIN_CALL = pageCall({ call_id: 'c1', continuation: null });
const RUN_TOOLS = { tools: [{ name: 'run_block', description: 'Run', parameters: { type: 'object' } }] };
const offered = () => toValue(caught.source as never) as readonly AssistantPageTool[];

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
  saveExport: vi.fn<(file: { filename: string }, t: unknown) => Promise<boolean>>(async () => true),
  state: null as unknown as FakeAssistantState,
}));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  usePageAssistant: () => ({ state: mocks.state, ask: mocks.ask, retry: mocks.retry }),
  useConfirm: () => ({ confirm: mocks.confirm }),
  useAssistantPageTools: (tools: unknown) => {
    caught.source = tools;
  },
}));
const caught = vi.hoisted(() => ({ source: [] as unknown }));
vi.mock('../lib/exports', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  saveReportExport: mocks.saveExport,
}));

beforeEach(() => {
  mocks.ask.mockReset();
  mocks.ask.mockResolvedValue(undefined);
  mocks.retry.mockReset();
  mocks.confirm.mockClear();
  mocks.state = reactive({ busy: false, draft: '', files: [], usage: null, thread: { bubbles: [] } });
  vi.stubGlobal('localStorage', memoryStorage());
});
afterEach(() => vi.unstubAllGlobals());

const board = () => JSON.parse(localStorage.getItem('dashboard-hub') ?? 'null') as string[] | null;

/** The assistant's turn and the calculation of `answer` each wait until their gate is called. The Hub answers the block
 * with what the chat hears and the report's period it counted, by default the report's own. */
function holdTurn(m: Awaited<ReturnType<typeof mountReports>>, shown: ReturnType<typeof block> & Partial<BlockRunOut>) {
  const answer: BlockRunOut = { told: '{}', report_period: { period: 'this_month', period_from: null, period_to: null }, ...shown };
  const gates = { decide: () => {}, calculate: () => {} };
  mocks.ask.mockImplementationOnce(async () => {
    mocks.state.busy = true;
    await new Promise<void>((resolve) => (gates.decide = resolve));
  });
  m.answerBy({
    '/api/reports/blocks/run': async () => {
      await new Promise<void>((resolve) => (gates.calculate = resolve));
      return Response.json(answer);
    },
  });
  return gates;
}

async function setup(saved = report(), answers: Answers = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountReports(NotebookPage, {
    locale,
    props: { id: 'r1' },
    stubs: {
      IonPopover: { props: ['isOpen'], template: '<div v-if="isOpen"><slot /></div>' },
      IonLabel: { template: '<span><slot /></span>' },
    },
    answers: {
      '/api/reports/reports/detail': [200, saved],
      '/api/reports/blocks/recalculate': [200, block()],
      '/api/reports/tools': [200, { tools: [] }],
      ...answers,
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
    expect(page.props()).toMatchObject({ title: 'Reports', backHref: '/reports/reports' });
    expect(m.find('notebook-title').attributes('aria-label')).toBe('Report title');
    expect((m.find('notebook-title').element as HTMLInputElement).value).toBe('November review');
    expect(m.wrapper.findAll('[data-testid="notebook-title"]')).toHaveLength(1);
    expect(m.wrapper.text()).toContain('Sales');
    expect(m.wrapper.text()).toContain('Status: Completed');
    expect(m.wrapper.text()).not.toContain('completed');
    expect(m.wrapper.text()).toContain('This month');
    expect(m.sent().filter((call) => call.path === '/api/reports/reports/detail')).toHaveLength(1);
    expect(m.sent().filter((call) => call.path === '/api/reports/blocks/recalculate').map((call) => call.body)).toEqual([{ id: 'b1' }]);
    expect(m.params('reports.report.detail')).toEqual([]);
    expect(m.wrapper.findAllComponents(ReportBlock)).toHaveLength(1);
  });

  it("shows suggested questions for an empty notebook and asks one through the notebook's assistant", async () => {
    const m = await setup({ ...report(), saved: false, title: '', blocks: [] });
    expect(m.wrapper.getComponent(EmptyState).props('heading')).toBe('What would you like to see?');
    await m.wrapper.get('[data-testid="notebook-suggestion-0"]').trigger('click');
    expect(mocks.ask).toHaveBeenCalledWith('How much did I sell this month?');
    expect(m.sent().filter((call) => call.path === '/api/reports/blocks/run')).toEqual([]);
  });

  it('heads a notebook opened from a list with its data, its filters as the list showed them and its days', async () => {
    const m = await setup({
      ...report(),
      blocks: [],
      sources: [{ key: 'sales', label: 'Sales', params: { payment_method_name: 'Card' }, shown: ['Payment: Card'], dates: [] }],
      period: 'custom',
      period_from: '2026-12-01',
      period_to: '2026-12-05',
    });
    const header = m.wrapper.get('.notebook__chips').text().replace(/\s+/g, ' ');
    expect(header).toContain('Sales · Payment: Card');
    expect(m.find('notebook-period').text().replace(/\s+/g, ' ')).toBe('Dec 1 – 5, 2026');
  });

  it('names sale lines in their chip and offers their suggested question in both languages', async () => {
    const m = await setup({
      ...report(),
      blocks: [],
      sources: [{ key: 'sale_lines', label: 'Sale lines', params: {}, shown: [], dates: [] }],
    });
    expect(m.wrapper.text()).toContain('Sale lines');
    expect(m.find('notebook-suggestion-0').text()).toBe('Which products sell the most and which the least?');
    await m.setLocale('es');
    expect(m.find('notebook-suggestion-0').text()).toBe('¿Qué productos se venden más y cuáles menos?');
    expect(m.sent().some((call) => call.path === '/api/reports/sources')).toBe(false);
  });

  it('opened from «New report», heads only its period and suggests questions of all the data the person can see', async () => {
    const m = await setup({ ...report(), saved: false, title: '', blocks: [], sources: [] }, { '/api/reports/sources': [200, { sources: SOURCES }] });
    expect(m.wrapper.findAll('.notebook__chips ion-chip').map((chip) => chip.text().trim())).toEqual(['This month']);
    expect(m.wrapper.findAll('[data-testid^="notebook-suggestion-"]').map((chip) => chip.text())).toEqual([
      'How much did I sell this month?',
      'Which products sell the most and which the least?',
      'At what times do I sell most?',
    ]);
  });

  it("sends the composer text to the notebook's assistant, with one box to ask", async () => {
    const m = await setup();
    await ionValue(m.find('notebook-question').element, 'Sales by hour', 'ionInput');
    await m.wrapper.get('[data-testid="notebook-ask"]').trigger('click');
    expect(mocks.ask).toHaveBeenCalledWith('Sales by hour');
    expect(m.wrapper.findAllComponents(NotebookComposer)).toHaveLength(1);
  });

  it('keeps the box to ask in the page footer, out of the content that scrolls', async () => {
    const m = await setup();
    const footer = m.wrapper.get('ion-footer.notebook__ask');
    expect(footer.findComponent(NotebookComposer).exists()).toBe(true);
    expect(m.wrapper.get('ion-content').find('[data-testid="notebook-question"]').exists()).toBe(false);
  });

  it('paints assistant answers with the shared Markdown component and keeps the person text as written', async () => {
    mocks.state.thread.bubbles.push(
      { id: 'question', role: 'user', text: 'Total in **bold**' },
      { id: 'answer', role: 'assistant', text: 'The total is **€471.30**.' },
    );
    const m = await setup();
    const markdown = m.wrapper.getComponent(AssistantMarkdown);
    expect(markdown.props('text')).toBe('The total is **€471.30**.');
    expect(markdown.get('strong').text()).toBe('€471.30');
    const [question, answer] = m.wrapper.findAll('.notebook__bubble');
    expect(question.text()).toBe('Total in **bold**');
    expect(answer.text()).not.toContain('**');
  });

  it('never repeats the question in the answer of the assistant, while it is calculating or after it ends without words', async () => {
    const asked = 'Sales by payment method in a table';
    mocks.state.busy = true;
    mocks.state.thread.bubbles.push(
      { id: 'question', role: 'user', text: asked },
      { id: 'answer', role: 'assistant', text: '', question: asked },
    );
    const m = await setup();
    const said = () => m.wrapper.findAll('.notebook__bubble').map((bubble) => bubble.text());
    expect(said()).toEqual([asked]);
    mocks.state.busy = false;
    mocks.state.thread.bubbles[1].error = 'assistant.unavailable';
    await flush();
    expect(said()).toEqual([asked]);
  });

  it('shows the steps of a block only once its calculation has started; until then, the wait of the assistant', async () => {
    const m = await setup({ ...report(), saved: false, title: '', blocks: [] }, { '/api/reports/tools': [200, RUN_TOOLS] });
    const gates = holdTurn(m, block('b2'));
    const seen = () => [m.find('notebook-pending').exists(), m.find('notebook-writing').exists(), m.find('notebook-empty').exists()];

    await m.wrapper.get('[data-testid="notebook-suggestion-0"]').trigger('click');
    expect(seen(), 'while the assistant decides').toEqual([false, true, false]);
    expect(m.find('notebook-writing').attributes('role')).toBe('status');

    const calculation = offered()[0].run({ request: 'How much did I sell this month?', sources: [] }, new AbortController().signal, PLAIN_CALL);
    await flush();
    expect(m.find('notebook-pending').text()).toContain('Looking up your data…');
    expect(seen(), 'while the block is calculated').toEqual([true, false, false]);

    gates.calculate();
    await calculation;
    expect(m.find('notebook-pending').exists()).toBe(false);
    expect(m.find('notebook-writing').exists(), 'the wait does not come back while the assistant finishes answering').toBe(false);
    gates.decide();
    mocks.state.busy = false;
    await flush();
    expect(m.wrapper.find('[data-block-id="b2"]').exists()).toBe(true);
    expect(seen()).toEqual([false, false, false]);
  });

  it('a change keeps its block as it was, with the wait of the assistant, until its calculation starts', async () => {
    const m = await setup(report(), { '/api/reports/tools': [200, RUN_TOOLS] });
    const gates = holdTurn(m, { ...block('b1'), request: 'Sales this month by week' });
    const changed = () => m.wrapper.find('[data-block-id="b1"]');
    m.wrapper.findAllComponents(ReportBlock)[0].vm.$emit('change', { block: block('b1'), request: 'By week' });
    await flush();
    expect([changed().find('[data-testid="block-calculating"]').exists(), m.find('notebook-writing').exists()]).toEqual([false, true]);

    const calculation = offered()[0].run({ request: 'By week', sources: [] }, new AbortController().signal, PLAIN_CALL);
    await flush();
    expect([changed().find('[data-testid="block-calculating"]').exists(), m.find('notebook-writing').exists()]).toEqual([true, false]);

    gates.calculate();
    await calculation;
    expect(changed().find('[data-testid="block-calculating"]').exists()).toBe(false);
    expect(changed().text()).toContain('Sales this month by week');
    gates.decide();
    mocks.state.busy = false;
    await flush();
  });

  it("a request that named another period shows it as the report's, calculates the other blocks again and says so", async () => {
    const m = await setup(report(), { '/api/reports/tools': [200, RUN_TOOLS] });
    const lastMonth = { period: 'last_month', period_from: null, period_to: null } as const;
    const gates = holdTurn(m, { ...block('b2'), position: 2, report_period: lastMonth });
    await ionValue(m.find('notebook-question').element, 'How much did we sell last month?', 'ionInput');
    await m.wrapper.get('[data-testid="notebook-ask"]').trigger('click');
    const before = m.sent().length;
    const calculation = offered()[0].run({ request: 'Sales', sources: [], period: lastMonth }, new AbortController().signal, PLAIN_CALL);
    gates.calculate();
    await calculation;
    await flush();
    expect(m.find('notebook-period').text()).toContain('Last month');
    const again = m.sent().slice(before).filter((call) => call.path === '/api/reports/blocks/recalculate');
    expect(again.map((call) => call.body)).toEqual([{ id: 'b1' }]);
    expect(toastInfo).toHaveBeenCalledWith('The report\'s period is now “Last month”: its other blocks are calculated again.');
    gates.decide();
    mocks.state.busy = false;
    await flush();
  });

  it("the first block of a new report that named a period shows it as the report's, with nothing else to calculate again", async () => {
    const m = await setup({ ...report(), saved: false, title: '', blocks: [] }, { '/api/reports/tools': [200, RUN_TOOLS] });
    const december = { period: 'custom', period_from: '2026-12-01', period_to: '2026-12-31' } as const;
    const gates = holdTurn(m, { ...block('b2'), report_period: december });
    await m.wrapper.get('[data-testid="notebook-suggestion-0"]').trigger('click');
    const before = m.sent().length;
    const calculation = offered()[0].run({ request: 'Sales', sources: [], period: december }, new AbortController().signal, PLAIN_CALL);
    gates.calculate();
    await calculation;
    await flush();
    expect(m.find('notebook-period').text()).toMatch(/Dec 1\s–\s31, 2026/);
    expect(m.sent().slice(before).filter((call) => call.path === '/api/reports/blocks/recalculate')).toEqual([]);
    expect(toastInfo).not.toHaveBeenCalled();
    gates.decide();
    mocks.state.busy = false;
    await flush();
  });

  it('says plainly a request got no block, with the suggested questions, and «Retry» asks it again', async () => {
    const m = await setup({ ...report(), saved: false, title: '', blocks: [] });
    mocks.ask.mockImplementation(async () => {
      mocks.state.thread.bubbles.push({ id: 'a1', role: 'assistant', text: 'You sold €471.30 this month.' });
    });
    await m.wrapper.get('[data-testid="notebook-suggestion-0"]').trigger('click');
    await flush();
    expect(m.find('notebook-no-block').text()).toContain('How much did I sell this month?');
    expect(m.find('notebook-notice-suggestion-1').exists()).toBe(true);
    expect(m.find('notebook-turn-error').exists()).toBe(false);
    await m.find('notebook-turn-retry').trigger('click');
    await flush();
    expect(mocks.ask.mock.calls).toEqual([['How much did I sell this month?'], ['How much did I sell this month?']]);
    expect(mocks.retry).not.toHaveBeenCalled();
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
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/duplicate')?.body).toEqual({
      id: 'b1',
      attempt_key: expect.stringMatching(/^block-copy-[0-9a-f-]{36}$/),
    });
    first.vm.$emit('down', block('b1'));
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/move')?.body).toEqual({ id: 'b1', position: 2 });
    first.vm.$emit('delete', block('b1'));
    await flush();
    expect(mocks.confirm).toHaveBeenCalled();
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/delete')?.body).toEqual({ id: 'b1' });
  });

  it.each([
    ['en', 'We couldn’t confirm whether the block was duplicated. Duplicating it again won’t make another copy.'],
    ['es', 'No hemos podido confirmar si el bloque se duplicó. Si vuelves a duplicarlo no se hará otra copia.'],
  ] as const)('a block whose duplicate got no answer says that it could not be confirmed (%s)', async (locale, said) => {
    const m = await setup(report(), { '/api/reports/blocks/duplicate': lostAnswer }, locale);
    m.wrapper.getComponent(ReportBlock).vm.$emit('duplicate', block('b1'));
    await flush();
    expect(toastError).toHaveBeenCalledWith(said);
  });

  it("puts a saved block on this device's Home and takes it off every Home", async () => {
    localStorage.setItem('dashboard-hub', JSON.stringify(['sale.today']));
    const m = await setup();
    m.answerBy({
      '/api/reports/blocks/pin': [200, { ...block(), pinned: true }],
      '/api/reports/blocks/unpin': [200, block()],
      '/api/reports/blocks/recalculate': [200, block()],
    });
    const shown = () => m.wrapper.getComponent(ReportBlock);
    expect(shown().props('saved')).toBe(true);
    shown().vm.$emit('home', block(), true);
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/pin')?.body).toEqual({ id: 'b1' });
    expect(shown().props('block').pinned).toBe(true);
    expect(board()).toEqual(['sale.today', 'reports.block.b1']);
    shown().vm.$emit('home', { ...block(), pinned: true }, false);
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/unpin')?.body).toEqual({ id: 'b1' });
    expect(shown().props('block').pinned).toBe(false);
  });

  it("starts this device's Home from the recommended panels when it never chose its own", async () => {
    const m = await setup();
    m.answerBy({
      '/api/reports/blocks/pin': [200, { ...block(), pinned: true }],
      '/api/home/widgets': [200, { widgets: [widget('sale.today', { default: true }), widget('sale.chart'), widget('reports.block.b1')] }],
    });
    m.wrapper.getComponent(ReportBlock).vm.$emit('home', block(), true);
    await flush();
    expect(board()).toEqual(['sale.today', 'reports.block.b1']);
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

  it('exports PDF and Excel files with the report id through GET', async () => {
    const m = await setup();
    mocks.saveExport.mockClear();
    m.answerBy({
      '/api/reports/reports/pdf': [200, { filename: 'report.pdf', content_type: 'application/pdf', content_base64: '' }],
      '/api/reports/reports/excel': [200, { filename: 'report.xlsx', content_type: 'application/vnd.ms-excel', content_base64: '' }],
    });
    for (const kind of ['pdf', 'excel']) {
      await m.find('notebook-menu').trigger('click');
      await m.find(`notebook-export-${kind}`).trigger('click');
      await flush();
      const call = m.sent().filter((sent) => sent.path === `/api/reports/reports/${kind}`).at(-1);
      expect(call).toMatchObject({ method: 'GET', query: { id: 'r1' } });
    }
    expect(mocks.saveExport.mock.calls.map(([file]) => file.filename)).toEqual(['report.pdf', 'report.xlsx']);
  });

  it('asks for a change against the selected block', async () => {
    const m = await setup();
    m.wrapper.getComponent(ReportBlock).vm.$emit('change', { block: block(), request: 'Group by week' });
    await flush();
    expect(mocks.ask).toHaveBeenCalledWith('Group by week');
  });

  it('a saved report carries «Copy link» in the bar, at its own address; a notebook not saved yet, only its own person’s, does not', async () => {
    const saved = await setup();
    expect(saved.wrapper.getComponent(AppPage).findComponent(CopyLinkButton).attributes('data-testid')).toBe('notebook-copy-link');
    const draft = await setup({ ...report(), saved: false });
    expect(draft.wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
  });
});
