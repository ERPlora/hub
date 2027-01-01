// The detector the tests of Automations share: what a screen must never show a person, and what it may.
import { describe, expect, it } from 'vitest';

import type { CatalogOut } from '../../../../frontend/generated/operation-types/flow';
import { catalogNames, internalCodesIn, internalCodesInValues, screenText } from './internal-codes';
import { saleCharged, whatsappReceived } from './mount-flow';
import { catalogOf } from './catalog';

const CATALOG = catalogOf({
  off_apps: [],
  events: [{ name: 'sale.sale.completed', app: 'sale', app_name: 'Sales' }],
  actions: [
    {
      name: 'task.task.create',
      kind: 'command',
      app: 'task',
      app_name: 'Tasks',
      description: '',
      outputs: [],
      fields: [
        { name: 'title', type: 'string', required: true, description: '', choices: [] },
        { name: 'priority', type: 'choice', required: false, description: '', choices: ['low', 'medium', 'high', 'urgent'] },
      ],
    },
  ],
});
const NAMES = catalogNames(CATALOG);

describe('internal codes on a screen of Automations', () => {
  it('finds the name an operation or an event has inside the Hub', () => {
    expect(internalCodesIn('It tried to do «task.task.create».', NAMES)).toEqual(['task.task.create']);
    expect(internalCodesIn('When sale.sale.completed', NAMES)).toEqual(['sale.sale.completed']);
  });

  it('finds the id of a step, a name in snake case and the name of a permission to call', () => {
    expect(internalCodesIn('s4: It could not reach “qa.invalid”.', NAMES)).toEqual(['s4']);
    expect(internalCodesIn('Whatsapp inbox · whatsapp_inbox.conversation.list', NAMES)).toEqual(['whatsapp_inbox.conversation.list']);
    expect(internalCodesIn('Status in_progress', NAMES)).toEqual(['in_progress']);
    expect(internalCodesIn('Allow http:https://api.example.com', NAMES)).toEqual(['http:https://']);
  });

  it('finds the id of a record, alone or inside a text', () => {
    const id = '01a2a748-e608-71f1-99bb-e3872f12a695';
    expect(internalCodesIn(`Product\ne.g. ${id}`, NAMES)).toEqual([id]);
    expect(internalCodesIn('Phone 600-111-222 · Invoice 2026-0001', NAMES)).toEqual([]);
  });

  it('finds the values of a list written as they are kept', () => {
    expect(internalCodesIn('Priority low, medium, high, urgent', NAMES)).toEqual(['low, medium, high, urgent']);
  });

  it('finds the path of a datum, also one of two parts', () => {
    expect(internalCodesIn('«Citas» pone una condición en «input.by_customer»: dale otro valor', NAMES)).toEqual(['input.by_customer']);
    expect(internalCodesIn('Total of steps.s2.total', NAMES)).toEqual(['steps.s2.total']);
    // A screen without a word for a name writes it with a capital letter.
    expect(internalCodesIn('Sale de un paso anterior que no ha corrido: Steps.s1.name, Input.total', NAMES)).toEqual(['Steps.s1.name', 'Input.total']);
    expect(internalCodesIn('El paso 1 lee «secret.SHOP_TOKEN»', NAMES)).toEqual(['secret.SHOP_TOKEN']);
    expect(internalCodesIn('write {{secret.NAME}} in its place', NAMES)).toEqual([]);
  });

  it('finds a yes or a no written as it is kept, as a word of its own (hub#3340)', () => {
    expect(internalCodesIn('Search\nZZB-New customer\nActive\ntrue', NAMES)).toEqual(['true']);
    expect(internalCodesIn('Activo: false · Prioridad: Alta', NAMES)).toEqual(['false']);
    expect(internalCodesIn('Activo: Sí · untrue · falsetto · true_value', NAMES)).toEqual(['true_value']);
  });

  // hub#3340: «Try it» painted a WhatsApp template as the code it is kept in.
  it('finds a value with parts written as code', () => {
    expect(internalCodesIn('Plantilla\n{"name":"recordatorio","variables":["mañana"]}\nTeléfono', NAMES)).toEqual(['{"name":"recordatorio","variables":["mañana"]}']);
    expect(internalCodesIn('Lines: ["Café","Té"]', NAMES)).toEqual(['["Café","Té"]']);
    expect(internalCodesIn('Lines: [object Object]', NAMES)).toEqual(['[object Object]']);
    expect(internalCodesIn('Hola {{1}}, write {{secret.NAME}} · Mesa [2] · «Café»: 2', NAMES)).toEqual([]);
  });

  it('reads a screen a piece of text at a time, so a value painted beside its label is still a word of its own', () => {
    const row = document.createElement('div');
    row.innerHTML = '<span>Activo</span><span>true</span><p>Encontró algo <b>igual a</b> sí</p>';
    expect(screenText({ element: row })).toBe('Activo\ntrue\nEncontró algo\nigual a\nsí');
    expect(internalCodesIn(screenText({ element: row }), NAMES)).toEqual(['true']);
  });

  it('finds what a field of a form holds as it is kept: a yes or a no, or a value of a closed list', () => {
    expect(internalCodesInValues(['true', 'false', 'high', 'Follow up', 'High', '10', ''], NAMES)).toEqual(['true', 'false', 'high']);
  });

  // hub#3348: a value an event lists for one of its data («inbound», «live») is as internal as one of an action's lists,
  // in a field and in the line that says a comparison, whatever the language of the screen.
  it('also knows the values an event lists for its data', () => {
    const names = catalogNames({ ...CATALOG, events: [...CATALOG.events, whatsappReceived()] } as CatalogOut);
    expect(internalCodesInValues(['inbound', 'From the customer', 'Live'], names)).toEqual(['inbound']);
    expect(internalCodesIn('Direction: inbound, outbound', names)).toEqual(['inbound, outbound']);
    expect(internalCodesIn('Source one of history, live', names)).toEqual(['history', 'live']);
    expect(internalCodesIn('No arrancaría: Dirección igual a inbound; Origen distinto de live', names)).toEqual(['inbound', 'live']);
    expect(internalCodesIn('Prioridad uno de Alta, high', names)).toEqual(['high']);
    expect(internalCodesIn('Direction equal to From the customer · Source equal to Live · Live chat', names)).toEqual([]);
  });

  // hub#3340: «Which data?» says beside each datum the value a real event brought.
  it('finds the example of a datum said as it is kept, also a name the app says in another language', () => {
    const names = catalogNames({ ...CATALOG, events: [saleCharged('es')] });
    expect(internalCodesIn('Tipo de documento\np. ej. invoice', names)).toEqual(['invoice']);
    expect(internalCodesIn('Document type e.g. ticket', names)).toEqual(['ticket']);
    expect(internalCodesIn('Nombre de la forma de pago\np. ej. Card', names)).toEqual(['Card']);
    expect(internalCodesIn('Tipo de documento\np. ej. Tique\nNombre de la forma de pago\np. ej. Tarjeta\nCliente\np. ej. Ticket Point SL', names)).toEqual([]);
  });

  it('lets through a value that is its own word, and a list of one inside a sentence', () => {
    const names = catalogNames({ ...CATALOG, events: [saleCharged('en'), { name: 'a.b.c', choices: { app: [{ value: 'tip', label: 'Tips' }] } }] });
    expect(internalCodesIn('Payment method name e.g. Card · A tip for the team', names)).toEqual([]);
    expect(internalCodesIn('App e.g. tip', names)).toEqual(['tip']);
  });

  it('lets through what a person reads: names, hosts, numbers and amounts', () => {
    const said = 'Did: Create a task · Call api.example.com: it answered 201 · Priority: Low, Medium, High, Urgent · 12,50 € · Step 4';
    expect(internalCodesIn(said, NAMES)).toEqual([]);
    expect(internalCodesIn('Hizo: Crear una tarea · Llamar a qa-cumple.invalid · Prioridad: Alta · E2E FlowWords 390 m4x2', NAMES)).toEqual([]);
  });
});
