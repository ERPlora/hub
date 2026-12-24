// The editor of an automation (WORKBOOK «Editor de automatización»; FLOW-F09 to F16, F18): its head —
// name, Active/Paused, switch, «Try it», «Run now», «Save» — and four tabs: Steps (the trigger card, the
// column of steps, the buttons to add), Try it, Permissions and History. Saving sends the whole
// document; the server's refusals show next to their step; a draft of the assistant shows its box.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type MaybeRefOrGetter, toValue } from 'vue';

import type { CatalogOut } from '../operations/catalog';
import type { DraftOut } from '../operations/drafts';
import type { FlowOut } from '../operations/flows';
import { type Answers, click, ionChecked, ionValue, mountFlow, settle, whatsappReceived } from '../__tests__/mount-flow';
import { SAVED_FLOW as FLOW } from '../__tests__/saved-flow';
import { emptyDocument, fromFlow } from '../lib/document';
import FieldPicker from './FieldPicker.vue';
import FlowEditor from './FlowEditor.vue';
import HistoryPanel from './HistoryPanel.vue';
import PermissionsPanel from './PermissionsPanel.vue';
import StepNode from './StepNode.vue';
import TestPanel from './TestPanel.vue';
import TriggerCard from './TriggerCard.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), toastSuccess: vi.fn(async () => undefined), useUnsavedScreen: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/shell')>()),
  toastSuccess: mocks.toastSuccess,
  useUnsavedScreen: mocks.useUnsavedScreen,
}));
afterEach(() => {
  mocks.confirm.mockReset();
  mocks.toastSuccess.mockClear();
  mocks.useUnsavedScreen.mockClear();
});

/** Whether the editor holds its screen as unsaved: what it handed `useUnsavedScreen`, the first to sign up. */
const holdsScreen = (): boolean => toValue(mocks.useUnsavedScreen.mock.calls[0][0] as MaybeRefOrGetter<boolean>);

const CATALOG: CatalogOut = {
  off_apps: [],
  events: [{ name: 'sale.sale.completed', app: 'sale', app_name: 'Sales' }],
  actions: [
    {
      name: 'task.task.create',
      kind: 'command',
      app: 'task',
      app_name: 'Tasks',
      description: '',
      fields: [{ name: 'title', type: 'string', required: true, description: '', choices: [] }],
      outputs: ['id', 'number'],
    },
  ],
};

/** The narrow send of the WhatsApp inbox, as the catalog lists it (FLOW-F31). */
const NOTIFY_ACTION: CatalogOut['actions'][number] = {
  name: 'whatsapp_inbox.message.notify',
  kind: 'command',
  app: 'whatsapp_inbox',
  app_name: 'WhatsApp inbox',
  description: '',
  fields: [
    { name: 'phone', type: 'string', required: true, description: '', choices: [] },
    { name: 'template', type: 'object', required: false, description: '', choices: [] },
    { name: 'text', type: 'string', required: false, description: '', choices: [] },
    { name: 'client_message_id', type: 'uuid', required: false, description: '', choices: [] },
  ],
  outputs: ['id', 'status'],
};

const BASE_ANSWERS: Answers = {
  '/api/flow/catalog': [200, CATALOG],
  '/api/flow/events/sample': [200, { found: true, event: 'sale.sale.completed', at: '2026-10-15T09:00:00+02:00', payload: { total: 12500, customer_name: 'Ana' }, amounts: { 'input.total': '€125.00' } }],
};

async function setup(props: Record<string, unknown>, answers: Answers = {}) {
  const m = await mountFlow(FlowEditor, { props: { tab: 'steps', draft: null, ...props }, answers: { ...BASE_ANSWERS, ...answers } });
  await settle();
  const sentTo = (path: string) => m.sent().filter((call) => call.path === path);
  return { ...m, sentTo };
}

describe('FlowEditor: a new automation', () => {
  it('starts untitled, paused, by hand and without steps', async () => {
    const s = await setup({ flow: null, initial: emptyDocument() });
    expect((s.find('flow-editor-name').element as unknown as { placeholder: string }).placeholder).toBe('Untitled automation');
    expect(s.find('flow-editor-state').text()).toBe('Paused');
    expect(s.wrapper.findComponent(TriggerCard).props('modelValue')).toEqual({ kind: 'manual' });
    expect(s.find('flow-editor-nosteps').text()).toBe('No steps yet. Add the first thing this automation should do.');
    expect(s.find('flow-editor-run').exists()).toBe(false);
    // No Back of its own: the one of the page's bar is the way back.
    expect(s.find('flow-editor-back').exists()).toBe(false);
  });

  it('opened right after being created, it says «Saved.» (FLOW-F09)', async () => {
    const s = await setup({ flow: FLOW, initial: fromFlow(FLOW), savedNow: true });
    expect(s.find('flow-editor-notice').text()).toBe('Saved.');
  });

  it('hands what the app of its recipe fixes to «When this happens…» and to each step (FLOW-F36)', async () => {
    const fixedByApp = { app: 'sale', app_name: 'Sales', event: 'sale.sale.completed', filter: ['input.total'], pinned: {} };
    const s = await setup({ flow: { ...FLOW, fixed_by_app: fixedByApp }, initial: fromFlow(FLOW) });
    expect(s.wrapper.findComponent(TriggerCard).props('fixedByApp')).toEqual(fixedByApp);
    expect(s.wrapper.findComponent(StepNode).props('fixedByApp')).toEqual(fixedByApp);
    const mine = await setup({ flow: FLOW, initial: fromFlow(FLOW) });
    expect(mine.wrapper.findComponent(TriggerCard).props('fixedByApp')).toBeNull();
  });

  it('offers the values the event it starts on lists, by their words, in «Only when…» (hub#3348)', async () => {
    const flow: FlowOut = { ...FLOW, trigger: { kind: 'event', event: whatsappReceived().name, filter: { 'input.direction': { eq: 'inbound' } } } };
    const s = await setup({ flow, initial: fromFlow(flow) }, { '/api/flow/catalog': [200, { ...CATALOG, events: [whatsappReceived()] }] });
    await click(s.find('flow-trigger-open').element);
    expect(s.find('flow-trigger-filter-value-0').findAll('ion-select-option').map((option) => option.text())).toEqual(['From the customer', 'From the business']);
  });

  it('«Save» says its word, never an empty button', async () => {
    const s = await setup({ flow: null, initial: emptyDocument() });
    expect(s.find('flow-editor-save').text()).toBe('Save');
  });

  it('adds steps with the four buttons, open, and saves the whole document', async () => {
    const s = await setup({ flow: null, initial: emptyDocument() }, { '/api/flow/flows': [201, { ...FLOW, id: 'f9' }] });
    for (const kind of ['command', 'query', 'condition', 'delay']) await click(s.find(`flow-editor-add-${kind}`).element);
    expect(s.wrapper.findAllComponents(StepNode).map((node) => [node.props('step').kind, node.props('open')])).toEqual([
      ['command', false],
      ['query', false],
      ['condition', false],
      ['delay', true],
    ]);
    await ionValue(s.find('flow-editor-name').element, 'Weekly', 'ionInput');
    await click(s.find('flow-editor-save').element);
    await settle();
    const [created] = s.sentTo('/api/flow/flows');
    expect(created.body).toMatchObject({ name: 'Weekly', trigger: { kind: 'manual' } });
    expect(created.body).not.toHaveProperty('enabled');
    expect((created.body as { steps: unknown[] }).steps).toHaveLength(4);
    expect(s.wrapper.emitted('saved')).toEqual([[{ ...FLOW, id: 'f9' }]]);
    expect(s.find('flow-editor-notice').text()).toBe('Saved.');
  });

  it('a draft of the assistant shows its box and what it could not decide, and is used when saved', async () => {
    const draft = { id: 'd1', name: 'Call them', notes: ['I guessed the time.'], definition: { steps: [] } } as unknown as DraftOut;
    const s = await setup({ flow: null, initial: { ...emptyDocument(), name: 'Call them' }, draft }, { '/api/flow/flows': [201, FLOW] });
    expect(s.find('flow-editor-draft').text()).toContain('This is a draft the assistant wrote.');
    expect(s.find('flow-editor-draft').text()).toContain('I guessed the time.');
    await click(s.find('flow-editor-save').element);
    await settle();
    expect(s.sentTo('/api/flow/flows')[0].body).toMatchObject({ draft_id: 'd1', name: 'Call them' });
  });
});

describe('FlowEditor: a saved automation', () => {
  it('saves what changed as an update, and holds its screen while it is unsaved', async () => {
    const s = await setup({ flow: FLOW, initial: fromFlow(FLOW) }, { '/api/flow/flows/update': [200, { ...FLOW, name: 'Bigger sale' }] });
    expect(holdsScreen()).toBe(false);
    await ionValue(s.find('flow-editor-name').element, 'Bigger sale', 'ionInput');
    expect(holdsScreen()).toBe(true);
    await click(s.find('flow-editor-save').element);
    await settle();
    expect(s.sentTo('/api/flow/flows/update')[0].body).toEqual({
      id: 'f1',
      name: 'Bigger sale',
      trigger: { kind: 'event', event: 'sale.sale.completed' },
      steps: FLOW.steps,
    });
    expect(holdsScreen()).toBe(false);
  });

  it('shows the server’s refusal next to its step', async () => {
    const s = await setup(
      { flow: FLOW, initial: fromFlow(FLOW) },
      { '/api/flow/flows/update': [422, { error: { code: 'invalid_payload', message: 'Choose what this step does.', fields: { 'steps.0.command.operation': 'Choose what this step does.' } } }] },
    );
    await click(s.find('flow-editor-save').element);
    await settle();
    expect(s.find('flow-editor-error').text()).toContain('Choose what this step does.');
    expect(s.wrapper.findComponent(StepNode).props('errors')).toEqual({ 'steps.0.operation': 'Choose what this step does.' });
    expect(s.wrapper.findComponent(StepNode).props('open')).toBe(true);
  });

  it('a save the Hub did not answer says so in words, never the technical text', async () => {
    const s = await setup({ flow: FLOW, initial: fromFlow(FLOW) }, { '/api/flow/flows/update': [502, { detail: 'Bad gateway' }] });
    await click(s.find('flow-editor-save').element);
    await settle();
    expect(s.find('flow-editor-error').text()).toContain('It could not be done right now. Try again in a moment.');
    expect(s.find('flow-editor-error').text()).not.toContain('Unexpected response');
  });

  it('turning it on warns of the permissions it lacks and that it was not tried', async () => {
    const s = await setup({ flow: FLOW, initial: fromFlow(FLOW) });
    await ionChecked(s.find('flow-editor-enabled').element, true);
    expect(s.find('flow-editor-state').text()).toBe('Unfinished');
    expect(s.find('flow-editor-warning').text()).toContain('it still lacks the permissions it asks for');
    expect(s.find('flow-editor-warning').text()).toContain('You have not tried it yet');
  });

  it('«Run now» asks first, runs it for real and says so', async () => {
    const s = await setup({ flow: { ...FLOW, enabled: true }, initial: fromFlow({ ...FLOW, enabled: true }) }, { '/api/flow/flows/run': [200, { id: 'r1', status: 'succeeded' }] });
    mocks.confirm.mockResolvedValue(true);
    await click(s.find('flow-editor-run').element);
    await settle();
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Run it now?', confirmLabel: 'Yes, run it' }));
    expect(s.sentTo('/api/flow/flows/run')[0].body).toEqual({ id: 'f1' });
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Run. See it in History.');
  });

  it('the four tabs: Steps, Try it, Permissions and History', async () => {
    const s = await setup({ flow: FLOW, initial: fromFlow(FLOW) }, { '/api/flow/flows/test': [200, { sample: { found: false, event: '', at: null, payload: {}, amounts: {} }, starts: true, trigger_failed: [], steps: [] }] });
    await click(s.find('flow-editor-test').element);
    expect(s.wrapper.findComponent(TestPanel).props()).toMatchObject({ flowId: 'f1' });
    await ionValue(s.find('flow-editor-tabs').element, 'permissions');
    expect(s.wrapper.findComponent(PermissionsPanel).props('flow')).toEqual(FLOW);
    await ionValue(s.find('flow-editor-tabs').element, 'history');
    expect(s.wrapper.findComponent(HistoryPanel).props('flowId')).toBe('f1');
  });

  it('«Insert data» offers what the last real event brought and what earlier steps leave', async () => {
    const s = await setup({ flow: FLOW, initial: fromFlow({ ...FLOW, steps: [...FLOW.steps, { id: 's2', kind: 'command', operation: 'task.task.create', params: { title: '' } }] }) });
    expect(s.sentTo('/api/flow/events/sample')[0].query).toEqual({ event: 'sale.sale.completed' });
    const picked = (s.wrapper.findAllComponents(StepNode)[1].props('pick') as () => Promise<string | null>)();
    await settle();
    const picker = s.wrapper.findComponent(FieldPicker);
    expect(picker.props('open')).toBe(true);
    expect(picker.props('choices').map((choice: { path: string }) => choice.path)).toEqual([
      'input.total',
      'input.customer_name',
      'steps.s1.id',
      'steps.s1.number',
    ]);
    expect(picker.props('choices')[0]).toMatchObject({ path: 'input.total', example: '€125.00' });
    picker.vm.$emit('pick', 'input.customer_name');
    await expect(picked).resolves.toBe('input.customer_name');
  });

  it('reorders the steps with the gesture', async () => {
    const two = { ...FLOW, steps: [...FLOW.steps, { id: 's2', kind: 'delay' as const, seconds: 60 }] };
    const s = await setup({ flow: two, initial: fromFlow(two) });
    const complete = vi.fn();
    s.find('flow-editor-steps').element.dispatchEvent(new CustomEvent('ionItemReorder', { detail: { from: 1, to: 0, complete }, bubbles: true }));
    await settle();
    expect(s.wrapper.findAllComponents(StepNode).map((node) => node.props('step').id)).toEqual(['s2', 's1']);
    expect(complete).toHaveBeenCalledWith(false);
  });
});

describe('FlowEditor: the switch, a run by hand, the permissions and an unreadable catalog', () => {
  it('the switch is saved by «set_enabled», after the document', async () => {
    const s = await setup(
      { flow: null, initial: emptyDocument() },
      { '/api/flow/flows': [201, { ...FLOW, id: 'f9' }], '/api/flow/flows/set_enabled': [200, { ...FLOW, id: 'f9', enabled: true }] },
    );
    await ionChecked(s.find('flow-editor-enabled').element, true);
    await click(s.find('flow-editor-save').element);
    await settle();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([
      ['/api/flow/catalog', undefined],
      ['/api/flow/flows', { name: '', trigger: { kind: 'manual' }, steps: [] }],
      ['/api/flow/flows/set_enabled', { id: 'f9', enabled: true }],
    ]);
    expect(s.wrapper.emitted('saved')?.at(-1)).toEqual([{ ...FLOW, id: 'f9', enabled: true }]);
  });

  it('a run by hand that stopped by an error says so, never «Run.»', async () => {
    const on = { ...FLOW, enabled: true };
    const s = await setup(
      { flow: on, initial: fromFlow(on) },
      { '/api/flow/flows/run': [200, { id: 'r1', status: 'failed', error_message: 'It tried to do something you have not allowed it to do.' }] },
    );
    mocks.confirm.mockResolvedValue(true);
    await click(s.find('flow-editor-run').element);
    await settle();
    expect(s.find('flow-editor-error').text()).toBe('It ran and stopped by an error: It tried to do something you have not allowed it to do.');
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it('a run by hand stopped by a missing permission says what to do once, as the History does', async () => {
    const on = { ...FLOW, enabled: true };
    const why = 'It tried to do something you have not allowed it to do (“Create a task”).';
    const s = await setup(
      { flow: on, initial: fromFlow(on) },
      { '/api/flow/flows/run': [200, { id: 'r1', status: 'failed', error_code: 'flow.not_allowed', error_message: why }] },
    );
    mocks.confirm.mockResolvedValue(true);
    await click(s.find('flow-editor-run').element);
    await settle();
    expect(s.find('flow-editor-error').text()).toBe(`It ran and stopped by an error: ${why} Open Permissions and allow what it needs.`);
  });

  it('the notice of a run stopped by an error stays when the live automation comes again, and goes once History resumes that run, not another (FLOW-F24)', async () => {
    const on = { ...FLOW, enabled: true };
    const s = await setup({ flow: on, initial: fromFlow(on), tab: 'history' }, { '/api/flow/flows/run': [200, { id: 'r1', status: 'failed', error_message: 'Not allowed.' }] });
    mocks.confirm.mockResolvedValue(true);
    await click(s.find('flow-editor-run').element);
    await settle();
    await s.wrapper.setProps({ flow: { ...on, version: on.version + 1 } });
    await settle();
    s.wrapper.findComponent(HistoryPanel).vm.$emit('resumed', { id: 'r0', status: 'succeeded' });
    await settle();
    expect(s.find('flow-editor-error').exists()).toBe(true);
    s.wrapper.findComponent(HistoryPanel).vm.$emit('resumed', { id: 'r1', status: 'failed' });
    await settle();
    expect(s.find('flow-editor-error').exists()).toBe(false);
  });

  it('with unsaved changes «Run now» waits for the save: it would run the saved version', async () => {
    const on = { ...FLOW, enabled: true };
    const s = await setup({ flow: on, initial: fromFlow(on) });
    await ionValue(s.find('flow-editor-name').element, 'Changed', 'ionInput');
    expect((s.find('flow-editor-run').element as unknown as { disabled: boolean }).disabled).toBe(true);
    expect(s.find('flow-editor-run-hint').text()).toBe('Save it first: “Run now” runs what is saved.');
  });

  it('the permissions are read from what is saved, and ask to save the changes first', async () => {
    const s = await setup({ flow: FLOW, initial: fromFlow(FLOW) });
    await ionValue(s.find('flow-editor-tabs').element, 'permissions');
    expect(s.wrapper.findComponent(PermissionsPanel).props()).toMatchObject({ flow: FLOW, dirty: false });
    await ionValue(s.find('flow-editor-name').element, 'Changed', 'ionInput');
    expect(s.wrapper.findComponent(PermissionsPanel).props('dirty')).toBe(true);
  });

  it('a catalog that could not be read is said, with «Retry»', async () => {
    const s = await setup({ flow: FLOW, initial: fromFlow(FLOW) }, { '/api/flow/catalog': [500, { error: { code: 'internal_error', message: 'Internal error' } }] });
    expect(s.find('flow-catalog-error').text()).toContain('What automations can use here could not be read.');
    expect(s.find('flow-catalog-error').text()).not.toContain('Internal error');
    s.answerBy({ ...BASE_ANSWERS });
    await click(s.find('flow-catalog-retry').element);
    await settle();
    expect(s.find('flow-catalog-error').exists()).toBe(false);
  });

  // FLOW-F27: «Call another system» has its own button; its values may insert the business's secrets and
  // the call's no-repeat key, which its «Only if…» (and every other step) never offers.
  it('«Call another system»: its own button, and its picker offers the secrets and the call\'s key', async () => {
    const s = await setup({ flow: null, initial: emptyDocument() });
    expect(s.find('flow-editor-add-http').text()).toBe('Call another system');
    await click(s.find('flow-editor-add-http').element);
    await settle();
    const node = () => s.wrapper.findAllComponents(StepNode)[0];
    expect(node().props('step')).toMatchObject({ kind: 'http', method: 'POST', url: '', headers: {}, body: '', timeout: 10 });
    await s.live();
    await s.result('flow.secret.list', { rows: [{ id: 'x1', name: 'STRIPE_KEY', created_at: '', updated_at: '', updated_by: '' }], available: true });
    await settle();
    const picked = (node().props('pickCall') as () => Promise<string | null>)();
    await settle();
    const picker = s.wrapper.findComponent(FieldPicker);
    expect(picker.props('choices').map((choice: { path: string }) => choice.path)).toEqual(['secret.STRIPE_KEY', 'run.idempotency_key']);
    picker.vm.$emit('pick', 'secret.STRIPE_KEY');
    await expect(picked).resolves.toBe('secret.STRIPE_KEY');
    expect(node().props('choices')).toEqual([]);
  });

  it('a run left calling another system says so (FLOW-F27)', async () => {
    const s = await setup({ flow: { ...FLOW, enabled: true }, initial: fromFlow({ ...FLOW, enabled: true }) }, { '/api/flow/flows/run': [200, { id: 'r1', status: 'calling' }] });
    mocks.confirm.mockResolvedValue(true);
    await click(s.find('flow-editor-run').element);
    await settle();
    expect(mocks.toastSuccess).toHaveBeenCalledWith('It ran and is calling another system: see it in History.');
  });

  // FLOW-F31: without the WhatsApp inbox in the business, «Send a message» is not offered. FLOW-F37: «Ask the
  // assistant» is offered: these are all the
  // steps there are.
  it('offers exactly the steps the Hub can run', async () => {
    const s = await setup({ flow: null, initial: emptyDocument() });
    const adders = s.wrapper.findAll('[data-testid^="flow-editor-add-"]').map((button) => button.attributes('data-testid'));
    expect(adders).toEqual(['command', 'query', 'condition', 'delay', 'http', 'ask', 'assistant'].map((kind) => `flow-editor-add-${kind}`));
  });

  it('«Ask the assistant» has its own button and adds its step, open (FLOW-F37)', async () => {
    const s = await setup({ flow: null, initial: emptyDocument() });
    expect(s.find('flow-editor-add-assistant').text()).toBe('Ask the assistant');
    await click(s.find('flow-editor-add-assistant').element);
    const [node] = s.wrapper.findAllComponents(StepNode);
    expect([node.props('step'), node.props('open')]).toEqual([
      { id: 's1', kind: 'assistant', prompt: '', tools: [], mode: 'ask', max_rounds: 6 },
      true,
    ]);
    expect(s.find('flow-assistant-s1').exists()).toBe(true);
  });

  it('with the WhatsApp inbox, «Send a message» adds the narrow send, open (FLOW-F31)', async () => {
    const withInbox: CatalogOut = { ...CATALOG, actions: [...CATALOG.actions, NOTIFY_ACTION] };
    const s = await setup({ flow: null, initial: emptyDocument() }, { '/api/flow/catalog': [200, withInbox] });
    const adders = s.wrapper.findAll('[data-testid^="flow-editor-add-"]').map((button) => button.attributes('data-testid'));
    expect(adders).toEqual(['command', 'query', 'condition', 'delay', 'message', 'http', 'ask', 'assistant'].map((kind) => `flow-editor-add-${kind}`));
    expect(s.find('flow-editor-add-message').text()).toBe('Send a message');
    await click(s.find('flow-editor-add-message').element);
    const [node] = s.wrapper.findAllComponents(StepNode);
    expect([node.props('step'), node.props('open')]).toEqual([
      { id: 's1', kind: 'command', operation: 'whatsapp_inbox.message.notify', params: { phone: '', text: '' } },
      true,
    ]);
  });

  it('«Ask someone first» has its own button (FLOW-F28)', async () => {
    const s = await setup({ flow: null, initial: emptyDocument() });
    expect(s.find('flow-editor-add-ask').text()).toBe('Ask someone first');
    await click(s.find('flow-editor-add-ask').element);
    expect(s.wrapper.findAllComponents(StepNode)[0].props('step')).toMatchObject({ kind: 'ask', role: '', hours: 72 });
  });

  it('a run left waiting for an answer says so (FLOW-F28)', async () => {
    const s = await setup({ flow: { ...FLOW, enabled: true }, initial: fromFlow({ ...FLOW, enabled: true }) }, { '/api/flow/flows/run': [200, { id: 'r1', status: 'asking' }] });
    mocks.confirm.mockResolvedValue(true);
    await click(s.find('flow-editor-run').element);
    await settle();
    expect(mocks.toastSuccess).toHaveBeenCalledWith('It ran and is waiting for an answer in “Waiting for your answer”.');
  });
});

// hub#969: «Insert data» pressed before the catalog of actions had come in said «There is no data to insert here
// yet…» with a step before it, and stayed so while open: the picker took a copy of the data when it opened. It
// follows what the editor knows: «Loading…» until the catalog is in, then the earlier steps' data without closing
// it; a catalog that could not be read is said inside it, with «Retry» (WORKBOOK FLOW-F11, «Estados de cada pantalla»).
describe('FlowEditor: «Which data?» while the catalog is being read (hub#969)', () => {
  const TWO: FlowOut = { ...FLOW, steps: [...FLOW.steps, { id: 's2', kind: 'command', operation: 'task.task.create', params: { title: '' } }] };
  const FAILED: [number, unknown] = [500, { error: { code: 'internal_error', message: 'Internal error' } }];

  /** A read the test holds and answers when it wants. */
  function held() {
    let answer!: (response: Response) => void;
    const reply = new Promise<Response>((resolve) => (answer = resolve));
    return { reply: () => reply, answer };
  }

  async function pickInStep2(s: Awaited<ReturnType<typeof setup>>) {
    void (s.wrapper.findAllComponents(StepNode)[1].props('pick') as () => Promise<string | null>)();
    await settle();
    return s.wrapper.findComponent(FieldPicker);
  }

  /** The held catalog comes in: the picker, still open, stops loading and offers what step 1 leaves. */
  async function catalogComesIn(s: Awaited<ReturnType<typeof setup>>, catalog: ReturnType<typeof held>, picker: Awaited<ReturnType<typeof pickInStep2>>) {
    catalog.answer(Response.json(CATALOG));
    await settle();
    expect(picker.props('open')).toBe(true);
    expect(s.find('flow-picker-loading').exists()).toBe(false);
    expect(s.find('flow-picker-none').exists()).toBe(false);
    expect(s.find('flow-picker-steps.s1.number').text()).toContain('1. Create a task › Number');
  }

  it('says «Loading…», never that there is nothing, and shows what step 1 leaves once the catalog is in, still open', async () => {
    const catalog = held();
    const s = await setup({ flow: TWO, initial: fromFlow(TWO) }, { '/api/flow/catalog': catalog.reply });
    const picker = await pickInStep2(s);
    expect(picker.props('open')).toBe(true);
    expect(s.find('flow-picker-loading').text()).toBe('Loading…');
    // Read out by a screen reader as the page's own «Loading…» is; the dots are decoration.
    expect(s.find('flow-picker-loading').attributes('role')).toBe('status');
    expect(s.find('flow-picker-loading').find('ion-spinner').attributes('aria-hidden')).toBe('true');
    expect(s.find('flow-picker-none').exists()).toBe(false);

    await catalogComesIn(s, catalog, picker);
    expect(picker.props('choices').map((choice: { path: string }) => choice.path)).toEqual([
      'input.total',
      'input.customer_name',
      'steps.s1.id',
      'steps.s1.number',
    ]);
  });

  it('a catalog that could not be read is said inside the picker, with «Retry», and its data come in', async () => {
    const s = await setup({ flow: TWO, initial: fromFlow(TWO) }, { '/api/flow/catalog': FAILED });
    const picker = await pickInStep2(s);
    expect(s.find('flow-picker-error').text()).toContain('What automations can use here could not be read.');
    expect(s.find('flow-picker-error').text()).not.toContain('Internal error');
    expect(s.find('flow-picker-none').exists()).toBe(false);
    expect(s.find('flow-picker-loading').exists()).toBe(false);

    const catalog = held();
    s.answerBy({ ...BASE_ANSWERS, '/api/flow/catalog': catalog.reply });
    await click(s.find('flow-picker-retry').element);
    expect(s.find('flow-picker-error').exists()).toBe(false);
    expect(s.find('flow-picker-loading').text()).toBe('Loading…');
    await catalogComesIn(s, catalog, picker);
  });

  it('opened on a call, the secrets that come in later are offered too, still open (FLOW-F27)', async () => {
    const s = await setup({ flow: null, initial: emptyDocument() });
    await click(s.find('flow-editor-add-http').element);
    await settle();
    await s.live();
    void (s.wrapper.findAllComponents(StepNode)[0].props('pickCall') as () => Promise<string | null>)();
    await settle();
    expect(s.find('flow-picker-secret.STRIPE_KEY').exists()).toBe(false);
    await s.result('flow.secret.list', { rows: [{ id: 'x1', name: 'STRIPE_KEY', created_at: '', updated_at: '', updated_by: '' }], available: true });
    await settle();
    expect(s.wrapper.findComponent(FieldPicker).props('open')).toBe(true);
    expect(s.find('flow-picker-secret.STRIPE_KEY').exists()).toBe(true);
  });
});

// hub#4342 (FLOW-F10, F11): a business that has not charged a sale yet starts an automation on «a sale is charged».
describe('FlowEditor: what starts it has not happened in this business yet', () => {
  const NEVER: Answers = { '/api/flow/events/sample': [200, { found: false, event: 'sale.sale.completed', at: null, payload: {}, amounts: {} }] };
  const onASale = { ...emptyDocument(), trigger: { kind: 'event' as const, event: 'sale.sale.completed' } };

  it('«Only when…» and «Which data?» say so, instead of asking to choose what is already chosen', async () => {
    const s = await setup({ flow: null, initial: onASale }, NEVER);
    await click(s.find('flow-trigger-open').element);
    await click(s.find('flow-trigger-filter-add').element);
    expect(s.find('flow-trigger-filter-not-yet').exists()).toBe(true);
    await click(s.find('flow-trigger-filter-insert-0').element);
    await settle();
    expect(s.find('flow-picker-not-yet').exists()).toBe(true);
    expect(s.find('flow-picker-none').exists()).toBe(false);
  });
});
