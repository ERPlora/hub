// «History» (WORKBOOK FLOW-F16): what the automation did, the newest first and live, the ones that
// stopped by an error on top; each run says how it ended and when, opens to its steps in words, says
// why it failed and what to do, and its reference is copied for support. «See more» goes back further.
import { describe, expect, it, vi } from 'vitest';

import type { CatalogOut } from '../operations/catalog';
import type { Step } from '../operations/document';
import type { RunOut } from '../operations/runs';
import { catalogNames, internalCodesIn, screenText } from '../__tests__/internal-codes';
import { click, errorFrame, mountFlow, settle, whatsappReceived } from '../__tests__/mount-flow';
import HistoryPanel from './HistoryPanel.vue';

const toastSuccess = vi.hoisted(() => vi.fn<(message: string) => Promise<void>>(async () => undefined));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({ ...(await importOriginal<typeof import('@erplora/ui/shell')>()), toastSuccess }));
const confirm = vi.hoisted(() => vi.fn<(options: unknown) => Promise<boolean>>());
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm }),
}));

const OP = 'flow.run.list';
const CATALOG = { events: [], actions: [{ name: 'task.task.create', kind: 'command', app: 'task', app_name: 'Tasks', description: '', fields: [], outputs: [] }] } as unknown as CatalogOut;
const STEPS: Step[] = [{ id: 's1', kind: 'command', operation: 'task.task.create', params: {} }];

const run = (id: string, over: Partial<RunOut> = {}): RunOut => ({
  id,
  flow_id: 'f1',
  flow_version: 1,
  status: 'succeeded',
  trigger_kind: 'event',
  event_name: 'customer.customer.created',
  input: {},
  step_index: 1,
  steps_total: 1,
  steps: STEPS,
  log: [{ step: 's1', kind: 'command', operation: 'task.task.create', outcome: 'done', at: '2026-10-15T10:00:00+02:00' }],
  error_code: '',
  error_message: '',
  resume_at: null,
  started_at: '2026-10-15T10:00:00+02:00',
  finished_at: '2026-10-15T10:00:00+02:00',
  started_by: 'system',
  resumable: false,
  ...over,
});

const NOT_ALLOWED = 'It tried to do something you have not allowed it to do (“Create a task”).';
const ADVICE = 'Open Permissions and allow what it needs.';
const FAILED = run('r2', {
  status: 'failed',
  error_code: 'flow.not_allowed',
  error_message: NOT_ALLOWED,
  log: [{ step: 's1', kind: 'command', operation: 'task.task.create', outcome: 'failed', at: '2026-10-15T11:00:00+02:00', error: { code: 'flow.not_allowed', message: NOT_ALLOWED } }],
});

async function setup(rows: RunOut[], failed = 0, total = rows.length) {
  const m = await mountFlow(HistoryPanel, { props: { flowId: 'f1', catalog: CATALOG } });
  await m.live();
  await m.result(OP, { rows, total, limit: 20, offset: 0, failed });
  return m;
}

/** The owner presses «Resume» on the run stopped by an error (`r2`) and says yes; the server answers `answer`. */
async function resumeAnswered(answer: [number, unknown]) {
  confirm.mockResolvedValue(true);
  const m = await setup([{ ...FAILED, resumable: true }], 1);
  m.answerBy({ '/api/flow/runs/retry': answer });
  await click(m.find('flow-run-retry-r2').element);
  await settle();
  return m;
}

describe('HistoryPanel', () => {
  it('says «Loading…» as a status until the first runs are in, with the one LoadingNote of flow (hub#969)', async () => {
    const m = await mountFlow(HistoryPanel, { props: { flowId: 'f1', catalog: CATALOG } });
    await m.live();
    expect(m.find('flow-history-loading').text()).toBe('Loading…');
    expect(m.find('flow-history-loading').attributes('role')).toBe('status');
    await m.result(OP, { rows: [], total: 0, limit: 20, offset: 0, failed: 0 });
    expect(m.find('flow-history-loading').exists()).toBe(false);
  });

  it('follows the runs of the automation, twenty at a time', async () => {
    const m = await setup([]);
    expect(m.params(OP)).toEqual([{ flow_id: 'f1', limit: 20, offset: 0 }]);
    expect(m.find('flow-history-empty').text()).toBe('It has not run yet.');
  });

  it('a history that could not be read says the screen\'s sentence when the server did not word it', async () => {
    const m = await mountFlow(HistoryPanel, { props: { flowId: 'f1', catalog: CATALOG } });
    const call = await m.live();
    call.push(errorFrame(m.subId(OP, { flow_id: 'f1' }), 'internal_error'));
    await settle();
    expect(m.find('flow-history-error').text()).toContain('It could not be read right now. Try again in a moment.');
    expect(m.find('flow-history-error').text()).not.toContain('msg internal_error');
  });

  it('a refusal the server worded is shown as it came', async () => {
    const m = await mountFlow(HistoryPanel, { props: { flowId: 'f1', catalog: CATALOG } });
    const call = await m.live();
    call.push(errorFrame(m.subId(OP, { flow_id: 'f1' }), 'permission_denied'));
    await settle();
    expect(m.find('flow-history-error').text()).toContain('msg permission_denied');
  });

  it('puts the ones that stopped by an error on top, with how many', async () => {
    const m = await setup([run('r1'), FAILED], 1);
    expect(m.find('flow-history-attention').text()).toContain('Needs somebody');
    expect(m.find('flow-history-attention').text()).toContain('1 run stopped by a problem');
    const ids = m.wrapper.findAll('[data-testid^="flow-run-r"]').filter((el) => /^flow-run-r\d$/.test(el.attributes('data-testid') ?? '')).map((el) => el.attributes('data-testid'));
    expect(ids).toEqual(['flow-run-r2', 'flow-run-r1']);
  });

  it('says several stopped runs in the plural', async () => {
    const m = await setup([run('r1'), FAILED], 2);
    expect(m.find('flow-history-attention').text()).toContain('2 runs stopped by a problem');
  });

  it('a run says how it ended, why it failed and what to do', async () => {
    const m = await setup([FAILED], 1);
    const failed = m.find('flow-run-r2');
    expect(failed.text()).toContain('Stopped by an error');
    expect(m.find('flow-run-trouble-r2').text()).toContain(NOT_ALLOWED);
    expect(m.find('flow-run-trouble-r2').text()).toContain(ADVICE);
  });

  it('a run resumed and stopped again by a missing permission says what to do once, with its steps open', async () => {
    const failedAgain = { step: 's1', kind: 'command', operation: 'task.task.create', outcome: 'failed', at: '2026-10-15T12:00:00+02:00', error: { code: 'flow.not_allowed', message: NOT_ALLOWED } } as const;
    const resumed = { step: 's1', kind: 'command', operation: 'task.task.create', outcome: 'resumed', at: '2026-10-15T12:00:00+02:00', by: 'ana' } as const;
    const m = await setup([{ ...FAILED, log: [...FAILED.log, resumed, failedAgain] }], 1);
    await click(m.find('flow-run-toggle-r2').element);
    expect(m.find('flow-run-steps-r2').text()).toContain(`Create a task: ${NOT_ALLOWED}`);
    expect(m.find('flow-run-r2').text().split(ADVICE)).toHaveLength(2);
  });

  it('opens to its steps in words', async () => {
    const m = await setup([run('r1')]);
    expect(m.find('flow-run-steps-r1').exists()).toBe(false);
    const toggle = m.find('flow-run-toggle-r1');
    expect([toggle.text(), toggle.attributes('aria-label'), toggle.attributes('title')]).toEqual(['', 'Show its steps', 'Show its steps']);
    await click(toggle.element);
    expect(m.find('flow-run-steps-r1').text()).toContain('Did: Create a task');
  });

  // hub#3348 (FLOW-F10, F16): a run that a condition on a WhatsApp message's direction stopped says the value by the
  // words the app of the event that started it gives, never as the app keeps it («inbound»).
  it('says a value the run’s event lists by its words', async () => {
    const received = whatsappReceived().name;
    const catalog = { ...CATALOG, events: [whatsappReceived()] } as unknown as CatalogOut;
    const stopped = run('r5', {
      status: 'stopped',
      event_name: received,
      steps: [{ id: 's1', kind: 'condition', when: { 'input.direction': { eq: 'inbound' } } }],
      log: [{ step: 's1', kind: 'condition', outcome: 'stopped', at: '2026-10-15T10:00:00+02:00', failed: [{ path: 'input.direction', op: 'eq', value: 'inbound' }] }],
    });
    const m = await mountFlow(HistoryPanel, { props: { flowId: 'f1', catalog } });
    await m.live();
    await m.result(OP, { rows: [stopped], total: 1, limit: 20, offset: 0, failed: 0 });
    await click(m.find('flow-run-toggle-r5').element);
    expect(m.find('flow-run-steps-r5').text()).toContain('Direction equal to From the customer');
    expect(internalCodesIn(screenText(m.wrapper), catalogNames(catalog))).toEqual([]);
  });

  it('paints what the assistant answered with its format, as its panel does: a table, a list and a quote (hub#2600)', async () => {
    const answer = [
      'Three customers have «QA» in their name:',
      '',
      '| Customer | Stage | Purchases |',
      '|---|---|---|',
      '| Carmen Ruiz QA | Active | 2 |',
      '| Pedro QA | First purchase | 1 |',
      '',
      '- Write to [Carmen](/customer/customers) first',
      '',
      '> Happy birthday!',
    ].join('\n');
    const at = '2026-10-15T10:00:00+02:00';
    const asked = run('r1', {
      log: [
        { step: 's7', kind: 'assistant', outcome: 'thinking', at },
        { step: 's7', kind: 'assistant', outcome: 'assistant_answered', at, text: answer },
      ],
    });
    const m = await setup([asked]);
    await click(m.find('flow-run-toggle-r1').element);
    const steps = m.find('flow-run-steps-r1');
    expect(steps.text()).toContain('The assistant answered:');
    expect(steps.findAll('table th').map((cell) => cell.text())).toEqual(['Customer', 'Stage', 'Purchases']);
    expect(steps.findAll('table tbody tr')).toHaveLength(2);
    expect(steps.find('li li').text()).toBe('Write to Carmen first');
    expect(steps.find('blockquote').text()).toBe('Happy birthday!');
    expect(steps.text()).not.toMatch(/\||---|>/);
    await click(steps.find('a').element);
    await settle();
    expect(m.router.currentRoute.value.path).toBe('/customer/customers');
  });

  it('a call that failed says once what it called and why, never the id of its step (hub#2586)', async () => {
    const call: Step = { id: 's4', kind: 'http', method: 'POST', url: 'https://qa.invalid/notice', headers: {}, body: '', timeout: 5 };
    const why = 'It could not reach “qa.invalid”.';
    const at = '2026-10-15T10:00:00+02:00';
    const failed = run('r4', {
      status: 'failed',
      error_code: 'flow.http_unreachable',
      error_message: why,
      steps: [call],
      log: [
        { step: 's4', kind: 'http', outcome: 'calling', host: 'qa.invalid', at },
        { step: 's4', kind: 'http', outcome: 'failed', at, error: { code: 'flow.http_unreachable', message: why } },
      ],
    });
    const m = await mountFlow(HistoryPanel, { props: { flowId: 'f1', catalog: CATALOG } });
    await m.live();
    await m.result(OP, { rows: [failed], total: 1, limit: 20, offset: 0, failed: 1 });
    await click(m.find('flow-run-toggle-r4').element);
    const lines = m.find('flow-run-steps-r4').findAll('li').map((line) => line.text());
    expect(lines).toEqual([`Call qa.invalid: ${why}`]);
    expect(internalCodesIn(screenText(m.find('flow-run-r4')), catalogNames(CATALOG))).toEqual([]);
  });

  it('names the steps of a run by the ones it ran, never by the automation’s steps of now (hub#5539)', async () => {
    const call: Step = { id: 's4', kind: 'http', method: 'POST', url: 'https://example.invalid/', headers: {}, body: '', timeout: 5 };
    const why = 'It could not reach “example.invalid”.';
    const failed = run('r6', {
      status: 'failed',
      error_code: 'flow.http_unreachable',
      error_message: why,
      steps: [call],
      log: [{ step: 's4', kind: 'http', outcome: 'failed', at: '2026-10-15T10:00:00+02:00', error: { code: 'flow.http_unreachable', message: why } }],
    });
    const m = await mountFlow(HistoryPanel, { props: { flowId: 'f1', catalog: CATALOG } });
    await m.live();
    await m.result(OP, { rows: [failed], total: 1, limit: 20, offset: 0, failed: 1 });
    await click(m.find('flow-run-toggle-r6').element);
    expect(m.find('flow-run-steps-r6').findAll('li').map((line) => line.text())).toEqual([`Call example.invalid: ${why}`]);
  });

  it('copies its reference for support', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    toastSuccess.mockClear();
    const m = await setup([run('r1')]);
    await click(m.find('flow-run-copy-r1').element);
    await settle();
    expect(writeText).toHaveBeenCalledWith('r1');
    expect(toastSuccess).toHaveBeenCalledWith('Copied. Paste it if you ask us about this run.');
  });

  it('«See more» follows twenty more', async () => {
    const m = await setup([run('r1')], 0, 30);
    await click(m.find('flow-history-more').element);
    await m.reopen();
    expect(m.params(OP)).toEqual([{ flow_id: 'f1', limit: 40, offset: 0 }]);
  });

  // FLOW-F24: a run stopped by an error at a step resumes there, after a confirmation.
  it('a run that can be resumed offers it, asks first and resumes it at the step that failed', async () => {
    toastSuccess.mockClear();
    const m = await resumeAnswered([200, run('r2', { status: 'succeeded' })]);
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Resume it from the step that failed?', confirmLabel: 'Yes, resume it' }));
    expect(m.sent().filter((call) => call.path === '/api/flow/runs/retry').map((call) => call.body)).toEqual([{ id: 'r2' }]);
    expect(toastSuccess).toHaveBeenCalledWith('Resumed: it finished well.');
  });

  it('cancelling the question resumes nothing', async () => {
    confirm.mockResolvedValue(false);
    const m = await setup([{ ...FAILED, resumable: true }], 1);
    await click(m.find('flow-run-retry-r2').element);
    await settle();
    expect(m.sent().filter((call) => call.path === '/api/flow/runs/retry')).toEqual([]);
  });

  it('a resumed run that stops again, or a refusal, is said next to the run', async () => {
    const m = await resumeAnswered([200, run('r2', { status: 'failed', error_message: 'Not allowed yet.' })]);
    expect(m.find('flow-run-retry-problem-r2').text()).toBe('It was resumed and stopped by an error again: Not allowed yet.');
    const refused = await resumeAnswered([409, { error: { code: 'flow.disabled', message: 'This automation is paused: turn it on to run it.' } }]);
    expect(refused.find('flow-run-retry-problem-r2').text()).toBe('This automation is paused: turn it on to run it.');
  });

  it('tells the editor which run was resumed, so its notice of that run goes; a refused resume tells nothing', async () => {
    const resumed = run('r2', { status: 'succeeded' });
    const m = await resumeAnswered([200, resumed]);
    expect(m.wrapper.emitted('resumed')).toEqual([[resumed]]);
    const refused = await resumeAnswered([409, { error: { code: 'flow.disabled', message: 'This automation is paused: turn it on to run it.' } }]);
    expect(refused.wrapper.emitted('resumed')).toBeUndefined();
  });

  // The notice says what the resumed run is doing right now, as «Run now» does: a run still calling another system,
  // waiting for an answer or for the assistant has not finished.
  it.each([
    ['succeeded', 'command', 'done', 'Resumed: it finished well.'],
    ['succeeded', 'assistant', 'assistant_answered', 'Resumed: it finished well.'],
    ['stopped', 'condition', 'stopped', 'Resumed: it finished, the condition was not met.'],
    ['waiting', 'delay', 'waiting', 'Resumed: it is waiting. See how it goes here.'],
    ['calling', 'http', 'calling', 'Resumed: it is calling another system. See how it goes here.'],
    ['calling', 'assistant', 'thinking', 'Resumed: the assistant is on it. See how it goes here.'],
    ['asking', 'ask', 'asking', 'Resumed: it is waiting for an answer in “Waiting for your answer”.'],
  ] as const)('a run resumed that is now %s at a %s step says so', async (status, kind, outcome, notice) => {
    toastSuccess.mockClear();
    const log = [{ step: 's1', kind, outcome, at: '2026-10-15T12:00:00+02:00' }];
    await resumeAnswered([200, run('r2', { status, log })]);
    expect(toastSuccess.mock.calls).toEqual([[notice]]);
  });

  it('a run resumed that stops again at once has no «Resumed» notice, only why next to it', async () => {
    toastSuccess.mockClear();
    const m = await resumeAnswered([200, run('r2', { status: 'failed', error_message: 'Not allowed yet.' })]);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(m.find('flow-run-retry-problem-r2').text()).toBe('It was resumed and stopped by an error again: Not allowed yet.');
  });

  it('a resumed run that ends later without an error says nothing of an error next to it', async () => {
    const asking = run('r2', {
      status: 'asking',
      finished_at: null,
      log: [{ step: 's1', kind: 'ask', outcome: 'asking', at: '2026-10-15T12:00:00+02:00' }],
    });
    const m = await resumeAnswered([200, asking]);
    const answeredNo = { ...asking, status: 'cancelled' as const, error_code: 'flow.question_rejected', error_message: 'Cancelled: Ana answered no to “Book”.' };
    await m.result(OP, { rows: [answeredNo], total: 1, limit: 20, offset: 0, failed: 0 }, {}, 2);
    expect(m.find('flow-run-trouble-r2').text()).toContain('Cancelled: Ana answered no to “Book”.');
    expect(m.find('flow-run-retry-problem-r2').exists()).toBe(false);
  });

  it('a resumed call that fails again later says so next to the run, with why', async () => {
    const calling = run('r2', {
      status: 'calling',
      finished_at: null,
      log: [{ step: 's1', kind: 'http', outcome: 'calling', host: 'qa.invalid', at: '2026-10-15T12:00:00+02:00' }],
    });
    const m = await resumeAnswered([200, calling]);
    await m.result(OP, { rows: [calling], total: 1, limit: 20, offset: 0, failed: 0 }, {}, 2);
    expect(m.find('flow-run-retry-problem-r2').exists()).toBe(false);
    const failedAgain = { ...calling, status: 'failed' as const, error_code: 'flow.http_timeout', error_message: 'It could not reach qa.invalid.', resumable: true };
    await m.result(OP, { rows: [failedAgain], total: 1, limit: 20, offset: 0, failed: 1 }, {}, 3);
    expect(m.find('flow-run-retry-problem-r2').text()).toBe('It was resumed and stopped by an error again: It could not reach qa.invalid.');
  });

  it('a resumed run that waits and stops by an error after the wait says so next to the run', async () => {
    const waiting = run('r2', { status: 'waiting', finished_at: null, log: [{ step: 's1', kind: 'delay', outcome: 'waiting', at: '2026-10-15T12:00:00+02:00' }] });
    const m = await resumeAnswered([200, waiting]);
    const failedAgain = { ...waiting, status: 'failed' as const, error_code: 'flow.not_allowed', error_message: NOT_ALLOWED, resumable: true };
    await m.result(OP, { rows: [failedAgain], total: 1, limit: 20, offset: 0, failed: 1 }, {}, 2);
    expect(m.find('flow-run-retry-problem-r2').text()).toBe(`It was resumed and stopped by an error again: ${NOT_ALLOWED}`);
  });

  it('a run that stops by an error without being resumed here says nothing of a resume', async () => {
    const m = await setup([run('r4', { status: 'calling', finished_at: null })]);
    await m.result(OP, { rows: [run('r4', { status: 'failed', error_message: 'It could not reach qa.invalid.' })], total: 1, limit: 20, offset: 0, failed: 1 }, {}, 2);
    expect(m.find('flow-run-trouble-r4').text()).toContain('It could not reach qa.invalid.');
    expect(m.find('flow-run-retry-problem-r4').exists()).toBe(false);
  });

  it('a run that cannot be resumed offers nothing', async () => {
    const m = await setup([FAILED, run('r1')], 1);
    expect(m.find('flow-run-retry-r2').exists()).toBe(false);
    expect(m.find('flow-run-retry-r1').exists()).toBe(false);
  });

  it('says in its steps where it was resumed', async () => {
    const resumed = run('r3', {
      log: [
        { step: 's1', kind: 'command', operation: 'task.task.create', outcome: 'failed', at: '2026-10-15T11:00:00+02:00', error: { code: 'flow.not_allowed', message: 'Not allowed.' } },
        { step: 's1', kind: 'command', operation: 'task.task.create', outcome: 'resumed', at: '2026-10-15T12:00:00+02:00', by: 'ana' },
        { step: 's1', kind: 'command', operation: 'task.task.create', outcome: 'done', at: '2026-10-15T12:00:00+02:00' },
      ],
    });
    const m = await setup([resumed]);
    await click(m.find('flow-run-toggle-r3').element);
    expect(m.find('flow-run-steps-r3').text()).toContain('Resumed here, from the step that had failed');
  });

  // FLOW-F26/F27: what to do when a call or a secret stopped the run.
  it('says what to do when a call or a secret stopped it', async () => {
    const codes: Record<string, string> = {
      'flow.http_blocked': 'Use the public address of the other system',
      'flow.http_header_invalid': 'Open the step and change that header',
      'flow.http_status': 'Check in the other system why it refused',
      'flow.http_timeout': 'Try again later',
      'flow.secret_not_found': 'Save the secret again',
      'flow.secrets_key_missing': 'encryption key',
    };
    for (const [code, words] of Object.entries(codes)) {
      const m = await setup([run('r9', { status: 'failed', error_code: code, error_message: 'It stopped.' })]);
      expect(m.find('flow-run-trouble-r9').text()).toContain(words);
    }
  });
});

