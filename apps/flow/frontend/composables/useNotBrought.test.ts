// What the automation reads of the event that starts it and the last such event did not bring (WORKBOOK FLOW-F10,
// F11): said above the editor and, once what starts it changes, the place that reads it opens. Saving never stops.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountFlow, settle } from '../__tests__/mount-flow';
import type { FlowDocument } from '../lib/document';
import { useNotBrought, useNotBroughtNotice } from './useNotBrought';
import { provideEventSample } from './useEventSample';

const CHARGED = { found: true, event: 'sale.sale.completed', at: '2026-12-20T10:00:00+01:00', payload: { total: 150, payment_method_name: 'Card' }, amounts: {} };
const CREATED = { found: true, event: 'customer.customer.created', at: '2026-12-21T10:00:00+01:00', payload: { customer_id: 'c-1', name: 'Ana' }, amounts: {} };
const VOIDED = { found: true, event: 'sale.sale.voided', at: '2026-12-22T10:00:00+01:00', payload: { total: 150 }, amounts: {} };
const NEVER = { found: false, event: 'customer.customer.deleted', at: null, payload: {}, amounts: {} };
const SAMPLES: Record<string, unknown> = { [CHARGED.event]: CHARGED, [CREATED.event]: CREATED, [VOIDED.event]: VOIDED, [NEVER.event]: NEVER };

function automation(event: string, filter: Record<string, Record<string, unknown>> = {}): FlowDocument {
  const ask = { id: 's1', kind: 'ask', title: 'Is the charge of {{input.total}} right?', details: '', role: '', hours: 24, on_no: 'stop' };
  return { name: '', enabled: true, trigger: { kind: 'event', event, filter }, steps: [ask] as FlowDocument['steps'] };
}

async function editing(start: FlowDocument) {
  const doc = ref(start);
  const opened: string[] = [];
  const event = (): string => (doc.value.trigger.kind === 'event' ? doc.value.trigger.event : '');
  /** What sits deep in the editor and marks what a value reads. */
  const Reader = () => h('i', useNotBrought()(doc.value.steps).join(','));
  const Host = defineComponent({
    setup() {
      const read = provideEventSample(event);
      const notice = useNotBroughtNotice({ doc: () => doc.value, read, catalog: () => null, open: (place) => opened.push(place) });
      return () => h('div', [h('p', notice.value), h(Reader)]);
    },
  });
  const m = await mountFlow(Host, {
    locale: 'es',
    answers: { '/api/flow/events/sample': () => Promise.resolve(Response.json(SAMPLES[event()])) },
  });
  await settle();
  const change = async (next: FlowDocument) => {
    doc.value = next;
    await settle();
  };
  return { m, opened, change, notice: () => m.wrapper.get('p').text(), read: () => m.wrapper.get('i').text() };
}

describe('useNotBroughtNotice', () => {
  it('says above the editor what the last event did not bring, without opening anything as it opens', async () => {
    const e = await editing(automation(CREATED.event));
    expect(e.notice()).toBe('La última vez que pasó «se crea una ficha de cliente» no trajo datos que lee esta automatización: revisa los marcados.');
    expect(e.read()).toBe('input.total');
    expect(e.opened).toEqual([]);
  });

  it('once what starts it changes, opens the first place that reads what the new event did not bring', async () => {
    const e = await editing(automation(CHARGED.event, { 'input.payment_method_name': { eq: 'Card' } }));
    expect([e.notice(), e.opened]).toEqual(['', []]);
    await e.change(automation(CREATED.event, { 'input.payment_method_name': { eq: 'Card' } }));
    expect(e.opened).toEqual(['trigger']);
    await e.change(automation(CHARGED.event));
    await e.change(automation(CREATED.event, { 'input.name': { eq: 'Ana' } }));
    expect(e.opened).toEqual(['trigger', 's1']);
  });

  it('says and opens nothing for what both events bring, nor for an event that has not happened yet', async () => {
    const e = await editing(automation(CHARGED.event));
    await e.change(automation(VOIDED.event));
    expect([e.notice(), e.read(), e.opened]).toEqual(['', '', []]);
    await e.change(automation(NEVER.event));
    expect([e.notice(), e.read(), e.opened]).toEqual(['', '', []]);
  });
});
