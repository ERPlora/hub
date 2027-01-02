// A refused save of the editor: the reason under a step's field goes as soon as that field is typed again, before
// «Save» (FLOW-F19, the address of «Call another system»; hub#3322).
import { describe, expect, it } from 'vitest';

import type { FlowOut } from '../../../../frontend/generated/operation-types/flow';
import { click, ionValue, mountFlow, settle } from '../__tests__/mount-flow';
import { fromFlow } from '../lib/document';
import FlowEditor from './FlowEditor.vue';
import StepNode from './StepNode.vue';

const REASON = 'Write the address by hand, starting with https:// and the name of its server, with no user or password.';

const CALL_FLOW: FlowOut = {
  id: 'f2',
  name: 'Ping',
  enabled: false,
  trigger: { kind: 'manual' },
  trigger_label: 'Only when you press Run',
  steps: [{ id: 's1', kind: 'http', method: 'GET', url: 'http://pre.erplora.com/readyz', headers: {}, body: '', timeout: 10 }],
  grants: [],
  required_grants: [],
  missing_grants: [],
  state: 'paused',
  version: 1,
  next_fire_at: null,
  created_at: '2026-12-09T10:00:00+01:00',
  updated_at: '2026-12-09T10:00:00+01:00',
  created_by: '',
  created_by_platform: false,
  updated_by: '',
  updated_by_platform: false,
  gallery_card: '',
  last_run: null,
  fixed_by_app: null,
};

/** The editor over `flow` after a «Save» refused with `fields`. */
async function refused(flow: FlowOut, fields: Record<string, string>) {
  const m = await mountFlow(FlowEditor, {
    props: { tab: 'steps', draft: null, flow, initial: fromFlow(flow) },
    answers: {
      '/api/flow/catalog': [200, { off_apps: [], events: [], actions: [] }],
      '/api/flow/flows/update': [422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields } }],
    },
  });
  await settle();
  await click(m.find('flow-editor-save').element);
  await settle();
  /** What the editor still says, as it hands it to its steps: those of a closed one included. */
  const said = () => m.wrapper.findComponent(StepNode).props('errors');
  return { ...m, said };
}

describe('FlowEditor: a refused save', () => {
  it('takes the reason under a call’s address away as soon as the address is typed again', async () => {
    const m = await refused(CALL_FLOW, { 'steps.0.http.url': REASON });
    const reason = () => m.wrapper.find('.flow-value__error');
    expect(reason().text()).toBe(REASON);

    m.find('flow-http-url-s1-text-0').element.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(reason().exists()).toBe(false);
  });

  it('takes what it says above the steps away as soon as anything of the automation changes', async () => {
    const m = await refused(CALL_FLOW, { 'steps.0.http.url': REASON });
    expect(m.find('flow-editor-error').text()).toContain('Check the highlighted details.');
    await ionValue(m.find('flow-editor-name').element, 'Ping the shop', 'ionInput');
    await settle();
    expect(m.find('flow-editor-error').exists()).toBe(false);
  });

  const call = (id: string, url: string) => ({ ...CALL_FLOW.steps[0], id, url });
  const TWO_CALLS: FlowOut = { ...CALL_FLOW, steps: [call('s1', 'https://one.example.com'), call('s2', 'http://two.example.com')] };
  const TOO_MANY = 'An automation has at most 30 steps.';

  it('removing a step takes away what was said of the list and of the steps: the reasons name each by its place', async () => {
    const m = await refused(TWO_CALLS, { steps: TOO_MANY, 'steps.0.http.url': REASON });
    expect(m.said()).toEqual({ steps: TOO_MANY, 'steps.0.url': REASON });
    await click(m.find('flow-step-remove-s1').element);
    await settle();
    expect(m.said()).toEqual({});
  });

  it('two steps refused with the same words: the one filled in loses them, the other keeps them', async () => {
    const CHOOSE = 'Choose what this step does.';
    const empty = (id: string) => ({ id, kind: 'command' as const, operation: '', params: {} });
    const m = await refused({ ...CALL_FLOW, steps: [empty('s1'), empty('s2')] }, { 'steps.0.operation': CHOOSE, 'steps.1.operation': CHOOSE });
    m.wrapper.findComponent(StepNode).vm.$emit('update:step', { ...empty('s1'), operation: 'task.task.create' });
    await settle();
    expect(m.said()).toEqual({ 'steps.1.operation': CHOOSE });
  });

  it('the other keeps them too when the field filled in says its own change, still showing the words', async () => {
    const CHOOSE = 'Choose what this step does.';
    const empty = (id: string) => ({ id, kind: 'command' as const, operation: '', params: {} });
    const keys = { 'steps.0.command.operation': CHOOSE, 'steps.1.command.operation': CHOOSE };
    const m = await refused({ ...CALL_FLOW, steps: [empty('s1'), empty('s2')] }, keys);
    const action = m.find('flow-step-action-s1').element;
    expect((action as unknown as { errorText?: string }).errorText).toBe(CHOOSE);
    // As a Combo does: the choice goes up first, and then its field says a native `input`.
    m.wrapper.findComponent(StepNode).vm.$emit('update:step', { ...empty('s1'), operation: 'task.task.create' });
    action.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(m.said()).toEqual({ 'steps.1.operation': CHOOSE });
  });

  it('moving a step takes away the reasons of the steps, not the one of the list', async () => {
    const m = await refused(TWO_CALLS, { steps: TOO_MANY, 'steps.0.http.url': REASON });
    const group = m.find('flow-editor-steps').element;
    group.dispatchEvent(new CustomEvent('ionItemReorder', { detail: { from: 0, to: 1, complete: () => undefined } }));
    await settle();
    expect(m.said()).toEqual({ steps: TOO_MANY });
  });

  it('the event it starts with, refused with the words of another field, goes by its name', async () => {
    const flow: FlowOut = { ...CALL_FLOW, trigger: { kind: 'event', event: 'spa.sauna.heated', filter: [] } as unknown as FlowOut['trigger'] };
    const m = await refused(flow, { 'trigger.event': REASON, 'steps.0.http.url': REASON });
    const event = m.find('flow-trigger-event').element as HTMLElement & { errorText?: string };
    expect(event.errorText).toBe(REASON);
    event.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(event.errorText ?? '').toBe('');
    expect(m.said()).toEqual({ 'steps.0.url': REASON });
  });

  it('a condition without its datum says so in its row, wherever it is, until it is corrected (hub#4455)', async () => {
    const CHOOSE = 'Choose the “Data” of this condition.';
    const half = { '': { eq: 200 } };
    const flow: FlowOut = {
      ...CALL_FLOW,
      trigger: { kind: 'event', event: 'spa.sauna.heated', filter: half },
      steps: [{ ...call('s1', 'https://one.example.com'), run_if: half } as FlowOut['steps'][number], { id: 's2', kind: 'condition', when: half }],
    };
    const m = await refused(flow, { 'trigger.event.filter': CHOOSE, 'steps.0.http.run_if': CHOOSE, 'steps.1.condition.when': CHOOSE });
    const said = (testid: string) => {
      const under = m.find(`${testid}-reason`);
      return under.exists() ? under.text() : ((m.find(`${testid}-path-0`).element as HTMLElement & { errorText?: string }).errorText ?? '');
    };
    expect(said('flow-trigger-filter')).toBe(CHOOSE);
    expect(m.find('flow-trigger-error').exists()).toBe(false);
    await click(m.find('flow-trigger-filter-remove-0').element);
    await settle();
    expect(m.said()).toEqual({ 'steps.0.run_if': CHOOSE, 'steps.1.when': CHOOSE });

    await click(m.find('flow-step-open-s1').element);
    expect(said('flow-step-runif-cond-s1')).toBe(CHOOSE);
    await click(m.find('flow-step-open-s2').element);
    expect(said('flow-step-cond-s2')).toBe(CHOOSE);
    await click(m.find('flow-step-cond-s2-remove-0').element);
    await settle();
    expect(m.said()).toEqual({ 'steps.0.run_if': CHOOSE });
  });

  it('a figure of «Only when…» that reads two ways is not sent: both readings say so under it until it is written one way (hub#4284)', async () => {
    const flow: FlowOut = { ...CALL_FLOW, trigger: { kind: 'event', event: 'spa.sauna.heated', filter: { 'input.total': { gte: 10 } } } };
    const m = await mountFlow(FlowEditor, {
      locale: 'es',
      props: { tab: 'steps', draft: null, flow, initial: fromFlow(flow) },
      answers: { '/api/flow/catalog': [200, { off_apps: [], events: [], actions: [] }], '/api/flow/flows/update': [200, flow] },
    });
    await settle();
    await click(m.find('flow-trigger-open').element);
    await ionValue(m.find('flow-trigger-filter-value-0').element, '1.000', 'ionInput');
    await click(m.find('flow-editor-save').element);
    await settle();
    expect(m.sent().filter((call) => call.path === '/api/flow/flows/update')).toEqual([]);
    expect(m.find('flow-trigger-filter-reason').text()).toBe(
      'Esta cifra se puede leer de dos maneras: «1.000» tanto puede ser 1000 como 1. Escribe una de las dos para que no haya duda.',
    );
    expect(m.find('flow-editor-error').text()).toContain('Revisa los datos marcados.');
    expect((m.find('flow-trigger-filter-value-0').element as HTMLElement & { value?: string }).value).toBe('1.000');

    await ionValue(m.find('flow-trigger-filter-value-0').element, '1.000,50', 'ionInput');
    await click(m.find('flow-editor-save').element);
    await settle();
    expect(m.sent().filter((call) => call.path === '/api/flow/flows/update').map((call) => call.body)).toEqual([
      expect.objectContaining({ trigger: { kind: 'event', event: 'spa.sauna.heated', filter: { 'input.total': { gte: 1000.5 } } } }),
    ]);
  });

  it('a figure datum of «Do something» that reads two ways is not sent, and a text one is (hub#4284)', async () => {
    const stock = { name: 'stock', type: 'number', required: true, description: '', choices: [] };
    const note = { name: 'reason', type: 'string', required: true, description: '', choices: [] };
    const count = { name: 'inventory.stock.count', kind: 'command', app: 'inventory', app_name: 'Inventario', description: '', fields: [stock, note], outputs: [] };
    const flow: FlowOut = { ...CALL_FLOW, steps: [{ id: 's1', kind: 'command', operation: 'inventory.stock.count', params: {} }] };
    const m = await mountFlow(FlowEditor, {
      locale: 'es',
      props: { tab: 'steps', draft: null, flow, initial: fromFlow(flow) },
      answers: { '/api/flow/catalog': [200, { off_apps: [], events: [], actions: [count] }], '/api/flow/flows/update': [200, flow] },
    });
    await settle();
    await click(m.find('flow-step-open-s1').element);
    const type = async (datum: string, text: string) => {
      const box = m.find(`flow-step-param-s1-${datum}-text-0`);
      (box.element as HTMLTextAreaElement).value = text;
      await box.trigger('input');
      await settle();
    };
    await type('stock', '1.000');
    await type('reason', '1.000');
    await click(m.find('flow-editor-save').element);
    await settle();
    const saves = () => m.sent().filter((call) => call.path === '/api/flow/flows/update');
    expect(saves()).toEqual([]);
    expect(m.find('flow-step-param-s1-stock-error').text()).toBe(
      'Esta cifra se puede leer de dos maneras: «1.000» tanto puede ser 1000 como 1. Escribe una de las dos para que no haya duda.',
    );
    expect(m.wrapper.find('[data-testid="flow-step-param-s1-reason-error"]').exists()).toBe(false);
    expect(m.find('flow-editor-error').text()).toContain('Revisa los datos marcados.');

    await type('stock', '1000');
    expect(m.wrapper.find('[data-testid="flow-step-param-s1-stock-error"]').exists()).toBe(false);
    await click(m.find('flow-editor-save').element);
    await settle();
    expect(saves().map((call) => call.body)).toEqual([
      expect.objectContaining({ steps: [expect.objectContaining({ operation: 'inventory.stock.count', params: { stock: 1000, reason: '1.000' } })] }),
    ]);
  });
});

