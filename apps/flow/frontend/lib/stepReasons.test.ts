import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import type { CatalogOut } from '../operations/catalog';
import type { Condition, Step } from '../operations/document';
import { emptyDocument, type FlowDocument } from './document';
import { correctedReasons, refuseTwoWays } from './stepReasons';

const task = (over: Record<string, unknown> = {}): Step => ({ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Call', notes: 'Soon' }, ...over }) as Step;
const doc = (...steps: Step[]): FlowDocument => ({ ...emptyDocument(), steps });

describe('correctedReasons: the reasons of a refused save that a change corrects', () => {
  const KEYS = ['steps', 'steps.0.command.operation', 'steps.0.params.title', 'steps.0.params.notes', 'steps.1.command.operation', 'trigger.event'];

  it('the datum that changed, however the server names it, and none of the others', () => {
    expect(correctedReasons(KEYS, doc(task({ operation: '' })), doc(task()))).toEqual(['steps.0.command.operation']);
    expect(correctedReasons(KEYS, doc(task()), doc(task({ params: { title: 'Ring', notes: 'Soon' } })))).toEqual(['steps.0.params.title']);
  });

  it('the same datum of another step keeps its reason', () => {
    expect(correctedReasons(KEYS, doc(task(), task({ operation: '' })), doc(task(), task()))).toEqual(['steps.1.command.operation']);
  });

  it('a datum written again as it was corrects nothing', () => {
    expect(correctedReasons(KEYS, doc(task()), doc(task()))).toEqual([]);
  });

  it('a reason about a whole list goes when anything of the list changes', () => {
    const ask = (tools: string[]): Step => ({ id: 's1', kind: 'assistant', prompt: 'Read it', tools, mode: 'ask', max_rounds: 6 }) as Step;
    expect(correctedReasons(['steps.0.tools', 'steps.0.prompt'], doc(ask([])), doc(ask(['task.task.create'])))).toEqual(['steps.0.tools']);
  });

  it('«Only when…» loses its reason when its conditions change, and the event keeps its own', () => {
    const on = (filter: Condition): FlowDocument => ({ ...emptyDocument(), trigger: { kind: 'event', event: 'sale.sale.completed', filter } });
    const keys = ['trigger.event.event', 'trigger.event.filter', 'steps.0.http.run_if'];
    expect(correctedReasons(keys, on({ '': { eq: 200 } }), on({ 'input.total': { eq: 200 } }))).toEqual(['trigger.event.filter']);
  });
});

describe('refuseTwoWays: a figure of a condition that reads two ways is never saved', () => {
  const TWO_WAYS = (typed: string, grouped: string, decimal: string): string =>
    `Esta cifra se puede leer de dos maneras: «${typed}» tanto puede ser ${grouped} como ${decimal}. Escribe una de las dos para que no haya duda.`;
  const when = (condition: Condition): FlowDocument => ({ ...emptyDocument(), trigger: { kind: 'event', event: 'sale.sale.completed', filter: condition } });
  /** The reasons the save is refused with, or `null` when it goes; above them, the words of a refused save. */
  function refused(document: FlowDocument, locale = 'es', catalog: CatalogOut | null = null): Record<string, string> | null {
    try {
      refuseTwoWays(document, { locale, t: (key) => `<${key}>` }, catalog);
      return null;
    } catch (failure) {
      expect(failure).toBeInstanceOf(ApiError);
      expect([(failure as ApiError).status, (failure as ApiError).message]).toEqual([422, '<flow.editor.checkMarked>']);
      return (failure as ApiError).fields ?? {};
    }
  }

  it('says both readings under the condition that holds one, in the language of the page', () => {
    expect(refused(when({ 'input.total': { gte: '1.000' } }))).toEqual({ 'trigger.filter': TWO_WAYS('1.000', '1000', '1') });
  });

  it('looks in a condition step and in a step’s «Only if…», also among the values of «one of»', () => {
    const steps = [task({ run_if: { 'input.lines': { in: [2, '2.500'] } } }), { id: 's2', kind: 'condition', when: { 'input.total': { lt: '136.791' } } } as Step];
    expect(refused({ ...emptyDocument(), steps })).toEqual({ 'steps.0.run_if': TWO_WAYS('2.500', '2500', '2,5'), 'steps.1.when': TWO_WAYS('136.791', '136791', '136,791') });
  });

  it('lets through a figure that reads one way, a text, a datum and a text to look for', () => {
    expect(refused(when({ 'input.total': { gte: 1000.5 }, 'input.note': { eq: 'Ana', contains: '1.000' }, 'input.lines': { eq: 'input.count' } }))).toBeNull();
    expect(refused(when({ 'input.total': { gte: '1.000' } }), 'en')).toBeNull();
  });

  describe('the data of a step «Do something» or «Look something up», by what the catalog says each takes (hub#4284)', () => {
    const field = (name: string, type: string) => ({ name, type, required: false, description: '', choices: [] });
    const action = (name: string, kind: 'command' | 'query', fields: ReturnType<typeof field>[]) => ({ name, kind, app: 'inventory', app_name: 'Inventory', description: '', fields, outputs: [] });
    const CATALOG = {
      events: [],
      off_apps: [],
      actions: [
        action('inventory.stock.count', 'command', [field('stock', 'number'), field('reason', 'string')]),
        action('inventory.product.list_low_stock', 'query', [field('stock_max', 'number')]),
        action('table.session.set_guests', 'command', [field('guests_count', 'integer')]),
      ],
    } as unknown as CatalogOut;
    const step = (id: string, kind: 'command' | 'query', operation: string, params: Record<string, unknown>): Step => ({ id, kind, operation, params }) as Step;

    it('says both readings under a figure datum that holds one, in an action and in a read', () => {
      const steps = [step('s1', 'command', 'inventory.stock.count', { stock: '1.000', reason: 'Fin de mes' }), step('s2', 'query', 'inventory.product.list_low_stock', { stock_max: '2.500' })];
      expect(refused({ ...emptyDocument(), steps }, 'es', CATALOG)).toEqual({
        'steps.0.params.stock': TWO_WAYS('1.000', '1000', '1'),
        'steps.1.params.stock_max': TWO_WAYS('2.500', '2500', '2,5'),
      });
    });

    it('lets through a text datum that holds one, a figure read one way, a whole number and a datum the catalog does not know', () => {
      const steps = [
        step('s1', 'command', 'inventory.stock.count', { stock: 1000.5, reason: '1.000' }),
        task({ params: { title: '1.000' } }),
        step('s3', 'command', 'table.session.set_guests', { guests_count: 1000 }),
        step('s4', 'command', 'inventory.stock.count', { stock: '{{input.stock}}', note: '1.000' }),
      ];
      expect(refused({ ...emptyDocument(), steps }, 'es', CATALOG)).toBeNull();
      expect(refused({ ...emptyDocument(), steps: [step('s1', 'command', 'inventory.stock.count', { stock: '1.000' })] }, 'es', null)).toBeNull();
      expect(refused({ ...emptyDocument(), steps: [step('s1', 'command', 'inventory.stock.count', { stock: '1.000' })] }, 'en', CATALOG)).toBeNull();
    });

    describe('the fixed data of a step «Ask the assistant»', () => {
      const ask = (pinned: Record<string, Record<string, unknown>>): Step =>
        ({ id: 's1', kind: 'assistant', prompt: 'Cuenta el stock', tools: Object.keys(pinned), pinned, mode: 'ask', max_rounds: 6 }) as Step;

      it('says both readings beside «Fixed data» when a figure datum holds one', () => {
        const pinned = { 'inventory.product.list_low_stock': { stock_max: '1.250,5' }, 'inventory.stock.count': { reason: '1.000', stock: '1.000' } };
        expect(refused(doc(task(), ask(pinned)), 'es', CATALOG)).toEqual({ 'steps.1.pinned': TWO_WAYS('1.000', '1000', '1') });
      });

      it('lets through a figure read one way, a text, a whole number, a datum inserted and a tool the catalog does not know', () => {
        const pinned = {
          'inventory.stock.count': { stock: '1.250,5', reason: '1.000' },
          'table.session.set_guests': { guests_count: 1000 },
          'inventory.product.list_low_stock': { stock_max: '{{input.stock}}' },
          'gone.thing.do': { amount: '1.000' },
        };
        expect(refused(doc(ask(pinned)), 'es', CATALOG)).toBeNull();
        expect(refused(doc(ask({ 'inventory.stock.count': { stock: '1.000' } })), 'en', CATALOG)).toBeNull();
      });
    });
  });
});
