// `useEventSample(event)`: the last time an event really happened in this business, for the examples «Which data?»
// puts beside each datum it brought. An amount is said in its currency as the server says it, never in cents.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountFlow, settle } from '../__tests__/mount-flow';
import { useEventSample } from './useEventSample';

const CHARGED = {
  found: true,
  event: 'sale.sale.completed',
  at: '2026-11-28T10:00:00+01:00',
  payload: { sale_number: 'T-0042', total: 150, items_count: 3, tip: { before: { amount: 150 } } },
  amounts: { 'input.total': '1,50 €', 'input.tip.before.amount': '1,50 €' },
};

const event = ref('');

const Host = defineComponent({
  setup() {
    const sample = useEventSample(() => event.value);
    return () => h('p', JSON.stringify(sample.value));
  },
});

async function mounted(answer: [number, unknown], name = 'sale.sale.completed') {
  event.value = name;
  const m = await mountFlow(Host, { answers: { '/api/flow/events/sample': answer } });
  await settle();
  return m;
}

describe('useEventSample', () => {
  it('gives what the last event brought, each amount in its currency as the server says it', async () => {
    const m = await mounted([200, CHARGED]);
    expect(m.sent().map((call) => [call.path, call.query])).toEqual([['/api/flow/events/sample', { event: 'sale.sale.completed' }]]);
    expect(JSON.parse(m.wrapper.text())).toEqual({ sale_number: 'T-0042', total: '1,50 €', items_count: 3, tip: { before: { amount: '1,50 €' } } });
  });

  it('has nothing to give without an event, before one happened, or when it cannot be read', async () => {
    const none = await mounted([200, CHARGED], '');
    expect(none.sent()).toEqual([]);
    expect(none.wrapper.text()).toBe('null');
    expect((await mounted([200, { ...CHARGED, found: false, payload: {}, amounts: {} }])).wrapper.text()).toBe('null');
    expect((await mounted([403, { error: { code: 'permission_denied', message: 'No' } }])).wrapper.text()).toBe('null');
  });

  it('drops an answer that arrives once the event has changed', async () => {
    let release: (response: Response) => void = () => {};
    event.value = 'sale.sale.completed';
    const m = await mountFlow(Host, { answers: { '/api/flow/events/sample': () => new Promise<Response>((resolve) => (release = resolve)) } });
    event.value = '';
    await settle();
    release(new Response(JSON.stringify(CHARGED), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    await settle();
    expect(m.wrapper.text()).toBe('null');
  });

  it('reads it again when the event changes', async () => {
    const m = await mounted([200, CHARGED]);
    m.answerBy({ '/api/flow/events/sample': [200, { found: true, event: 'task.task.created', at: null, payload: { id: 't1' }, amounts: {} }] });
    event.value = 'task.task.created';
    await settle();
    expect(m.sent().map((call) => call.query)).toEqual([{ event: 'sale.sale.completed' }, { event: 'task.task.created' }]);
    expect(JSON.parse(m.wrapper.text())).toEqual({ id: 't1' });
  });
});
