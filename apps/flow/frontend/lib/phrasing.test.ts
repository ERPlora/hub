// Words for what an automation does (WORKBOOK «Cómo son las páginas»): the events and actions of the
// active apps, its trigger, its steps, a condition and a wait, never a technical name where a phrase
// exists (a run's history is `history.test.ts`). Hand-written phrases for the known ones, composed for the rest.
import { describe, expect, it } from 'vitest';

import { TASK_LISTS, whatsappReceived } from '../__tests__/mount-flow';
import { phrasingIn } from '../__tests__/phrasing';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { CatalogOut } from '../../../../frontend/generated/operation-types/flow';
import type { LogEntry } from './history';
import { dataChoices, type Step } from './document';
import {
  actionLabel,
  describeClause,
  describeDelay,
  describeStep,
  describeTrigger,
  formatDate,
  eventLabel,
  fieldLabel,
  pathLabel,
  runStatusPill,
  statePill,
  type Phrasing,
} from './phrasing';
import { catalogOf } from '../__tests__/catalog';

const phrasing = (locale: 'en' | 'es' = 'en'): Phrasing => phrasingIn(locale, 'Europe/Madrid');


const CATALOG = catalogOf({
  off_apps: [],
  events: [
    { name: 'sale.sale.completed', app: 'sale', app_name: 'Sales' },
    { name: 'customer.group.deleted', app: 'customer', app_name: 'Customers' },
  ],
  actions: [
    { name: 'task.task.create', kind: 'command', app: 'task', app_name: 'Tasks', description: '', fields: [], outputs: ['id', 'number'] },
    { name: 'reservation.waitlist.convert', kind: 'command', app: 'reservation', app_name: 'Reservations', description: '', fields: [], outputs: [] },
    { name: 'customer.customer.detail', kind: 'query', app: 'customer', app_name: 'Customers', description: '', fields: [], outputs: ['name'] },
  ],
});

describe('events and actions in words', () => {
  it('every event and action of the Hub today has its phrase in Spanish, never English words', () => {
    const p = phrasing('es');
    expect(eventLabel('kitchen.ticket.ready', CATALOG, p)).toBe('una comanda está lista');
    expect(actionLabel('table.session.open', CATALOG, p)).toBe('Abrir una mesa');
    expect(actionLabel('reservation.waitlist.convert', CATALOG, phrasing())).toBe('Give a table to somebody on the waiting list');
    const flow = (es as { flow: { events: Record<string, string>; actions: Record<string, string> } }).flow;
    expect(Object.keys(flow.events).length).toBeGreaterThan(300);
    expect(Object.keys(flow.actions).length).toBeGreaterThan(450);
  });

  it('a known event has its phrase, in each language', () => {
    expect(eventLabel('sale.sale.completed', CATALOG, phrasing())).toBe('a sale is charged');
    expect(eventLabel('sale.sale.completed', CATALOG, phrasing('es'))).toBe('se cobra una venta');
  });

  it('another one is composed from its app, its subject and what happened', () => {
    // An event born after these words were written (none of the Hub's today) is composed.
    expect(eventLabel('customer.badge.deleted', CATALOG, phrasing())).toBe('Customers: badge deleted');
    expect(eventLabel('customer.badge.deleted', CATALOG, phrasing('es'))).toBe('Customers: badge borrado');
    // An app the catalog does not name is left out: never its internal name.
    expect(eventLabel('spa.sauna.overheated', CATALOG, phrasing())).toBe('Sauna overheated');
  });

  it('an app it cannot name yet is left out, never its internal name; with its catalog, its visible name', () => {
    // An action without words of its own while the catalog is still on its way (none), could not be read or its app
    // is not on: «Read (media)», never «Read · whatsapp_inbox (media)».
    const read: Step = { id: 's1', kind: 'query', operation: 'whatsapp_inbox.media.get', params: {}, result: 'first' };
    expect(describeStep(read, { steps: [read], catalog: null, p: phrasing() })).toBe('Look up: Read (media)');
    expect(actionLabel('whatsapp_inbox.media.get', CATALOG, phrasing('es'))).toBe('Leer (media)');
    expect(eventLabel('whatsapp_inbox.message.flagged', null, phrasing())).toBe('Message flagged');
    const inbox = { ...CATALOG, events: [...CATALOG.events, { name: 'whatsapp_inbox.message.received', app: 'whatsapp_inbox', app_name: 'WhatsApp inbox' }] } as CatalogOut;
    expect(describeStep(read, { steps: [read], catalog: inbox, p: phrasing() })).toBe('Look up: Read · WhatsApp inbox (media)');
  });

  it('a known action has its phrase; another says its verb, app and subject', () => {
    expect(actionLabel('task.task.create', CATALOG, phrasing())).toBe('Create a task');
    expect(actionLabel('task.task.create', CATALOG, phrasing('es'))).toBe('Crear una tarea');
    expect(actionLabel('reservation.waitlist.promote', CATALOG, phrasing())).toBe('promote · Reservations (waitlist)');
    expect(actionLabel('reservation.waitlist_badge.create', CATALOG, phrasing('es'))).toBe('Crear · Reservations (waitlist badge)');
  });

  it('a field has its word or is made readable', () => {
    expect(fieldLabel('title', phrasing('es'))).toBe('Título');
    expect(fieldLabel('party_size', phrasing())).toBe('Party size');
    expect(fieldLabel('some_new_field', phrasing())).toBe('Some new field');
  });

  it('the data the Hub offers today are named in Spanish with the screen in Spanish', () => {
    const p = phrasing('es');
    expect(fieldLabel('customer_phone', p)).toBe('Teléfono del cliente');
    expect(fieldLabel('sale_number', p)).toBe('Número de venta');
    expect(fieldLabel('party_size', p)).toBe('Personas');
    expect(fieldLabel('assigned_to_id', p)).toBe('Asignada a');
    expect(fieldLabel('appointment_id', phrasing())).toBe('Appointment');
    // The day and the hour an appointment or a reservation leaves ready to say: its words, never «Start date label».
    expect(fieldLabel('start_date_label', p)).toBe('Fecha de inicio, en texto');
    // The free texts of a quote; a «bloqueo» is a closed slot of the agenda.
    expect(fieldLabel('blocks', p)).toBe('Bloques');
    expect(fieldLabel('date_label', p)).toBe('Fecha, en texto');
    expect(fieldLabel('start_date_label', phrasing())).toBe('Start date, as text');
    // Every word of the dictionary has its Spanish, and the Spanish is never the English left as is.
    const words = (es as { flow: { fields: Record<string, string> } }).flow.fields;
    expect(Object.keys(words).length).toBeGreaterThan(1100);
  });

  it('names every datum the editor’s own steps leave, in both languages (FLOW-F11)', () => {
    // A call, a question, a step skipped by «Only if…» and one that failed and carried on (`dataChoices`).
    // What the modules' actions, reads and events bring is checked by tests/test_field_words.py.
    const runIf = { 'input.total': { gt: 1 } };
    const call: Step = { id: 's1', kind: 'http', method: 'GET', url: 'https://api.example.com', headers: {}, body: '', timeout: 10, run_if: runIf, on_error: 'continue' };
    const question: Step = { id: 's2', kind: 'ask', title: 'Refund?', details: '', role: '', hours: 24, on_no: 'stop', on_timeout: 'no', run_if: runIf };
    const names = dataChoices([call, question], 2, null, CATALOG).map((choice) => choice.path.split('.').at(-1) ?? '');
    expect(names).toEqual(expect.arrayContaining(['status', 'body', 'approved', 'expired', 'note', 'answered_by', 'skipped', 'failed', 'error_code']));
    // Each catalogue on its own: `te` falls back to English, so it would not see a word missing in Spanish.
    for (const [locale, catalogue] of [['en', en], ['es', es]] as const) {
      const words = (catalogue as { flow: { fields: Record<string, string> } }).flow.fields;
      for (const name of names) expect(words[name]?.trim(), `${locale}: ${name}`).toBeTruthy();
    }
  });

  it('a path says where it comes from', () => {
    const steps: Step[] = [{ id: 's1', kind: 'command', operation: 'task.task.create', params: {} }];
    expect(pathLabel('input.customer_name', { steps, catalog: CATALOG, p: phrasing() })).toBe('Customer name');
    expect(pathLabel('input.customer.name', { steps, catalog: CATALOG, p: phrasing() })).toBe('Customer › Name');
    expect(pathLabel('steps.s1.number', { steps, catalog: CATALOG, p: phrasing() })).toBe('1. Create a task › Number');
    // A step the automation no longer has: its datum alone, never its path.
    expect(pathLabel('steps.s9.id', { steps, catalog: CATALOG, p: phrasing() })).toBe('Id');
  });

  it('a datum a step leaves inside another says the object it is in, in both languages (FLOW-F11, hub#963)', () => {
    const steps: Step[] = [{ id: 's1', kind: 'query', operation: 'invoice.invoice.by_source', params: {}, result: 'first' }];
    expect(pathLabel('steps.s1.invoice.total_amount', { steps, catalog: CATALOG, p: phrasing() })).toBe('1. Find the invoice of a sale › Invoice › Total amount');
    expect(pathLabel('steps.s1.invoice.number', { steps, catalog: CATALOG, p: phrasing('es') })).toBe('1. Buscar la factura de una venta › Factura › Número');
    // A table's reservation of today, the object its data sit in, is a noun: never «to hold» («Retener»).
    const table: Step[] = [{ id: 's1', kind: 'query', operation: 'table.table.get', params: {}, result: 'first' }];
    expect(pathLabel('steps.s1.hold.erased', { steps: table, catalog: CATALOG, p: phrasing('es') })).toBe('1. Leer una mesa › Reserva › Cliente borrado');
  });
});

describe('the trigger', () => {
  it('in words, for each way of starting', () => {
    const p = phrasing();
    expect(describeTrigger({ kind: 'event', event: 'sale.sale.completed' }, CATALOG, p)).toBe('When a sale is charged');
    expect(describeTrigger({ kind: 'event', event: '' }, CATALOG, p)).toBe('Choose what has to happen for it to start');
    expect(describeTrigger({ kind: 'manual' }, CATALOG, p)).toBe('Only when you press Run');
    expect(describeTrigger({ kind: 'schedule', every: 'day', time: '09:00' }, CATALOG, p)).toBe('Every day at 9:00 AM');
    expect(describeTrigger({ kind: 'schedule', every: 'week', weekday: 4, time: '18:00' }, CATALOG, p)).toBe('Every Friday at 6:00 PM');
    expect(describeTrigger({ kind: 'schedule', every: 'month', day: 1, time: '08:30' }, CATALOG, p)).toBe('Every month on day 1 at 8:30 AM');
    expect(describeTrigger({ kind: 'at', at: '2026-11-01T09:00:00+01:00' }, CATALOG, p)).toMatch(/^Once, on .*2026/);
    expect(describeTrigger({ kind: 'schedule', every: 'week', weekday: 4, time: '18:00' }, CATALOG, phrasing('es'))).toBe(
      'Todos los viernes a las 18:00',
    );
    expect(describeTrigger({ kind: 'schedule', every: 'day', time: '09:00' }, CATALOG, phrasing('es'))).toBe('Todos los días a las 9:00');
  });
});

/** A business whose WhatsApp inbox lists the values of a message's direction and source, with their words. */
const LISTED = { ...CATALOG, events: [...CATALOG.events, whatsappReceived()] } as CatalogOut;
const RECEIVED = whatsappReceived().name;

describe('steps', () => {
  const p = phrasing();

  it('an action, a read, a condition and a wait', () => {
    expect(describeStep({ id: 's1', kind: 'command', operation: 'task.task.create', params: {} }, { steps: [], catalog: CATALOG, p })).toBe('Create a task');
    expect(describeStep({ id: 's1', kind: 'command', operation: '', params: {} }, { steps: [], catalog: CATALOG, p })).toBe('Choose what this step does');
    expect(describeStep({ id: 's1', kind: 'query', operation: 'customer.customer.detail', params: {}, result: 'first' }, { steps: [], catalog: CATALOG, p })).toBe(
      'Look up: Read a customer',
    );
    expect(describeStep({ id: 's2', kind: 'condition', when: { 'input.total': { gte: 10000 } } }, { steps: [], catalog: CATALOG, p })).toBe(
      'Total greater than or equal to 10000',
    );
    expect(describeStep({ id: 's2', kind: 'condition', when: {} }, { steps: [], catalog: CATALOG, p })).toBe('nothing yet');
    expect(describeStep({ id: 's3', kind: 'delay', seconds: 86400 }, { steps: [], catalog: CATALOG, p })).toBe('Wait 1 day');
  });

  it('a wait in its largest unit, singular or plural', () => {
    expect(describeDelay(7200, p)).toBe('Wait 2 hours');
    expect(describeDelay(60, phrasing('es'))).toBe('Esperar 1 minuto');
  });

  it('a comparison names its data, its operator and its value', () => {
    expect(describeClause({ path: 'input.customer_id', op: 'exists', value: true }, { steps: [], catalog: CATALOG, p })).toBe('Customer present: yes');
    expect(describeClause({ path: 'input.party_size', op: 'in', value: [6, 8] }, { steps: [], catalog: CATALOG, p })).toBe('Party size one of 6, 8');
  });

  // hub#3348 (FLOW-F10): a datum whose event's app lists its values («Direction»: «From the customer») is compared by
  // the words of its value, never as the app keeps it («inbound»); another event lists nothing for it.
  it('a value of a datum its event lists is said by its words', () => {
    const w = { steps: [], catalog: LISTED, p, event: RECEIVED };
    expect(describeClause({ path: 'input.direction', op: 'eq', value: 'inbound' }, w)).toBe('Direction equal to From the customer');
    expect(describeClause({ path: 'input.source', op: 'in', value: ['live', 'history'] }, w)).toBe('Source one of Live, History');
    expect(describeStep({ id: 's2', kind: 'condition', when: { 'input.direction': { neq: 'outbound' } } }, w)).toBe('Direction not equal to From the business');
    expect(describeClause({ path: 'input.direction', op: 'eq', value: 'inbound' }, { ...w, event: 'sale.sale.completed' })).toBe('Direction equal to inbound');
  });

  it('a value of a datum an earlier step leaves from a list is said by its words (hub#4471)', () => {
    const steps: Step[] = [{ id: 's1', kind: 'command', operation: 'task.task.create', params: {} }];
    const w = { steps, catalog: TASK_LISTS, p };
    expect(describeClause({ path: 'steps.s1.priority', op: 'eq', value: 'high' }, w)).toBe('1. Create a task › Priority equal to High');
    expect(describeClause({ path: 'steps.s1.number', op: 'eq', value: 'high' }, w)).toBe('1. Create a task › Number equal to high');
  });

  it('a comparison with another datum names that datum, never its path', () => {
    const clause = describeClause({ path: 'input.total', op: 'eq', value: 'input.customer_id' }, { steps: [], catalog: CATALOG, p });
    expect(clause).toContain('Customer');
    expect(clause).not.toContain('input.');
    expect(describeClause({ path: 'input.total', op: 'in', value: ['input.customer_id', 5] }, { steps: [], catalog: CATALOG, p })).not.toContain('input.');
  });
});

describe('pills', () => {
  it('a run says how it ended, with the tone of what it means', () => {
    const p = phrasing();
    expect(runStatusPill('succeeded', p)).toEqual({ tone: 'success', label: 'Finished well' });
    expect(runStatusPill('stopped', p)).toEqual({ tone: 'info', label: 'Finished: a condition did not hold' });
    expect(runStatusPill('failed', p)).toEqual({ tone: 'danger', label: 'Stopped by an error' });
    expect(runStatusPill('waiting', p)).toEqual({ tone: 'warning', label: 'Waiting' });
    expect(runStatusPill('cancelled', p)).toEqual({ tone: 'neutral', label: 'Cancelled' });
  });

  it('an automation is active, paused, or on without what it needs', () => {
    const p = phrasing();
    expect(statePill({ enabled: true, missing_grants: [] }, p)).toEqual({ tone: 'success', label: 'Active' });
    expect(statePill({ enabled: false, missing_grants: [] }, p)).toEqual({ tone: 'neutral', label: 'Paused' });
    expect(statePill({ enabled: true, missing_grants: ['task.task.create'] }, p)).toEqual({ tone: 'warning', label: 'Unfinished' });
  });
});

describe('a moment, on the clock of the business (hub#687)', () => {
  const canary: Phrasing = { ...phrasing('es'), timeZone: 'Atlantic/Canary' };

  it("is said in the business's zone, never in the deployment's nor the device's", () => {
    expect(formatDate('2026-11-02T10:00:00+01:00', 'es', 'Atlantic/Canary')).toBe('2 nov 2026, 9:00');
    expect(formatDate('2026-11-02T10:00:00+01:00', 'es', 'Europe/Madrid')).toBe('2 nov 2026, 10:00');
  });

  it('is said so when an automation starts once on a date', () => {
    expect(describeTrigger({ kind: 'at', at: '2026-11-02T10:00:00+01:00' }, CATALOG, canary)).toContain('2 nov 2026, 9:00');
  });
});

// FLOW-F27: what a call is called on the screen.
describe('a call in words', () => {
  const call: Step = { id: 's1', kind: 'http', method: 'GET', url: 'https://api.example.com/v1/x', headers: {}, body: '', timeout: 10 };

  it('names the call by its host, and its permission too', () => {
    const p = phrasing();
    expect(describeStep(call, { steps: [call], catalog: CATALOG, p })).toBe('Call api.example.com');
    expect(describeStep({ ...call, url: '' }, { steps: [call], catalog: CATALOG, p })).toBe('Call another system');
    expect(actionLabel('http:https://api.example.com', CATALOG, p)).toBe('Call api.example.com');
    expect(actionLabel('http:https://api.example.com', CATALOG, phrasing('es'))).toBe('Llamar a api.example.com');
  });

  it('names a secret, the key and what a call leaves', () => {
    const p = phrasing();
    expect(pathLabel('secret.STRIPE_KEY', { steps: [call], catalog: CATALOG, p })).toBe('Secret “STRIPE_KEY”');
    expect(pathLabel('run.idempotency_key', { steps: [call], catalog: CATALOG, p })).toBe('No-repeat key');
    expect(pathLabel('steps.s1.status', { steps: [call], catalog: CATALOG, p })).toBe('1. Call api.example.com › Status');
  });

});

// FLOW-F28 to F30: what a question is called, and what its run says.
describe('a question in words', () => {
  const question: Step = { id: 's1', kind: 'ask', title: 'Refund {{input.amount}}?', details: '', role: 'manager', hours: 24, on_no: 'stop', on_timeout: 'no' };

  it('names the step by its question', () => {
    const p = phrasing();
    // A datum in the question is named by its words, never by its path.
    expect(describeStep(question, { steps: [question], catalog: CATALOG, p })).toBe('Ask: Refund “Amount”?');
    expect(describeStep({ ...question, title: '' }, { steps: [question], catalog: CATALOG, p })).toBe('Ask someone first');
    expect(describeStep(question, { steps: [question], catalog: CATALOG, p: phrasing('es') })).toBe('Preguntar: Refund «Importe»?');
    // What it leaves is named by the step's kind: a question can run to several lines.
    expect(pathLabel('steps.s1.approved', { steps: [question], catalog: CATALOG, p })).toBe('1. Ask someone first › Approved');
  });

});


describe('«Ask the agent» in words (FLOW-F37, F38)', () => {
  const en = phrasing('en');
  const step: Step = { id: 's1', kind: 'assistant', prompt: 'Book Ana', tools: [], mode: 'ask', max_rounds: 6 };
  const entry = (more: Partial<LogEntry>): LogEntry => ({ step: 's1', kind: 'assistant', outcome: 'thinking', at: '2026-10-28T10:00:00Z', ...more }) as LogEntry;

  it('names the step by what it is asked', () => {
    expect(describeStep(step, { steps: [step], catalog: null, p: en })).toBe('Ask the agent: Book Ana');
    expect(describeStep({ ...step, prompt: '' }, { steps: [step], catalog: null, p: en })).toBe('Ask the agent');
  });

  it('a run that waits for the assistant says so, not that it calls another system', () => {
    expect(runStatusPill('calling', en, [entry({})])).toEqual({ tone: 'info', label: 'Waiting for the agent' });
    // Between two turns (the assistant used a read and thinks again) it still waits for the assistant.
    expect(runStatusPill('calling', en, [entry({}), entry({ outcome: 'assistant_used', operation: 'task.task.list', ok: true })]).label).toBe('Waiting for the agent');
    expect(runStatusPill('calling', en, [entry({ kind: 'http', outcome: 'calling' })]).label).toBe('Calling another system');
  });


});

describe('a datum whose name means something else in another app goes by the word of its own (FLOW-F11)', () => {
  it('what an action asks for: the order of a list or of a place is «Orden», never a Sales «Pedido»', () => {
    const p = phrasing('es');
    for (const operation of ['email_inbox.conversation.list', 'inventory.category.create', 'inventory.category.update', 'staff.role.create', 'staff.role.update']) {
      expect(fieldLabel('order', p, operation), operation).toBe('Orden');
    }
    expect(fieldLabel('order', p)).toBe('Pedido');
    expect(fieldLabel('search', p, 'email_inbox.conversation.list')).toBe(fieldLabel('search', p));
    expect(fieldLabel('order', phrasing(), 'email_inbox.conversation.list')).toBe('Order');
  });

  it('what a step leaves: who an email was sent to is «Para», never the «Hasta» of a range of dates', () => {
    const read = (operation: string): Step[] => [{ id: 's1', kind: 'query', operation, params: {}, result: 'first' }];
    expect(pathLabel('steps.s1.to', { steps: read('email_inbox.message.get'), catalog: CATALOG, p: phrasing('es') })).toBe('1. Leer un correo › Para');
    expect(pathLabel('steps.s1.to', { steps: read('email_inbox.message.list'), catalog: CATALOG, p: phrasing('es') })).toMatch(/ › Para$/);
    expect(pathLabel('steps.s1.to', { steps: read('email_inbox.message.get'), catalog: CATALOG, p: phrasing() })).toBe('1. Read an email › To');
    expect(pathLabel('steps.s1.to', { steps: read('appointment.recurring.get'), catalog: CATALOG, p: phrasing('es') })).toBe('1. Leer una cita periódica › Hasta');
    expect(pathLabel('steps.s1.order', { steps: read('staff.role.detail'), catalog: CATALOG, p: phrasing('es') })).toMatch(/ › Orden$/);
  });
});
