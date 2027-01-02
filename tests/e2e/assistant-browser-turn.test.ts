// @vitest-environment node
// One owner message of a scenario in the browser's mode, read as the score reads the server's: the model's calls come
// in each round's `done`, and what each one answered in the conversation the page sends with the next round. A read or
// a write of the API is named by its operation, with its input as the arguments, so the checks of a scenario read both
// modes alike.
import { describe, expect, it } from 'vitest';

import { browserTurn, cardLine, pendingOf, resultsOf } from './assistant-browser-turn';

const sse = (...frames: unknown[]): string => frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('');
const call = (call_id: string, name: string, args: unknown) => ({ call_id, name, arguments: JSON.stringify(args) });
const round = (text: string, ...pending: ReturnType<typeof call>[]) =>
  sse(...(text ? [{ type: 'text', text }] : []), { type: 'done', append: [{ role: 'assistant', content: text }], pending });
const sent = (...tools: [id: string, content: unknown][]) =>
  JSON.stringify({
    messages: [
      { role: 'user', content: 'Se han roto 3 botellas' },
      ...tools.map(([id, content]) => ({ role: 'tool', tool_call_id: id, content: typeof content === 'string' ? content : JSON.stringify(content) })),
    ],
  });

const DESCRIBE = call('c1', 'hub_describe', { app: 'inventory', operations: ['inventory.stock.write_off'] });
const READ = call('c2', 'hub_read', { operation: 'inventory.product.list', input: { search: 'agua' } });
const WRITE = call('c3', 'hub_write', { operation: 'inventory.stock.write_off!', input: { product: 'BEB-01', qty: 3 } });
const BODIES = [round('', DESCRIBE, READ), round('Lo doy de baja.', WRITE), round('Hecho.')];
const SENT = [
  sent(),
  sent(['c1', 'type WriteOff = { product: string; qty: number }'], ['c2', { operation: 'inventory.product.list', result: { rows: [] } }]),
  sent(['c1', '…'], ['c2', '…'], ['c3', { operation: 'inventory.stock.write_off', result: { id: 'm1' } }]),
];

describe('pendingOf and resultsOf', () => {
  it("reads the calls of every round in order, and each call's answer from the conversation sent after it", () => {
    expect(pendingOf(BODIES).map((asked) => asked.call_id)).toEqual(['c1', 'c2', 'c3']);
    const results = resultsOf(SENT);
    expect(JSON.parse(results.get('c3') ?? '')).toEqual({ operation: 'inventory.stock.write_off', result: { id: 'm1' } });
    expect(resultsOf(['not json', ''])).toEqual(new Map());
  });
});

describe('browserTurn', () => {
  it('names a read or a write by its operation, with its input, and keeps the other tools by their name', () => {
    const turn = browserTurn('Se han roto 3 botellas', BODIES, SENT);
    expect(turn.owner).toBe('Se han roto 3 botellas');
    expect(turn.assistant).toBe('Lo doy de baja.Hecho.');
    expect(turn.calls).toEqual([
      { name: 'hub_describe', arguments: { app: 'inventory', operations: ['inventory.stock.write_off'] }, outcome: 'ok', code: '' },
      { name: 'inventory.product.list', arguments: { search: 'agua' }, outcome: 'ok', code: '' },
      { name: 'inventory.stock.write_off', arguments: { product: 'BEB-01', qty: 3 }, outcome: 'ok', code: '' },
    ]);
    expect(turn.executed).toEqual([
      { name: 'inventory.product.list', kind: 'query', outcome: 'ok', code: '' },
      { name: 'inventory.stock.write_off', kind: 'command', outcome: 'ok', code: '' },
    ]);
    expect(turn.errors).toEqual([]);
  });

  it('shows the card of a write as the person sees it: what it does, its app and what will be sent', () => {
    const [card] = browserTurn('x', BODIES, SENT).cards;
    expect(card).toEqual({
      operation: 'inventory.stock.write_off',
      title: 'write_off (inventory)',
      risk: 'normal',
      arguments: { product: 'BEB-01', qty: 3 },
      fields: [
        { name: 'product', label: 'product', kind: 'text', value: 'BEB-01' },
        { name: 'qty', label: 'qty', kind: 'text', value: 3 },
      ],
    });
    expect(cardLine(card, 'es')).toBe('write_off (inventory) — product: BEB-01; qty: 3');
  });

  it('says how each call ended: refused by the API, said no to, or never answered', () => {
    const refused = call('c4', 'hub_write', { operation: 'inventory.stock.write_off', input: { product: 'X' } });
    const declined = call('c5', 'hub_write', { operation: 'inventory.product.update', input: { id: 'p1' } });
    const unknown = call('c6', 'hub_write', { operation: 'inventory.stock.burn', input: {} });
    const open = call('c7', 'hub_read', { operation: 'inventory.product.list' });
    const answers = sent(
      ['c4', { error: { code: 'invalid_payload', message: 'qty is required' } }],
      ['c5', { error: { code: 'base.assistant_not_confirmed', message: 'no' } }],
      ['c6', { error: { code: 'assistant.page_tool_failed', message: 'not an operation of the index' } }],
    );
    const turn = browserTurn('x', [round('', refused, declined, unknown, open), sse({ type: 'error', code: 'assistant.cut' })], [answers]);
    expect(turn.calls.map(({ name, outcome, code }) => [name, outcome, code])).toEqual([
      ['inventory.stock.write_off', 'error', 'invalid_payload'],
      ['inventory.product.update', 'cancelled', 'base.assistant_not_confirmed'],
      ['inventory.stock.burn', 'error', 'assistant.page_tool_failed'],
      ['inventory.product.list', 'pending', ''],
    ]);
    expect(turn.executed.map(({ name, kind }) => [name, kind])).toEqual([
      ['inventory.stock.write_off', 'command'],
      ['inventory.product.update', 'command'],
      ['inventory.stock.burn', 'command'],
    ]);
    // A write the page turned down before its card (no such operation) showed no card; a refused or declined one did.
    expect(turn.cards.map((card) => card.operation)).toEqual(['inventory.stock.write_off', 'inventory.product.update']);
    expect(turn.errors).toEqual(['assistant.cut']);
  });

  it('counts no card for a write the server was known to refuse, which nobody was asked about', () => {
    const early = call('c9', 'hub_write', { operation: 'reservation.reservation.create', input: { time: '23:30' } });
    const answers = sent(['c9', { error: { code: 'reservation.outside_schedule', message: 'closed' }, card_shown: false }]);
    const turn = browserTurn('x', [round('', early)], [answers]);
    expect([turn.cards, turn.calls[0].code]).toEqual([[], 'reservation.outside_schedule']);
  });

  it('keeps the arguments the model wrote when they are no JSON', () => {
    const broken = { call_id: 'c8', name: 'hub_read', arguments: '{"operation": ' };
    const [made] = browserTurn('x', [round('', broken)], []).calls;
    expect(made).toEqual({ name: 'hub_read', arguments: '{"operation": ', outcome: 'pending', code: '' });
  });
});

describe('cardLine', () => {
  it('says the card as the owner reads it: what it does and its plain values, money in euros', () => {
    const card = {
      operation: 'inventory.product.create',
      title: 'Crear producto (Inventario)',
      risk: 'normal',
      arguments: {},
      fields: [
        { name: 'name', label: 'Nombre', kind: 'text', value: 'Tarta de zanahoria' },
        { name: 'price', label: 'Precio', kind: 'money', value: 550 },
        { name: 'category_ids', label: 'Categorías', kind: 'list', value: ['Postres'] },
        { name: 'extra', label: 'Más', kind: 'object', value: { a: 1 } },
      ],
    };
    expect(cardLine(card, 'es')).toBe('Crear producto (Inventario) — Nombre: Tarta de zanahoria; Precio: 5,50 €; Categorías: Postres');
    expect(cardLine(card, 'en')).toContain('Precio: 5.50 €');
  });
});
