// The card of a write says what is sent as the screens do: each datum by its label, an amount in its currency, an option
// and a record by their names.
import { cardLine } from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { datumWords, namedBy } from '../__tests__/datum-words';
import type { DatumWords } from '../../../frontend/generated/operation-types/base';
import { writeCard } from './assistant-card';
import { cardWords } from './assistant-card-words';

const CATEGORY = '01a2c99c-b5aa-7000-8000-000000000001';
const BOOKING = '01a2c9a9-c7c9-7000-8000-000000000002';

const call = vi.fn();
let business: Record<string, unknown> | undefined;
const subscribe: LiveClient['stream']['subscribe'] = (_op, _params, listener) => {
  if (business) listener({ type: 'result', data: business, rev: 1 });
  return Object.assign(() => undefined, { id: 's1' });
};
const client = { api: { call }, stream: { subscribe } } as unknown as LiveClient;

/** The data of the card of a write whose operation has the words `fields`, line by line; `names`, the name the server
 *  reads of the record of each datum, by its path, and `answers`, what any other read answers. */
async function said(
  input: Record<string, unknown>,
  fields: Record<string, DatumWords>,
  names: Record<string, string | null> = {},
  answers: Record<string, unknown> = {},
): Promise<string[]> {
  call.mockImplementation(async (operation: string, asked: { datum?: string }) => {
    if (operation === 'base.operation.words') return { fields, risk: 'normal' };
    if (operation === 'base.operation.name' && asked.datum !== undefined && asked.datum in names) return { name: names[asked.datum] };
    if (operation in answers) return answers[operation];
    throw new ApiError(404, 'not_found', 'x');
  });
  const asked = { operation: 'inventory.product.create', app: 'inventory', app_name: 'Inventario', input };
  const card = await writeCard(asked, 'Frase', await cardWords(client, asked.operation, (key) => key));
  return cardLine(card, { locale: 'es', t: (key) => key }).replace(/\u00a0/g, ' ').split('\n').slice(2);
}

const reads = () => call.mock.calls.filter(([operation]) => operation !== 'base.operation.words');
const named = (datum: string, value: string, beside = '{}') => ['base.operation.name', { operation: 'inventory.product.create', datum, value, beside }];

beforeEach(() => {
  call.mockReset();
  business = { timezone: 'Europe/Madrid', currency: 'EUR', currency_decimals: 2 };
  document.documentElement.lang = 'es';
});
afterEach(() => void (document.documentElement.lang = ''));

describe('the data of the card', () => {
  it('are a product with its price in euros, its options and its category by their names', async () => {
    const fields = {
      price: datumWords('Precio', { money: true }),
      product_type: datumWords('Tipo', { options: { physical: 'Producto físico' } }),
      category_ids: datumWords('Categorías', { refers: namedBy('inventory.category.get') }),
    };
    const input = { price: 590, product_type: 'physical', category_ids: [CATEGORY] };
    expect(await said(input, fields, { category_ids: 'Postres' })).toEqual(['Precio: 5,90 €', 'Tipo: Producto físico', 'Categorías: Postres']);
    expect(reads()).toEqual([named('category_ids', CATEGORY)]);
  });

  it('are a booking by its name and a day of the week by its own', async () => {
    const fields = {
      id: datumWords('Reserva', { refers: namedBy('reservation.reservation.get', ['label']) }),
      day_of_week: datumWords('Día de la semana', { options: { 1: 'Martes' } }),
    };
    const names = { id: 'Laura QA · 31 dic 2026, 21:00' };
    expect(await said({ id: BOOKING, day_of_week: 1 }, fields, names)).toEqual(['Reserva: Laura QA · 31 dic 2026, 21:00', 'Día de la semana: Martes']);
  });

  it('are the data of each line of a list, each record read once', async () => {
    const fields = {
      lines: datumWords('Líneas', {
        fields: { category_id: datumWords('Categoría', { refers: namedBy('inventory.category.get') }), price: datumWords('Precio', { money: true }) },
      }),
    };
    const lines = [{ category_id: CATEGORY, price: 100 }, { category_id: CATEGORY, price: 250 }];
    expect(await said({ lines }, fields, { 'lines.category_id': 'Postres' })).toEqual([
      'Líneas: Categoría: Postres · Precio: 1,00 €; Categoría: Postres · Precio: 2,50 €',
    ]);
    expect(reads()).toEqual([named('lines.category_id', CATEGORY)]);
  });

  it('read a record with what its read takes beside it', async () => {
    const fields = { table: datumWords('Mesa', { refers: { ...namedBy('table.table.get', ['label'], { within: ['zone', 'floor'] }), param: 'table' } }), zone: datumWords('Zona') };
    expect(await said({ table: '4', zone: 'Terraza', floor: '' }, fields, { table: 'Mesa 4' })).toEqual(['Mesa: Mesa 4', 'Zona: Terraza', 'Floor: —']);
    expect(reads()).toEqual([named('table', '4', '{"zone":"Terraza"}')]);
  });

  it('are a hold set aside by its table, whom and when, read with who set it aside, never by its reference', async () => {
    const fields = {
      source: datumWords('Origen', { options: { manual: 'A mano' } }),
      source_ref: datumWords('Retención', { refers: { ...namedBy('table.hold.find', ['label'], { within: ['source'] }), param: 'source_ref' } }),
    };
    const reference = '4e8c5c35-0b41-4e38-92e4-b33b07837010';
    expect(await said({ source: 'manual', source_ref: reference }, fields, { source_ref: '12 (Sala) · Pedro · 1 ene 2027, 21:00–23:00' })).toEqual([
      'Origen: A mano',
      'Retención: 12 (Sala) · Pedro · 1 ene 2027, 21:00–23:00',
    ]);
    expect(reads()).toEqual([named('source_ref', reference, '{"source":"manual"}')]);
  });

  it('are a record by its name though its read has no route of its own, and by its number', async () => {
    const fields = { id: datumWords('Plato', { refers: namedBy('combo.option.get') }), number: datumWords('Cita', { refers: namedBy('appointment.appointment.find') }) };
    expect(await said({ id: CATEGORY, number: 42 }, fields, { id: 'Tarta de queso', number: 'Ana · 2 ene, 9:00' })).toEqual(['Plato: Tarta de queso', 'Cita: Ana · 2 ene, 9:00']);
    expect(reads()).toEqual([named('id', CATEGORY), named('number', '42')]);
  });

  it('say once a record another datum of its object names: its id, not the words said beside it', async () => {
    const method = datumWords('Medio', { refers: namedBy('sale.payment_method.find', ['name'], { unless: ['method_id'] }) });
    const fields = { payments: datumWords('Pagos', { fields: { method_id: datumWords('Medio', { refers: namedBy('sale.record.get') }), method } }) };
    const names = { 'payments.method_id': 'Efectivo', 'payments.method': 'Tarjeta' };
    expect(await said({ payments: [{ method_id: CATEGORY, method: 'cash' }, { method: 'card' }] }, fields, names)).toEqual(['Pagos: Medio: Efectivo, Medio: Tarjeta']);
  });

  it('are as sent when a record cannot be read: no answer or no name', async () => {
    const fields = { id: datumWords('Categoría', { refers: namedBy('inventory.category.get') }) };
    expect(await said({ id: CATEGORY }, fields)).toEqual([`Categoría: ${CATEGORY}`]);
    expect(await said({ id: CATEGORY }, fields, { id: '' })).toEqual([`Categoría: ${CATEGORY}`]);
    expect(await said({ id: CATEGORY }, fields, { id: null })).toEqual([`Categoría: ${CATEGORY}`]);
  });

  it('hide a secret and write a figure with its decimals as the language does', async () => {
    const fields = { pin: datumWords('PIN', { secret: true }), qty: datumWords('Cantidad', { number: true }), lat: datumWords('Latitud', { number: true }) };
    expect(await said({ pin: '1234', qty: '2.500', lat: 40.416775 }, fields)).toEqual(['PIN: ••••••••', 'Cantidad: 2,5', 'Latitud: 40,416775']);
  });
});

describe('the currency of an amount', () => {
  const price = datumWords('Precio', { money: true });

  it('is the one its write names', async () => {
    const currency = datumWords('Moneda', { currency: { read: '', param: '', code: '' } });
    expect(await said({ price: 1250, currency: 'jpy' }, { price, currency })).toEqual(['Precio: 1.250 ¥', 'Moneda: jpy']);
  });

  it('is the one of the record it names', async () => {
    const list = datumWords('Tarifa', { currency: { read: 'pricing.price_list.get', param: 'id', code: 'currency' } });
    const answers = { 'pricing.price_list.get': { currency: 'USD' } };
    expect(await said({ price: 1250, list_id: 'l1' }, { price, list_id: list }, {}, answers)).toEqual(['Precio: 12,50 $', 'Tarifa: l1']);
  });

  it('is never made up: the amount is as sent when it cannot be known', async () => {
    const list = datumWords('Tarifa', { currency: { read: 'pricing.price_list.get', param: 'id', code: 'currency' } });
    expect(await said({ price: 1250, list_id: 'l1' }, { price, list_id: list })).toEqual(['Precio: 1250', 'Tarifa: l1']);
    business = undefined;
    expect(await said({ price: 1250 }, { price })).toEqual(['Precio: 1250']);
  });
});

it('paints an amount in the currency the Hub answers with the words, though the tab does not know the business yet', async () => {
  business = undefined;
  call.mockResolvedValue({ fields: { price: datumWords('Precio', { money: true }) }, risk: 'normal', money: { currency: 'EUR', decimals: 2 } });
  const asked = { operation: 'inventory.product.create', app: 'inventory', app_name: 'Inventario', input: { price: 1800 } };
  const card = await writeCard(asked, 'Frase', await cardWords(client, asked.operation, (key) => key));
  expect(cardLine(card, { locale: 'es', t: (key) => key }).replace(/\u00a0/g, ' ')).toMatch(/\nPrecio: 18,00 €$/);
});

it('with no words of its operation says each datum by its own name, and is taken as dangerous', async () => {
  call.mockRejectedValue(new ApiError(0, 'network_error', 'x'));
  const asked = { operation: 'inventory.product.create', app: 'inventory', app_name: 'Inventario', input: { sort_order: 2 } };
  const card = await writeCard(asked, 'Frase', await cardWords(client, asked.operation, (key) => key));
  expect(card).toMatchObject({ risk: 'high', confirm_word: 'base.assistant.card.confirmWord' });
  expect(card.fields.at(-1)).toMatchObject({ label: 'Sort order', value: '2' });
});

describe('what the card leaves out and whose words say an object', () => {
  it('leaves out the version of a record and the key of an attempt, at any depth', async () => {
    const fields = {
      order_version: datumWords('Versión de la cuenta', { hidden: true }),
      lines: datumWords('Líneas', { fields: { client_line_id: datumWords('Clave', { hidden: true }), quantity: datumWords('Cantidad') } }),
      note: datumWords('Nota'),
    };
    expect(await said({ order_version: 4, lines: [{ client_line_id: 'k1', quantity: 2 }], note: 'Sin hielo' }, fields)).toEqual(['Líneas: Cantidad: 2', 'Nota: Sin hielo']);
  });

  it('says the data a step sends with the words of the action it names', async () => {
    const step = { operation: datumWords('Acción', { refers: { ...namedBy('flow.operation.get', ['label']), param: 'operation' } }), params: datumWords('Con', { input_of: 'operation' }) };
    const task = { title: datumWords('Título'), priority: datumWords('Prioridad', { options: { high: 'Alta' } }) };
    call.mockImplementation(async (operation: string, asked: { operation?: string; datum?: string }) => {
      if (operation === 'base.operation.words') return { fields: asked.operation === 'task.task.create' ? task : { steps: datumWords('Pasos', { fields: step }) }, risk: 'normal' };
      if (operation === 'base.operation.name' && asked.datum === 'steps.operation') return { name: 'Crear una tarea' };
      throw new ApiError(404, 'not_found', 'x');
    });
    const asked = { operation: 'flow.flow.create', app: 'flow', app_name: 'Automatizaciones', input: { steps: [{ operation: 'task.task.create', params: { title: 'Reponer', priority: 'high' } }] } };
    const card = await writeCard(asked, 'Frase', await cardWords(client, asked.operation, (key) => key));
    expect(cardLine(card, { locale: 'es', t: (key) => key }).split('\n').slice(2)).toEqual(['Pasos: Acción: Crear una tarea · Con: Título: Reponer · Prioridad: Alta']);
  });

  it('says an object its app names in words by them, asked with the object as JSON and the data beside it', async () => {
    const filter = { 'input.difference': { neq: 0 } };
    const trigger = {
      event: datumWords('Qué pasa', { refers: { ...namedBy('flow.event.get', ['label']), param: 'event' } }),
      filter: datumWords('Filtro', { refers: { ...namedBy('flow.condition.get', ['label'], { within: ['event'] }), param: 'when' } }),
    };
    const names = { 'trigger.event': 'Se cierra una caja', 'trigger.filter': 'Diferencia distinto de 0' };
    const input = { trigger: { event: 'cash_register.session.closed', filter } };
    expect(await said(input, { trigger: datumWords('Arranca con', { fields: trigger }) }, names)).toEqual([
      'Arranca con: Qué pasa: Se cierra una caja · Filtro: Diferencia distinto de 0',
    ]);
    expect(reads()).toContainEqual(named('trigger.filter', JSON.stringify(filter), JSON.stringify({ event: 'cash_register.session.closed' })));
  });

  it('says an object its app cannot name by its own data', async () => {
    const fields = { filter: datumWords('Filtro', { refers: { ...namedBy('flow.condition.get', ['label']), param: 'when' } }) };
    expect(await said({ filter: { total: 5 } }, fields, { filter: null })).toEqual(['Filtro: Total: 5']);
  });

  it('says each text a step sends with the data of its automation by their names, as its app says them', async () => {
    const texts = { ...namedBy('flow.text.get', ['label']), param: 'text' };
    const step = { operation: datumWords('Acción'), params: datumWords('Con', { input_of: 'operation', refers: texts }) };
    const task = { title: datumWords('Título'), priority: datumWords('Prioridad', { options: { high: 'Alta' } }), note: datumWords('Nota') };
    const title = 'Revisar el descuadre de la caja {{input.number}}';
    call.mockImplementation(async (operation: string, asked: { operation?: string; datum?: string; value?: string }) => {
      if (operation === 'base.operation.words') return { fields: asked.operation === 'task.task.create' ? task : { steps: datumWords('Pasos', { fields: step }) }, risk: 'normal' };
      if (operation === 'base.operation.name' && asked.datum === 'steps.params') return { name: asked.value === title ? 'Revisar el descuadre de la caja «Número»' : null };
      throw new ApiError(404, 'not_found', 'x');
    });
    const sent = { steps: [{ operation: 'task.task.create', params: { title, priority: 'high', note: 'Urgente' } }] };
    const card = await writeCard({ operation: 'flow.flow.create', app: 'flow', app_name: 'Automatizaciones', input: sent }, 'Frase', await cardWords(client, 'flow.flow.create', (key) => key));
    expect(cardLine(card, { locale: 'es', t: (key) => key }).split('\n').slice(2)).toEqual([
      'Pasos: Acción: task.task.create · Con: Título: Revisar el descuadre de la caja «Número» · Prioridad: Alta · Nota: Urgente',
    ]);
    const asked = call.mock.calls.filter(([operation]) => operation === 'base.operation.name').map(([, input]) => input);
    expect(asked).toEqual([title, 'Urgente'].map((value) => ({ operation: 'flow.flow.create', datum: 'steps.params', value, beside: '{}' })));
  });

  it('says such an object by its own data when the action it names has no words', async () => {
    const fields = { operation: datumWords('Acción'), params: datumWords('Con', { input_of: 'operation' }) };
    expect(await said({ operation: 'task.task.create', params: { priority: 'high' } }, fields)).toEqual(['Acción: task.task.create', 'Con: Priority: high']);
  });
});
