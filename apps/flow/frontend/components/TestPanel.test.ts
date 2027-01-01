// «Try it» (WORKBOOK FLOW-F13): what the automation would do with the last thing that really happened
// in this business, step by step, executing nothing — what would come out empty, what the action
// would refuse, where a condition would stop it, what it is not allowed yet —, with the editor's
// document as it is, saved or not.
import { describe, expect, it } from 'vitest';

import type { CatalogOut, TestOut } from '../../../../frontend/generated/operation-types/flow';
import { catalogNames, internalCodesIn, screenText } from '../__tests__/internal-codes';
import { click, mountFlow, settle, whatsappReceived } from '../__tests__/mount-flow';
import TestPanel from './TestPanel.vue';

const CATALOG = {
  events: [{ name: 'sale.sale.completed', app: 'sale', app_name: 'Sales' }],
  actions: [{ name: 'task.task.create', kind: 'command', app: 'task', app_name: 'Tasks', description: '', fields: [], outputs: [] }],
} as unknown as CatalogOut;

const DOC = {
  name: 'Big sale',
  enabled: false,
  trigger: { kind: 'event' as const, event: 'sale.sale.completed' },
  steps: [
    { id: 's1', kind: 'condition' as const, when: { 'input.total': { gte: 10000 } } },
    { id: 's2', kind: 'delay' as const, seconds: 3600, pinned: [] },
    { id: 's3', kind: 'command' as const, operation: 'task.task.create', params: { title: 'Hi {{input.customer_name}}' } },
  ],
};

const ANSWER: TestOut = {
  sample: { found: true, event: 'sale.sale.completed', at: '2026-10-15T10:00:00+02:00', payload: { total: 12500 }, amounts: { 'input.total': '€125.00' }, kinds: {} },
  starts: true,
  trigger_failed: [],
  steps: [
    { id: 's1', kind: 'condition', outcome: 'would_run', operation: '', params: {}, empty: [], unknown: [], errors: {}, failed: [], seconds: null, pinned: [] },
    { id: 's2', kind: 'delay', outcome: 'waits', operation: '', params: {}, empty: [], unknown: [], errors: {}, failed: [], seconds: 3600, pinned: [] },
    {
      id: 's3',
      kind: 'command',
      outcome: 'refused',
      operation: 'task.task.create',
      params: { title: 'Hi ' },
      empty: ['title'],
      unknown: [],
      errors: { priority: 'Input should be low, medium, high or urgent' },
      failed: [],
      seconds: null,
      pinned: [],
    },
  ],
};

async function setup(answer: [number, unknown] = [200, ANSWER], flowId: string | null = 'f1') {
  const m = await mountFlow(TestPanel, { props: { document: DOC, flowId, catalog: CATALOG }, answers: { '/api/flow/flows/test': answer } });
  await settle();
  return m;
}

describe('TestPanel', () => {
  it('says a value of a closed list it would send by its words, and a step by what it does, never by its id (hub#2729)', async () => {
    const priority = { name: 'priority', type: 'choice', required: false, description: '', choices: ['low', 'medium', 'high', 'urgent'] };
    const catalog = { ...CATALOG, actions: [{ ...CATALOG.actions[0], fields: [priority] }] } as unknown as CatalogOut;
    const would = { ...ANSWER.steps[2], outcome: 'would_run' as const, params: { title: 'Hi', priority: 'high' }, empty: [], errors: {} };
    const gone = { ...would, id: 's9' };
    const answer = { ...ANSWER, steps: [would, gone] };
    const m = await mountFlow(TestPanel, { props: { document: DOC, flowId: 'f1', catalog }, answers: { '/api/flow/flows/test': [200, answer] }, locale: 'es' });
    await settle();
    expect(m.find('flow-test-step-s3').text()).toContain('PrioridadAlta');
    expect(m.find('flow-test-step-s9').find('strong').text()).toBe('Hacer algo');
    expect(internalCodesIn(screenText(m.find('flow-test-step-s9')), catalogNames(catalog))).toEqual([]);
  });

  it('says a yes or a no it would send as Yes or No, as the editor chose it, never as the action keeps it (hub#3340)', async () => {
    const LIST = 'customer.customer.list';
    const fields = [
      { name: 'search', type: 'string', required: false, description: '', choices: [] },
      { name: 'active', type: 'boolean', required: false, description: '', choices: [] },
    ];
    const catalog = { ...CATALOG, actions: [{ ...CATALOG.actions[0], name: LIST, kind: 'query', app: 'customer', fields }] } as unknown as CatalogOut;
    const document = { ...DOC, steps: [{ id: 's1', kind: 'query' as const, operation: LIST, params: { search: 'Ana', active: true }, result: 'first' as const }] };
    const step = { ...ANSWER.steps[2], id: 's1', kind: 'query', outcome: 'would_run' as const, operation: LIST, empty: [], errors: {} };
    const answer = { ...ANSWER, steps: [{ ...step, params: { search: 'Ana', active: true } }, { ...step, id: 's2', params: { active: false } }] };
    const m = await mountFlow(TestPanel, { props: { document, flowId: 'f1', catalog }, answers: { '/api/flow/flows/test': [200, answer] }, locale: 'es' });
    await settle();
    expect(m.find('flow-test-step-s1').findAll('.flow-test__value').map((row) => row.text())).toEqual(['BúsquedaAna', 'ActivoSí']);
    expect(m.find('flow-test-step-s2').findAll('.flow-test__value').map((row) => row.text())).toEqual(['ActivoNo']);
    expect(internalCodesIn(screenText(m.wrapper), catalogNames(catalog))).toEqual([]);
  });

  it('says a figure with decimals it would send as the language writes it, and what goes to another system as it goes', async () => {
    const would = { ...ANSWER.steps[2], outcome: 'would_run' as const, params: { quantity: '9.750', price: 2.5 }, empty: [], errors: {} };
    const call = { ...would, id: 's4', kind: 'http' as const, outcome: 'would_call' as const, operation: '', params: { host: 'https://api.example.com', body: '2.5' } };
    const m = await mountFlow(TestPanel, { props: { document: DOC, flowId: 'f1', catalog: CATALOG }, answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [would, call] }] }, locale: 'es' });
    await settle();
    const said = m.find('flow-test-step-s3').text();
    expect(said).toContain('9,75');
    expect(said).toContain('2,5');
    expect(m.find('flow-test-step-s4').text()).toContain('2.5');
  });

  // hub#4327 (FLOW-F13): the customer of the event a step would send was said by its internal id.
  it('leaves out the reference of a record a step would send, and says the rest; a call says what it sends', async () => {
    const id = '01a2a748-e608-71f1-99bb-e3872f12a695';
    const would = { ...ANSWER.steps[2], outcome: 'would_run' as const, params: { title: 'Hi', customer_id: id }, empty: [], errors: {} };
    const call = { ...would, id: 's4', kind: 'http' as const, outcome: 'would_call' as const, operation: '', params: { host: 'https://api.example.com', body: id } };
    const m = await mountFlow(TestPanel, { props: { document: DOC, flowId: 'f1', catalog: CATALOG }, answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [would, call] }] }, locale: 'es' });
    await settle();
    const step = m.find('flow-test-step-s3');
    expect(step.findAll('.flow-test__value').map((row) => row.text())).toEqual(['TítuloHi']);
    expect(internalCodesIn(screenText(step), catalogNames(CATALOG))).toEqual([]);
    expect(m.find('flow-test-step-s4').text()).toContain(id);
  });

  // hub#3340: a WhatsApp template showed as {"name":…,"language":…,"variables":[…]}, and a datum with parts as code.
  it('says a template it would send by its text with the data in it, and a datum with parts by each of them', async () => {
    const NOTIFY = 'whatsapp_inbox.message.notify';
    const template = { name: 'recordatorio', language: 'es', variables: ['Ana', 'mañana'] };
    const notify = { ...ANSWER.steps[2], id: 's1', outcome: 'would_run' as const, operation: NOTIFY, params: { phone: '+34600111222', template }, empty: [], errors: {} };
    const days = { ...notify, id: 's2', operation: 'schedule.week.set_days', params: { days: [{ is_open: true, start_time: '09:00' }] } };
    const document = { ...DOC, steps: [{ id: 's1', kind: 'command' as const, operation: NOTIFY, params: { phone: 'input.phone', template } }] };
    const m = await mountFlow(TestPanel, { props: { document, flowId: 'f1', catalog: CATALOG }, answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [notify, days] }] }, locale: 'es' });
    await settle();
    const values = (id: string) => m.find(`flow-test-step-${id}`).findAll('.flow-test__value').map((row) => row.text());
    await m.live();
    expect(m.params('whatsapp_inbox.template.list')).toEqual([{ fillable: true, limit: 100 }]);
    expect(values('s1')).toEqual(['Teléfono+34600111222', 'Plantillarecordatorio · Ana, mañana']);
    const body = { id: 't1', name: 'recordatorio', language: 'es', category: 'UTILITY', status: 'APPROVED', body: 'Hola {{1}}, te esperamos {{2}}.', variables: 2 };
    await m.result('whatsapp_inbox.template.list', { rows: [body], total: 1, limit: 100, offset: 0 });
    expect(values('s1')).toEqual(['Teléfono+34600111222', 'PlantillaHola Ana, te esperamos mañana.']);
    expect(values('s2')).toEqual(['DíasAbierto: Sí · Hora de inicio: 09:00']);
    expect(internalCodesIn(screenText(m.wrapper), catalogNames(CATALOG))).toEqual([]);
  });

  it('waits for the catalog before it says what it would send: a value of a closed list is never said as the action keeps it', async () => {
    const priority = { name: 'priority', type: 'choice', required: false, description: '', choices: ['low', 'medium', 'high', 'urgent'] };
    const catalog = { ...CATALOG, actions: [{ ...CATALOG.actions[0], fields: [priority] }] } as unknown as CatalogOut;
    const would = { ...ANSWER.steps[2], outcome: 'would_run' as const, params: { title: 'Hi', priority: 'high' }, empty: [], errors: {} };
    const m = await mountFlow(TestPanel, { props: { document: DOC, flowId: 'f1', catalog: null }, answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [would] }] }, locale: 'es' });
    await settle();
    expect(m.wrapper.find('[data-testid="flow-test-loading"]').exists()).toBe(true);
    expect(m.wrapper.text()).not.toContain('high');
    await m.wrapper.setProps({ catalog });
    expect(m.wrapper.find('[data-testid="flow-test-loading"]').exists()).toBe(false);
    expect(m.find('flow-test-step-s3').text()).toContain('PrioridadAlta');
  });

  it('asks the server with the editor’s document and the saved automation’s permissions', async () => {
    const m = await setup();
    const [call] = m.sent();
    expect([call.method, call.path, call.query.id]).toEqual(['GET', '/api/flow/flows/test', 'f1']);
    expect(JSON.parse(call.query.document as string)).toEqual({ trigger: DOC.trigger, steps: DOC.steps });
  });

  it('says nothing is real and what it tries with', async () => {
    const m = await setup();
    expect(m.find('flow-test-banner').text()).toContain('None of this is real.');
    expect(m.find('flow-test-sample').text()).toMatch(/^With what really happened the last time: a sale is charged \(/);
  });

  it('walks the steps: what each would do, what comes out empty and what would be refused', async () => {
    const m = await setup();
    expect(m.find('flow-test-step-s1').attributes('data-outcome')).toBe('would_run');
    expect(m.find('flow-test-step-s2').text()).toContain('Would wait 1 hour');
    const task = m.find('flow-test-step-s3');
    expect(task.attributes('data-outcome')).toBe('refused');
    expect(task.text()).toContain('They would refuse it');
    expect(task.text()).toContain('Would arrive empty: Title');
    expect(task.text()).toContain('Priority: Input should be low, medium, high or urgent');
  });

  it('names each datum of a step and of a fixed datum by the word of its own app (FLOW-F11)', async () => {
    const LIST = 'email_inbox.conversation.list';
    const order = { name: 'order', type: 'string', required: false, description: '', choices: [] };
    const catalog = { ...CATALOG, actions: [...CATALOG.actions, { ...CATALOG.actions[0], name: LIST, kind: 'query', app: 'email_inbox', fields: [order] }] } as unknown as CatalogOut;
    const list = { id: 's3', kind: 'query' as const, operation: LIST, params: { order: '{{input.order}}' }, result: 'first' as const };
    const would = { ...ANSWER.steps[2], kind: 'query', operation: LIST, params: { order: 'soon' }, empty: ['order'], unknown: ['order'], errors: { order: 'Not an order' } };
    const assistant = { id: 's4', kind: 'assistant' as const, prompt: 'Help', tools: [LIST], mode: 'ask' as const, max_rounds: 6 };
    const asks = {
      ...ANSWER.steps[0],
      id: 's4',
      kind: 'assistant',
      outcome: 'would_ask_assistant' as const,
      params: { prompt: 'Help', tools: [LIST], mode: 'ask' },
      pinned: [{ tool: LIST, field: 'order', said: null, state: 'empty' as const }, { tool: LIST, field: 'order', said: null, state: 'unknown' as const }],
    };
    const m = await mountFlow(TestPanel, {
      locale: 'es',
      props: { document: { ...DOC, steps: [list, assistant] }, flowId: 'f1', catalog },
      answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [would, asks] }] },
    });
    await settle();
    const step = m.find('flow-test-step-s3').text();
    expect(step).toContain('Ordensoon');
    expect(step).toContain('Saldría vacío: Orden');
    expect(step).toContain('Orden: Not an order');
    expect(step).not.toContain('Pedido');
    expect(m.find(`flow-test-pinnedempty-s4-${LIST}`).text()).toContain('«Orden»');
    expect(m.find('flow-test-pinnedunknown-s4').text()).toContain('› Orden');
  });

  it('says when it would not even start, and when nothing like it happened lately', async () => {
    const m = await setup([200, { ...ANSWER, starts: false, trigger_failed: [{ path: 'input.total', op: 'gte', value: 10000 }], sample: { ...ANSWER.sample } }]);
    expect(m.find('flow-test-notstart').text()).toContain('It would not even start');
    expect(m.find('flow-test-notstart').text()).toContain('Total greater than or equal to 10000');
    const none = await setup([200, { ...ANSWER, sample: { found: false, event: 'sale.sale.completed', at: null, payload: {}, amounts: {} } }]);
    expect(none.find('flow-test-sample').text()).toBe('This has not happened in your business lately, so it walks the steps with nothing in.');
  });

  // hub#3348 (FLOW-F10, F13): the last WhatsApp message was one the business sent, so «WhatsApp → booked appointment»
  // would not start: its «Only when…» and a condition on the same datum are said by the words its app gives the values.
  it('a value the event lists is said by its words when it would not start, and in a condition that stops it', async () => {
    const listed = whatsappReceived('es');
    const received = listed.name;
    const catalog = { ...CATALOG, events: [...CATALOG.events, listed] } as unknown as CatalogOut;
    const document = { ...DOC, trigger: { kind: 'event' as const, event: received }, steps: [{ id: 's1', kind: 'condition' as const, when: { 'input.source': { eq: 'live' } } }] };
    const answer = {
      ...ANSWER,
      starts: false,
      sample: { ...ANSWER.sample, event: received },
      trigger_failed: [{ path: 'input.direction', op: 'eq', value: 'inbound' }],
      steps: [{ ...ANSWER.steps[0], outcome: 'stops_here', failed: [{ path: 'input.source', op: 'eq', value: 'live' }] }],
    };
    const m = await mountFlow(TestPanel, { locale: 'es', props: { document, flowId: 'f1', catalog }, answers: { '/api/flow/flows/test': [200, answer] } });
    await settle();
    expect(m.find('flow-test-notstart').text()).toContain('Dirección igual a Del cliente');
    expect(m.find('flow-test-step-s1').text()).toContain('Origen igual a En vivo');
    expect(internalCodesIn(screenText(m.wrapper), catalogNames(catalog))).toEqual([]);
  });

  it('a failure says why and tries again', async () => {
    const m = await setup([422, { error: { code: 'invalid_payload', message: 'Bad document' } }]);
    expect(m.find('flow-test-error').text()).toContain('Bad document');
    m.answerBy({ '/api/flow/flows/test': [200, ANSWER] });
    await click(m.find('flow-test-again').element);
    await settle();
    expect(m.find('flow-test-step-s3').exists()).toBe(true);
  });
});

describe('TestPanel: what each kind of step would do', () => {
  it('an action that needs a person is said to be no automation’s', async () => {
    const step = { ...ANSWER.steps[2], outcome: 'high_risk' as const, operation: 'sale.order.void' };
    const m = await setup([200, { ...ANSWER, steps: [step] }]);
    expect(m.find('flow-test-step-s3').text()).toContain('needs a person in front: an automation cannot do it');
  });

  // FLOW-F27: a call says where it would go and with what (secrets as ••••), never calling.
  it('a call says where it would go and with what, and names the call when it is not allowed yet', async () => {
    const call = { id: 's4', kind: 'http' as const, method: 'POST' as const, url: 'https://api.example.com/v1/x', headers: { Authorization: 'Bearer {{secret.KEY}}' }, body: '', timeout: 10 };
    const step = {
      ...ANSWER.steps[2],
      id: 's4',
      kind: 'http',
      outcome: 'would_call' as const,
      operation: '',
      empty: [],
      errors: {},
      params: { method: 'POST', url: 'https://api.example.com/v1/x', headers: { Authorization: 'Bearer ••••' }, body: '', host: 'api.example.com' },
    };
    const m = await mountFlow(TestPanel, {
      props: { document: { ...DOC, steps: [call] }, flowId: 'f1', catalog: CATALOG },
      answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [step] }] },
    });
    await settle();
    const text = m.find('flow-test-step-s4').text();
    expect(text).toContain('Call api.example.com');
    expect(text).toContain('Would call api.example.com');
    expect(text).toContain('Bearer ••••');
    expect(text).not.toContain('Host');
    // In words: the address, each header as «Name: value», and nothing empty.
    expect(text).toContain('Address');
    expect(text).not.toContain('Url');
    expect(text).toContain('Authorization: Bearer ••••');
    expect(text).not.toContain('{');
    expect(text).not.toContain('Body');
    const refused = await mountFlow(TestPanel, {
      props: { document: { ...DOC, steps: [call] }, flowId: 'f1', catalog: CATALOG },
      answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [{ ...step, outcome: 'not_allowed' }] }] },
    });
    await settle();
    expect(refused.find('flow-test-step-s4').text()).toContain('you have not allowed it “Call api.example.com” yet');
  });

  it.each([
    ['en', 'Comes from an earlier step that has not run: Address, Headers, What it sends'],
    ['es', 'Sale de un paso anterior que no ha corrido: Dirección, Cabeceras, Qué envía'],
  ] as const)('a call names what depends on a step that has not run as the editor names its fields, in %s', async (locale, said) => {
    const call = { id: 's4', kind: 'http' as const, method: 'POST' as const, url: 'https://api.example.com/{{steps.s1.id}}', headers: { 'X-Name': '{{steps.s1.name}}' }, body: '{{steps.s1.name}}', timeout: 10 };
    const step = { ...ANSWER.steps[0], id: 's4', kind: 'http' as const, outcome: 'cannot_tell' as const, unknown: ['url', 'headers', 'body'] };
    const sent = { ...step, outcome: 'would_call' as const, unknown: [], params: { method: 'POST', body: 'Ana', host: 'api.example.com' } };
    const m = await mountFlow(TestPanel, {
      locale,
      props: { document: { ...DOC, steps: [call] }, flowId: 'f1', catalog: CATALOG },
      answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [step, { ...sent, id: 's5' }] }] },
    });
    await settle();
    expect(m.find('flow-test-step-s4').find('.flow-test__note').text()).toBe(said);
    expect(m.find('flow-test-step-s5').findAll('.flow-test__key').map((key) => key.text())).toEqual(locale === 'es' ? ['Método', 'Qué envía'] : ['Method', 'What it sends']);
    expect(internalCodesIn(screenText(m.wrapper), catalogNames(CATALOG))).toEqual([]);
  });

  it('says why an action would refuse its data as a whole without naming a field, and one inside a list by its words', async () => {
    const errors = { __all__: 'Say which one.', 'lines.0.title': 'It is empty.' };
    const m = await setup([200, { ...ANSWER, steps: [{ ...ANSWER.steps[2], empty: [], errors }] }]);
    expect(m.find('flow-test-step-s3').findAll('.flow-test__bad').map((line) => line.text())).toEqual(['Say which one.', 'Lines › 1 › Title: It is empty.']);
  });

  // FLOW-F28: a question says who it would ask and what, never asking.
  it('a question says who it would ask, for how long, and what', async () => {
    const question = { id: 's5', kind: 'ask' as const, title: 'Refund {{input.total}}?', details: '', role: 'manager' as const, hours: 24, on_no: 'stop' as const, on_timeout: 'no' as const };
    const step = { ...ANSWER.steps[2], id: 's5', kind: 'ask', outcome: 'would_ask' as const, operation: '', empty: [], errors: {}, params: { title: 'Refund 12500?', details: '', role: 'manager', hours: 24 } };
    const m = await mountFlow(TestPanel, {
      props: { document: { ...DOC, steps: [question] }, flowId: 'f1', catalog: CATALOG },
      answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [step] }] },
    });
    await settle();
    const text = m.find('flow-test-step-s5').text();
    expect(text).toContain('Would ask the managers and wait up to 24 hours');
    expect(text).toContain('Refund 12500?');
    expect(text).not.toContain('Hours');
  });

  it.each([
    ['en', 'The question', 'Would arrive empty: Details', 'Comes from an earlier step that has not run: The question', 'Comes from an earlier step that has not run: What to ask it'],
    ['es', 'La pregunta', 'Saldría vacío: Detalles', 'Sale de un paso anterior que no ha corrido: La pregunta', 'Sale de un paso anterior que no ha corrido: Qué le pides'],
  ] as const)('a question and a request to the assistant name their texts as the editor does, in %s', async (locale, title, empty, unknown, prompt) => {
    const question = { id: 's5', kind: 'ask' as const, title: 'Greet {{steps.s1.name}}?', details: '{{input.note}}', role: 'admin' as const, hours: 2, on_no: 'stop' as const, on_timeout: 'no' as const };
    const assistant = { id: 's7', kind: 'assistant' as const, prompt: 'Write to {{steps.s1.name}}', tools: [], mode: 'ask' as const, max_rounds: 6 };
    const asks = { ...ANSWER.steps[0], id: 's5', kind: 'ask' as const, outcome: 'would_ask' as const, params: { details: '', role: 'admin', hours: 2 }, empty: ['details'], unknown: ['title'] };
    const known = { ...asks, id: 's6', params: { title: 'Greet Ana?', details: '', role: 'admin', hours: 2 }, empty: [], unknown: [] };
    const told = { ...ANSWER.steps[0], id: 's7', kind: 'assistant' as const, outcome: 'cannot_tell' as const, unknown: ['prompt'] };
    const m = await mountFlow(TestPanel, {
      locale,
      props: { document: { ...DOC, steps: [question, { ...question, id: 's6' }, assistant] }, flowId: 'f1', catalog: CATALOG },
      answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [asks, known, told] }] },
    });
    await settle();
    const step = m.find('flow-test-step-s5');
    expect(step.find('.flow-test__note').text()).toBe(unknown);
    expect(step.find('.flow-test__bad').text()).toBe(empty);
    // A text with nothing in it has no row of its own.
    expect(step.findAll('.flow-test__value')).toHaveLength(0);
    expect(m.find('flow-test-step-s6').findAll('.flow-test__value').map((row) => row.findAll('span').map((part) => part.text()))).toEqual([[title, 'Greet Ana?']]);
    expect(m.find('flow-test-step-s7').find('.flow-test__note').text()).toBe(prompt);
  });

  it('a question says its hours in the singular or the plural', async () => {
    const question = { id: 's5', kind: 'ask' as const, title: 'Refund?', details: '', role: 'manager' as const, hours: 1, on_no: 'stop' as const, on_timeout: 'no' as const };
    const said = async (hours: number, locale: 'en' | 'es') => {
      const step = { ...ANSWER.steps[2], id: 's5', kind: 'ask', outcome: 'would_ask' as const, operation: '', empty: [], errors: {}, params: { title: 'Refund?', details: '', role: 'manager', hours } };
      const m = await mountFlow(TestPanel, {
        locale,
        props: { document: { ...DOC, steps: [{ ...question, hours }] }, flowId: 'f1', catalog: CATALOG },
        answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [step] }] },
      });
      await settle();
      return m.find('flow-test-step-s5').element.querySelector('.flow-test__verdict')?.textContent;
    };
    expect(await said(1, 'en')).toBe('Would ask the managers and wait up to 1 hour');
    expect(await said(2, 'en')).toBe('Would ask the managers and wait up to 2 hours');
    expect(await said(1, 'es')).toBe('Preguntaría a los encargados y esperaría hasta 1 hora');
    expect(await said(2, 'es')).toBe('Preguntaría a los encargados y esperaría hasta 2 horas');
  });

  // FLOW-F37: the data a step fixes, each with the value it would have, and the tool that would not be used because
  // one would be empty.
  it('an assistant step says each fixed datum with its value, and which tool would not be used', async () => {
    const CANCEL = 'reservation.reservation.cancel';
    const UPDATE = 'reservation.reservation.update';
    const assistant = { id: 's1', kind: 'assistant' as const, prompt: 'Help', tools: [CANCEL, UPDATE], mode: 'ask' as const, max_rounds: 6 };
    const step = {
      ...ANSWER.steps[0],
      id: 's1',
      kind: 'assistant',
      outcome: 'would_ask_assistant' as const,
      params: { prompt: 'Help', tools: [CANCEL, UPDATE], mode: 'ask' },
      pinned: [
        { tool: CANCEL, field: 'on_behalf_of', said: null, state: 'empty' as const },
        { tool: CANCEL, field: 'reason', said: { name: 'reason', label: 'Reason', kind: 'text' as const, value: 'Asked by WhatsApp' }, state: 'filled' as const },
        { tool: UPDATE, field: 'on_behalf_of', said: null, state: 'unknown' as const },
      ],
    };
    const mountIn = async (locale: 'en' | 'es') => {
      const m = await mountFlow(TestPanel, {
        locale,
        props: { document: { ...DOC, steps: [assistant] }, flowId: 'f1', catalog: CATALOG },
        answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [step] }] },
      });
      await settle();
      return m;
    };
    const m = await mountIn('en');
    const reason = m.find(`flow-test-pinned-s1-${CANCEL}-reason`);
    expect(reason.findAll('span').map((part) => part.text())).toEqual(['Cancel a reservation › Reason', 'Asked by WhatsApp']);
    expect(m.find(`flow-test-pinnedempty-s1-${CANCEL}`).text()).toBe(
      '“Cancel a reservation” would not be used: “On behalf of the customer”, fixed by this step, would be empty in this run.',
    );
    expect(m.find('flow-test-pinnedunknown-s1').text()).toBe('Comes from an earlier step that has not run: Change a reservation › On behalf of the customer');
    // An empty datum has no row of its own: its line says it.
    expect(m.wrapper.find(`[data-testid="flow-test-pinned-s1-${CANCEL}-on_behalf_of"]`).exists()).toBe(false);
    const es = await mountIn('es');
    expect(es.find(`flow-test-pinnedempty-s1-${CANCEL}`).text()).toBe(
      'No se usaría «Anular una reserva»: «En nombre del cliente», que fija este paso, estaría vacío en esta ejecución.',
    );
  });

  // FLOW-F13 as FLOW-F29: each fixed datum in the words of the card of the change (base's `fieldText`), as the server
  // says it for whoever tries it — a card by its name, a yes or no, an amount in the currency the server gives it,
  // with no live read of its own (opening the tab would reopen the page's stream) —; one the card leaves out (a
  // record they may not read) has no row: never its id.
  it('says each fixed datum as the card of the change says it, and leaves out what the card leaves out', async () => {
    const CANCEL = 'reservation.reservation.cancel';
    const UPDATE = 'reservation.reservation.update';
    const assistant = { id: 's1', kind: 'assistant' as const, prompt: 'Help', tools: [CANCEL, UPDATE], mode: 'ask' as const, max_rounds: 6 };
    const filled = (tool: string, field: string, said: Record<string, unknown> | null) => ({ tool, field, said, state: 'filled' as const });
    const step = {
      ...ANSWER.steps[0],
      id: 's1',
      kind: 'assistant',
      outcome: 'would_ask_assistant' as const,
      params: { prompt: 'Help', tools: [CANCEL, UPDATE], mode: 'ask' },
      pinned: [
        filled(CANCEL, 'on_behalf_of', { name: 'on_behalf_of', label: 'On behalf of the customer', kind: 'text', value: 'Lucía Pérez' }),
        filled(CANCEL, 'amount', { name: 'amount', label: 'Amount', kind: 'money', value: 1500, money: { currency: 'EUR', decimals: 2 } }),
        filled(UPDATE, 'no_table', { name: 'no_table', label: 'No table', kind: 'bool', value: true }),
        filled(UPDATE, 'on_behalf_of', null),
      ],
    };
    const m = await mountFlow(TestPanel, {
      props: { document: { ...DOC, steps: [assistant] }, flowId: 'f1', catalog: CATALOG },
      answers: { '/api/flow/flows/test': [200, { ...ANSWER, steps: [step] }] },
    });
    await settle();
    expect(m.params('base.business.get')).toEqual([]);
    const value = (field: string, tool = CANCEL) => m.find(`flow-test-pinned-s1-${tool}-${field}`).findAll('span')[1].text();
    expect(value('on_behalf_of')).toBe('Lucía Pérez');
    expect(value('amount')).toBe('€15.00');
    expect(value('no_table', UPDATE)).toBe('Yes');
    expect(m.wrapper.find(`[data-testid="flow-test-pinned-s1-${UPDATE}-on_behalf_of"]`).exists()).toBe(false);
    expect(m.find('flow-test-step-s1').text()).not.toContain('null');
  });
});
