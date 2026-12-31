// The card of a write says what is sent as the screens do: each datum by its label, an amount in its currency, an option
// and a record by their names.
import { cardLine } from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { datumWords, namedBy } from '../__tests__/datum-words';
import type { DatumWords } from '../operations/catalog';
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

/** The data of the card of a write whose operation has the words `fields`, line by line. */
async function said(input: Record<string, unknown>, fields: Record<string, DatumWords>, answers: Record<string, unknown> = {}): Promise<string[]> {
  call.mockImplementation(async (operation: string) => {
    if (operation === 'base.operation.words') return { fields, risk: 'normal' };
    if (operation in answers) return answers[operation];
    throw new ApiError(404, 'not_found', 'x');
  });
  const asked = { operation: 'inventory.product.create', app: 'inventory', app_name: 'Inventario', input };
  const card = await writeCard(asked, 'Frase', await cardWords(client, asked.operation, (key) => key));
  return cardLine(card, { locale: 'es', t: (key) => key }).replace(/\u00a0/g, ' ').split('\n').slice(2);
}

const reads = () => call.mock.calls.filter(([operation]) => operation !== 'base.operation.words');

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
    expect(await said(input, fields, { 'inventory.category.get': { name: 'Postres' } })).toEqual([
      'Precio: 5,90 €',
      'Tipo: Producto físico',
      'Categorías: Postres',
    ]);
    expect(reads()).toEqual([['inventory.category.get', { id: CATEGORY }]]);
  });

  it('are a booking by its name and a day of the week by its own', async () => {
    const fields = {
      id: datumWords('Reserva', { refers: namedBy('reservation.reservation.get', ['label']) }),
      day_of_week: datumWords('Día de la semana', { options: { 1: 'Martes' } }),
    };
    const answers = { 'reservation.reservation.get': { label: 'Laura QA · 31 dic 2026, 21:00' } };
    expect(await said({ id: BOOKING, day_of_week: 1 }, fields, answers)).toEqual(['Reserva: Laura QA · 31 dic 2026, 21:00', 'Día de la semana: Martes']);
  });

  it('are the data of each line of a list, each record read once', async () => {
    const fields = {
      lines: datumWords('Líneas', {
        fields: { category_id: datumWords('Categoría', { refers: namedBy('inventory.category.get') }), price: datumWords('Precio', { money: true }) },
      }),
    };
    const lines = [{ category_id: CATEGORY, price: 100 }, { category_id: CATEGORY, price: 250 }];
    expect(await said({ lines }, fields, { 'inventory.category.get': { name: 'Postres' } })).toEqual([
      'Líneas: Categoría: Postres · Precio: 1,00 €; Categoría: Postres · Precio: 2,50 €',
    ]);
    expect(reads()).toHaveLength(1);
  });

  it('read a record with what its read takes beside it', async () => {
    const fields = { table: datumWords('Mesa', { refers: { ...namedBy('table.table.get', ['label'], ['zone', 'floor']), param: 'table' } }), zone: datumWords('Zona') };
    expect(await said({ table: '4', zone: 'Terraza' }, fields, { 'table.table.get': { label: 'Mesa 4' } })).toEqual(['Mesa: Mesa 4', 'Zona: Terraza']);
    expect(reads()).toEqual([['table.table.get', { zone: 'Terraza', table: '4' }]]);
  });

  it('are a hold set aside by its table, whom and when, read with who set it aside, never by its reference', async () => {
    const fields = {
      source: datumWords('Origen', { options: { manual: 'A mano' } }),
      source_ref: datumWords('Retención', { refers: { ...namedBy('table.hold.find', ['label'], ['source']), param: 'source_ref' } }),
    };
    const answers = { 'table.hold.find': { id: 'h1', label: '12 (Sala) · Pedro · 1 ene 2027, 21:00–23:00' } };
    const reference = '4e8c5c35-0b41-4e38-92e4-b33b07837010';
    expect(await said({ source: 'manual', source_ref: reference }, fields, answers)).toEqual([
      'Origen: A mano',
      'Retención: 12 (Sala) · Pedro · 1 ene 2027, 21:00–23:00',
    ]);
    expect(reads()).toEqual([['table.hold.find', { source: 'manual', source_ref: reference }]]);
  });

  it('are as sent when a record cannot be read: no answer, no name, or no route for its read', async () => {
    const at = (read: string) => ({ id: datumWords('Categoría', { refers: namedBy(read) }) });
    expect(await said({ id: CATEGORY }, at('inventory.category.get'))).toEqual([`Categoría: ${CATEGORY}`]);
    expect(await said({ id: CATEGORY }, at('inventory.category.get'), { 'inventory.category.get': { name: '' } })).toEqual([`Categoría: ${CATEGORY}`]);
    call.mockClear();
    expect(await said({ id: CATEGORY }, at('combo.group.get'), { 'combo.group.get': { name: 'x' } })).toEqual([`Categoría: ${CATEGORY}`]);
    expect(reads()).toEqual([]);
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
    expect(await said({ price: 1250, list_id: 'l1' }, { price, list_id: list }, answers)).toEqual(['Precio: 12,50 $', 'Tarifa: l1']);
  });

  it('is never made up: the amount is as sent when it cannot be known', async () => {
    const list = datumWords('Tarifa', { currency: { read: 'pricing.price_list.get', param: 'id', code: 'currency' } });
    expect(await said({ price: 1250, list_id: 'l1' }, { price, list_id: list })).toEqual(['Precio: 1250', 'Tarifa: l1']);
    business = undefined;
    expect(await said({ price: 1250 }, { price })).toEqual(['Precio: 1250']);
  });
});

it('with no words of its operation says each datum by its own name, and is taken as dangerous', async () => {
  call.mockRejectedValue(new ApiError(0, 'network_error', 'x'));
  const asked = { operation: 'inventory.product.create', app: 'inventory', app_name: 'Inventario', input: { sort_order: 2 } };
  const card = await writeCard(asked, 'Frase', await cardWords(client, asked.operation, (key) => key));
  expect(card).toMatchObject({ risk: 'high', confirm_word: 'base.assistant.card.confirmWord' });
  expect(card.fields.at(-1)).toMatchObject({ label: 'Sort order', value: '2' });
});
