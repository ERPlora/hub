// One step of the column (WORKBOOK FLOW-F11): «Do something» and «Look something up» are cards that open
// to choose the action (a list of this business's, in words) and fill what it asks for; «Only continue
// if…» is a dashed chip; «Wait» is a label on the line. Each has its handle and its ×.
import { Combo } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { computed } from 'vue';

import { TRIGGER_EVENT } from '../composables/useTriggerEvent';
import type { CatalogOut } from '../operations/catalog';
import type { Step } from '../operations/document';
import { catalogNames, internalCodesIn, screenText } from '../__tests__/internal-codes';
import { click, ionValue, mountFlow, whatsappReceived } from '../__tests__/mount-flow';
import ConditionRows from './ConditionRows.vue';
import AskStepPanel from './AskStepPanel.vue';
import AssistantStepPanel from './AssistantStepPanel.vue';
import HttpStepPanel from './HttpStepPanel.vue';
import MessageStepPanel from './MessageStepPanel.vue';
import StepNode from './StepNode.vue';
import StepOptions from './StepOptions.vue';
import ValueBox from './ValueBox.vue';

const CATALOG = {
  events: [],
  actions: [
    {
      name: 'task.task.create',
      kind: 'command',
      app: 'task',
      app_name: 'Tasks',
      description: 'Create a task',
      fields: [
        { name: 'title', type: 'string', required: true, description: 'What has to be done.', choices: [] },
        { name: 'priority', type: 'choice', required: false, description: 'Priority.', choices: ['low', 'medium', 'high', 'urgent'] },
        { name: 'description', type: 'string', required: false, description: '', choices: [] },
      ],
      outputs: ['id'],
    },
    { name: 'customer.customer.detail', kind: 'query', app: 'customer', app_name: 'Customers', description: '', fields: [], outputs: ['name'] },
  ],
} as unknown as CatalogOut;

async function setup(step: Step, open = true, errors: Record<string, string> = {}) {
  const m = await mountFlow(StepNode, {
    props: { step, index: 0, steps: [step], catalog: CATALOG, open, errors, choices: [], pick: async () => 'input.name' },
  });
  const emitted = () => (m.wrapper.emitted('update:step') ?? []).map(([value]) => value);
  return { ...m, emitted };
}

describe('StepNode', () => {
  it('a wait is a label on the line; it opens to say how long', async () => {
    const s = await setup({ id: 's1', kind: 'delay', seconds: 7200 });
    expect(s.find('flow-step-open-s1').text()).toBe('Wait 2 hours');
    expect((s.find('flow-step-amount-s1').element as unknown as { value: string }).value).toBe('2');
    await ionValue(s.find('flow-step-unit-s1').element, 'days');
    await ionValue(s.find('flow-step-amount-s1').element, '3', 'ionInput');
    expect(s.emitted()).toEqual([
      { id: 's1', kind: 'delay', seconds: 172800 },
      { id: 's1', kind: 'delay', seconds: 10800 },
    ]);
  });

  it('a wait keeps the amount as typed and its unit: below a minute the server refuses it next to the field (hub#3442)', async () => {
    const s = await setup({ id: 's1', kind: 'delay', seconds: 3600 });
    await ionValue(s.find('flow-step-amount-s1').element, '0', 'ionInput');
    const zero = s.emitted().at(-1) as Step;
    expect(zero).toEqual({ id: 's1', kind: 'delay', seconds: 0 });
    await s.wrapper.setProps({ step: zero, steps: [zero] });
    expect((s.find('flow-step-amount-s1').element as unknown as { value: string }).value).toBe('0');
    expect((s.find('flow-step-unit-s1').element as unknown as { value: string }).value).toBe('hours');
    expect(s.find('flow-step-open-s1').text()).toBe('Wait 0 hours');
    await ionValue(s.find('flow-step-amount-s1').element, '2', 'ionInput');
    expect(s.emitted().at(-1)).toEqual({ id: 's1', kind: 'delay', seconds: 7200 });
  });

  it('«Only continue if…» is a chip with its comparisons', async () => {
    const s = await setup({ id: 's1', kind: 'condition', when: { 'input.total': { gt: 1 } } });
    expect(s.find('flow-step-open-s1').text()).toBe('Only continue if Total greater than 1');
    s.wrapper.findComponent(ConditionRows).vm.$emit('update:modelValue', { 'input.total': { gt: 2 } });
    expect(s.emitted()).toEqual([{ id: 's1', kind: 'condition', when: { 'input.total': { gt: 2 } } }]);
  });

  // hub#3348 (FLOW-F10, F11): a condition on a datum of the event whose app lists its values says the words of the
  // value, in its chip and in the «Only if» of a closed step, never the value as the app keeps it.
  it('a value the event lists is said by its words, in the chip and in the «Only if» of a closed step', async () => {
    const received = whatsappReceived();
    const catalog = { ...CATALOG, events: [received] } as unknown as CatalogOut;
    const provide = { [TRIGGER_EVENT as symbol]: computed(() => received.name) };
    const mount = (step: Step, open: boolean) => mountFlow(StepNode, { provide, props: { step, index: 0, steps: [step], catalog, open, errors: {}, choices: [], pick: async () => null } });
    const chip = await mount({ id: 's1', kind: 'condition', when: { 'input.direction': { eq: 'inbound' } } }, false);
    expect(chip.find('flow-step-open-s1').text()).toBe('Only continue if Direction equal to From the customer');
    const closed = await mount({ id: 's1', kind: 'command', operation: 'task.task.create', params: {}, run_if: { 'input.direction': { neq: 'outbound' } } }, false);
    expect(closed.find('flow-step-summary-s1').text()).toBe('Only if: Direction not equal to From the business');
    expect(internalCodesIn(screenText(closed.wrapper), catalogNames(catalog))).toEqual([]);
  });

  it('«Do something» chooses the action from this business’s, in words with its app', async () => {
    const s = await setup({ id: 's1', kind: 'command', operation: '', params: {} });
    expect(s.find('flow-step-open-s1').text()).toBe('Choose what this step does');
    const combo = s.wrapper.findComponent(Combo);
    expect(combo.props('options')).toEqual([{ id: 'task.task.create', label: 'Create a task', hint: 'Tasks' }]);
    combo.vm.$emit('update:modelValue', { id: 'task.task.create', label: 'Create a task' });
    expect(s.emitted()).toEqual([{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: '' } }]);
  });

  it('«Do something» never offers what only «Ask me first» may do (cancelling a booking)', async () => {
    const cancel = { name: 'reservation.reservation.cancel', kind: 'command', app: 'reservation', app_name: 'Reservations', description: '', fields: [], outputs: [], assistant: true, ask_first: true };
    const catalog = { ...CATALOG, actions: [...CATALOG.actions, cancel] } as unknown as CatalogOut;
    const step: Step = { id: 's1', kind: 'command', operation: '', params: {} };
    const m = await mountFlow(StepNode, { props: { step, index: 0, steps: [step], catalog, open: true, errors: {}, choices: [], pick: async () => 'input.name' } });
    expect((m.wrapper.findComponent(Combo).props('options') as { id: string }[]).map((option) => option.id)).toEqual(['task.task.create']);
  });

  it('fills what the action asks for: the required always, the rest when added', async () => {
    const s = await setup({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Hi' } });
    const boxes = () => s.wrapper.findAllComponents(ValueBox).map((box) => [box.props('label'), box.props('required'), box.props('modelValue')]);
    expect(boxes()).toEqual([['Title', true, 'Hi']]);
    await ionValue(s.find('flow-step-addinfo-s1').element, 'priority');
    expect(s.emitted().at(-1)).toEqual({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Hi', priority: '' } });
    s.wrapper.findAllComponents(ValueBox)[0].vm.$emit('update:modelValue', 'Call {{input.name}}');
    expect(s.emitted().at(-1)).toEqual({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Call {{input.name}}' } });
  });

  it('«Add information» offers a record taken by its id or by its words once, and keeps an inserted id by its id (hub#2729)', async () => {
    const twin = (name: string) => ({ name, type: name.endsWith('_id') ? 'uuid' : 'string', required: false, description: '', choices: [], by_id: name.endsWith('_id') ? null : `${name}_id` });
    const fields = [...CATALOG.actions[0].fields, ...['project_id', 'project', 'parent_id', 'parent'].map(twin)];
    const catalog = { ...CATALOG, actions: [{ ...CATALOG.actions[0], fields }] } as CatalogOut;
    const step: Step = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Hi' } };
    const m = await mountFlow(StepNode, { props: { step, index: 0, steps: [step], catalog, open: true, errors: {}, choices: [], pick: async () => null } });
    const offered = m.find('flow-step-addinfo-s1').findAll('ion-select-option').map((option) => option.text());
    expect(offered).toEqual(['Priority', 'Description', 'Project', 'Parent']);

    await m.wrapper.setProps({ step: { ...step, params: { title: 'Hi', project: '' } } });
    const project = m.wrapper.findAllComponents(ValueBox)[1];
    expect(project.props('label')).toBe('Project');
    project.vm.$emit('update:modelValue', 'input.project_id');
    const emitted = (m.wrapper.emitted('update:step') ?? []).map(([value]) => value);
    expect(emitted.at(-1)).toEqual({ ...step, params: { title: 'Hi', project_id: 'input.project_id' } });
  });

  it('a datum whose name means something else in another app goes by the word of its own, in the form and in «Add information» (FLOW-F11)', async () => {
    const datum = (name: string) => ({ name, type: 'string', required: false, description: '', choices: [] });
    const catalog = { ...CATALOG, actions: [{ ...CATALOG.actions[1], name: 'email_inbox.conversation.list', fields: [datum('order'), datum('search')] }] } as CatalogOut;
    const step: Step = { id: 's1', kind: 'query', operation: 'email_inbox.conversation.list', params: {}, result: 'first' };
    const m = await mountFlow(StepNode, { locale: 'es', props: { step, index: 0, steps: [step], catalog, open: true, errors: {}, choices: [], pick: async () => null } });
    const offered = m.find('flow-step-addinfo-s1').findAll('ion-select-option').map((option) => option.text());
    expect(offered).toContain('Orden');
    expect(offered).not.toContain('Pedido');
    await m.wrapper.setProps({ step: { ...step, params: { order: '' } } });
    expect(m.wrapper.findAllComponents(ValueBox).map((box) => box.props('label'))).toEqual(['Orden']);
  });

  it('a record whose words are not named after its id is one datum, painted by its words when kept by its id (hub#2884)', async () => {
    const fields = [
      { name: 'id', type: 'uuid', required: false, description: '', choices: [], by_id: null },
      { name: 'task', type: 'string', required: false, description: '', choices: [], by_id: 'id' },
    ];
    const catalog = { ...CATALOG, actions: [{ ...CATALOG.actions[0], name: 'task.task.complete', fields }] } as CatalogOut;
    const step: Step = { id: 's1', kind: 'command', operation: 'task.task.complete', params: {} };
    const m = await mountFlow(StepNode, { props: { step, index: 0, steps: [step], catalog, open: true, errors: {}, choices: [], pick: async () => null } });
    expect(m.find('flow-step-addinfo-s1').findAll('ion-select-option').map((option) => option.text())).toEqual(['Task']);

    await m.wrapper.setProps({ step: { ...step, params: { id: 'steps.s0.id' } } });
    expect(m.wrapper.findAllComponents(ValueBox).map((box) => box.props('label'))).toEqual(['Task']);
  });

  it('an optional field with a closed list offers its values in words, never as the action keeps them, and can be taken out (hub#2729)', async () => {
    const s = await setup({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Hi', priority: 'high' } });
    const priority = s.wrapper.findAllComponents(ValueBox)[1];
    expect(priority.props('options')).toEqual([
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
      { value: 'urgent', label: 'Urgent' },
    ]);
    expect(priority.props('helper')).toBeUndefined();
    expect(internalCodesIn(screenText(s.wrapper), catalogNames(CATALOG))).toEqual([]);
    await click(s.find('flow-step-unparam-s1-priority').element);
    expect(s.emitted().at(-1)).toEqual({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Hi' } });
  });

  it('under a datum goes nothing of what the action tells the assistant about it, in English as in Spanish (hub#5435)', async () => {
    const internal = 'Only active (true) or inactive (false) customers; the day it is due (YYYY-MM-DD), by its id.';
    const active = { name: 'is_active', type: 'boolean', required: false, description: internal, choices: [] };
    const catalog = { ...CATALOG, actions: [{ ...CATALOG.actions[0], fields: [...CATALOG.actions[0].fields, active] }] } as CatalogOut;
    const step: Step = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Hi', is_active: true } };
    for (const locale of ['en', 'es'] as const) {
      const m = await mountFlow(StepNode, { locale, props: { step, index: 0, steps: [step], catalog, open: true, errors: {}, choices: [], pick: async () => null } });
      expect(m.wrapper.findAllComponents(ValueBox).map((box) => box.props('helper')), locale).toEqual([undefined, undefined]);
      expect(m.wrapper.text(), locale).not.toContain('(true)');
      expect(m.wrapper.text(), locale).not.toContain('What has to be done.');
    }
  });

  it('a yes-or-no field offers Yes and No, never the text «true»', async () => {
    const urgent = { name: 'urgent', type: 'boolean', required: false, description: '', choices: [] };
    const catalog = { ...CATALOG, actions: [{ ...CATALOG.actions[0], fields: [...CATALOG.actions[0].fields, urgent] }] } as CatalogOut;
    const step: Step = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Hi', urgent: true } };
    const m = await mountFlow(StepNode, { props: { step, index: 0, steps: [step], catalog, open: true, errors: {}, choices: [], pick: async () => null } });
    expect(m.wrapper.findAllComponents(ValueBox)[1].props('options')).toEqual([
      { value: true, label: 'Yes' },
      { value: false, label: 'No' },
    ]);
  });

  it('«Look something up» offers only the reads, in words with their app (hub#2599)', async () => {
    const s = await setup({ id: 's1', kind: 'query', operation: '', params: {}, result: 'first' });
    expect(s.wrapper.findComponent(Combo).props('options')).toEqual([{ id: 'customer.customer.detail', label: 'Read a customer', hint: 'Customers' }]);
  });

  it('«Look something up» chooses a read and what to keep', async () => {
    const s = await setup({ id: 's1', kind: 'query', operation: 'customer.customer.detail', params: {}, result: 'first' });
    expect(s.find('flow-step-open-s1').text()).toBe('Look up: Read a customer');
    await ionValue(s.find('flow-step-result-s1').element, 'count');
    expect(s.emitted().at(-1)).toMatchObject({ result: 'count' });
    expect(s.find('flow-step-queryhint-s1').exists()).toBe(true);
  });

  it('a step of an app that is off says so in place, in its language, until the app is on again (hub#1054)', async () => {
    const step: Step = { id: 's1', kind: 'command', operation: 'task.task.create', params: {} };
    const off = { events: [], actions: [], off_apps: [{ app: 'task', app_name: 'Tasks' }] } as unknown as CatalogOut;
    const s = await mountFlow(StepNode, { props: { step, index: 0, steps: [step], catalog: off, open: true, errors: {}, choices: [], pick: async () => '' } });
    expect(s.wrapper.findComponent(Combo).props('errorText')).toBe('Its app, Tasks, is off in this business: turn it on in Apps, or choose another action.');
    const es = await mountFlow(StepNode, {
      locale: 'es',
      props: { step, index: 0, steps: [step], catalog: { ...off, off_apps: [{ app: 'task', app_name: 'Tareas' }] }, open: true, errors: {}, choices: [], pick: async () => '' },
    });
    expect(es.wrapper.findComponent(Combo).props('errorText')).toBe('Su app, Tareas, está apagada en este negocio: enciéndela en Apps o elige otra acción.');
    await s.wrapper.setProps({ catalog: CATALOG });
    expect(s.wrapper.findComponent(Combo).props('errorText')).toBeFalsy();
  });

  it('shows the server’s refusal next to the action and removes the step', async () => {
    const s = await setup({ id: 's1', kind: 'command', operation: 'spa.sauna.heat', params: {} }, true, {
      'steps.0.operation': 'That action does not exist in this business: “heat (sauna)”.',
    });
    expect(s.wrapper.findComponent(Combo).props('errorText')).toBe('That action does not exist in this business: “heat (sauna)”.');
    await click(s.find('flow-step-remove-s1').element);
    expect(s.wrapper.emitted('remove')).toHaveLength(1);
  });

  it('closed, only its line shows; a tap opens it', async () => {
    const s = await setup({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Hi' } }, false);
    expect(s.find('flow-step-panel-s1').exists()).toBe(false);
    await click(s.find('flow-step-open-s1').element);
    expect(s.wrapper.emitted('toggle')).toHaveLength(1);
  });

  // FLOW-F25: the options of a step, inside it, and what they say when it is closed.
  it('an action, a read and a wait carry «More options»; a condition does not', async () => {
    const command = await setup({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'x' } });
    expect(command.wrapper.findComponent(StepOptions).exists()).toBe(true);
    command.wrapper.findComponent(StepOptions).vm.$emit('update:step', { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'x' }, on_error: 'continue' });
    expect(command.emitted().at(-1)).toEqual({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'x' }, on_error: 'continue' });
    const wait = await setup({ id: 's1', kind: 'delay', seconds: 60 });
    expect(wait.wrapper.findComponent(StepOptions).exists()).toBe(true);
    const condition = await setup({ id: 's1', kind: 'condition', when: {} });
    expect(condition.wrapper.findComponent(StepOptions).exists()).toBe(false);
  });

  it('a closed step says its «Only if…» and that it carries on if it fails', async () => {
    const s = await setup({ id: 's1', kind: 'command', operation: 'task.task.create', params: {}, run_if: { 'input.total': { gt: 10000 } }, on_error: 'continue' }, false);
    expect(s.find('flow-step-summary-s1').text()).toBe('Only if: Total greater than 10000 · If it fails, it carries on');
    const plain = await setup({ id: 's1', kind: 'command', operation: 'task.task.create', params: {} }, false);
    expect(plain.find('flow-step-summary-s1').exists()).toBe(false);
  });

  // FLOW-F27: «Call another system» is a card named by its host; open, its form and its options.
  it('a call is a card named by its host that opens to its form and its options', async () => {
    const call: Step = { id: 's1', kind: 'http', method: 'POST', url: 'https://api.example.com/v1/x', headers: {}, body: '', timeout: 10, on_error: 'continue' };
    const closed = await setup(call, false);
    expect(closed.find('flow-step-open-s1').text()).toContain('Call api.example.com');
    expect(closed.find('flow-step-summary-s1').text()).toBe('If it fails, it carries on');
    const s = await setup(call);
    expect(s.wrapper.findComponent(HttpStepPanel).exists()).toBe(true);
    expect(s.wrapper.findComponent(StepOptions).exists()).toBe(true);
    s.wrapper.findComponent(HttpStepPanel).vm.$emit('update:step', { ...call, method: 'PUT' });
    expect(s.emitted().at(-1)).toMatchObject({ method: 'PUT' });
  });

  // FLOW-F28: «Ask someone first» is a card named by its question; open, its form and «Only if…» (it never fails).
  it('a question is a card named by what it asks that opens to its form', async () => {
    const question: Step = { id: 's1', kind: 'ask', title: 'Refund?', details: '', role: '', hours: 72, on_no: 'stop', on_timeout: 'no' };
    const closed = await setup(question, false);
    expect(closed.find('flow-step-open-s1').text()).toContain('Ask: Refund?');
    const s = await setup(question);
    expect(s.wrapper.findComponent(AskStepPanel).exists()).toBe(true);
    s.wrapper.findComponent(AskStepPanel).vm.$emit('update:step', { ...question, hours: 5 });
    expect(s.emitted().at(-1)).toMatchObject({ hours: 5 });
    expect(s.find('flow-step-onerror-s1').exists()).toBe(false);
  });

  it('«Send a message» opens its own form, not the list of actions (FLOW-F31)', async () => {
    const message: Step = { id: 's1', kind: 'command', operation: 'whatsapp_inbox.message.notify', params: { phone: 'input.phone', text: 'Hi' } };
    const s = await setup(message);
    expect(s.find('flow-step-open-s1').text()).toBe('Send a WhatsApp to a customer');
    expect(s.wrapper.findComponent(Combo).exists()).toBe(false);
    expect(s.wrapper.findComponent(MessageStepPanel).props('step')).toEqual(message);
    s.wrapper.findComponent(MessageStepPanel).vm.$emit('update:step', { ...message, params: { phone: 'input.phone', text: 'Hello' } });
    expect(s.emitted().at(-1)).toMatchObject({ params: { text: 'Hello' } });
    expect(s.wrapper.findComponent(StepOptions).exists()).toBe(true);
  });
  it('closed, «Ask the assistant» is named by its kind, with the start of what it asks beneath (hub#2850)', async () => {
    const prompt = 'A customer wrote on WhatsApp: {{input.customer_name}}. Find a free slot.\n\nNever book twice.';
    const step: Step = { id: 's9', kind: 'assistant', prompt, tools: [], mode: 'ask', max_rounds: 6 };
    const closed = (await setup(step, false)).find('flow-step-open-s9');
    expect(closed.find('.flow-card__title').text()).toBe('Ask the assistant');
    expect(closed.find('[data-testid=flow-step-prompt]').text().replace(/\s+/g, ' ')).toBe('A customer wrote on WhatsApp: “Customer name”. Find a free slot. Never book twice.');
    // Open, the whole of it is in its form: the line above says only what the step is.
    expect((await setup(step, true)).find('flow-step-open-s9').text()).toBe('Ask the assistant');
  });

  it('hands «Ask the assistant» what the app of its recipe fixes (FLOW-F36)', async () => {
    const step: Step = { id: 's9', kind: 'assistant', prompt: 'Help', tools: [], mode: 'ask', max_rounds: 6 };
    const fixedByApp = { app: 'reservation', app_name: 'Reservations', event: '', filter: [], pinned: { s9: { 'reservation.reservation.cancel': ['on_behalf_of'] } } };
    const m = await mountFlow(StepNode, {
      props: { step, index: 0, steps: [step], catalog: CATALOG, open: true, errors: {}, choices: [], pick: async () => null, fixedByApp },
    });
    expect(m.wrapper.findComponent(AssistantStepPanel).props('fixedByApp')).toEqual(fixedByApp);
  });

  it('the × of every kind of step and of an optional datum is only its icon, named and titled on hover (hub#2683)', async () => {
    const steps: Step[] = [
      { id: 's1', kind: 'delay', seconds: 60 },
      { id: 's1', kind: 'condition', when: {} },
      { id: 's1', kind: 'http', method: 'POST', url: 'https://api.example.com', headers: {}, body: '', timeout: 10, on_error: 'stop' },
      { id: 's1', kind: 'ask', title: 'Refund?', details: '', role: '', hours: 72, on_no: 'stop', on_timeout: 'no' },
      { id: 's1', kind: 'assistant', prompt: 'Help', tools: [], mode: 'ask', max_rounds: 6 },
      { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Hi', priority: 'high' } },
    ];
    for (const step of steps) {
      const s = await setup(step);
      const remove = s.find('flow-step-remove-s1');
      expect([remove.text(), remove.attributes('aria-label'), remove.attributes('title')], step.kind).toEqual(['', 'Remove this step', 'Remove this step']);
      await click(remove.element);
      expect(s.wrapper.emitted('remove'), step.kind).toHaveLength(1);
    }
    const unparam = (await setup(steps[5])).find('flow-step-unparam-s1-priority');
    expect([unparam.text(), unparam.attributes('aria-label'), unparam.attributes('title')]).toEqual(['', 'Remove this information', 'Remove this information']);
  });

  it('a datum the action asks for as a number is a figure, and no other (hub#4309)', async () => {
    const field = (name: string, type: string) => ({ name, type, required: true, description: '', choices: [] });
    const fields = [field('quantity', 'number'), field('title', 'string')];
    const catalog = { ...CATALOG, actions: [{ ...CATALOG.actions[0], fields }] } as unknown as CatalogOut;
    const step: Step = { id: 's1', kind: 'command', operation: CATALOG.actions[0].name, params: { quantity: 2.5, title: '2.5' } };
    const m = await mountFlow(StepNode, { locale: 'es', props: { step, index: 0, steps: [step], catalog, open: true, errors: {}, choices: [], pick: async () => null } });
    expect(m.wrapper.findAllComponents(ValueBox).map((box) => box.props('figure'))).toEqual([true, false]);
  });
});
