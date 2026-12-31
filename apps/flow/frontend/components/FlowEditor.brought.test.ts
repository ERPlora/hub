// The editor of an automation whose start changes to an event that does not bring what its conditions and steps read
// (WORKBOOK FLOW-F10, F11; hub#4828): it marks them, opens their place and says so above, and «Save» still saves, since
// the last event does not say all an event may bring.
import { Combo } from '@erplora/ui/components';
import { expect, it } from 'vitest';

import { click, mountFlow, saleCharged, settle } from '../__tests__/mount-flow';
import { SAVED_FLOW } from '../__tests__/saved-flow';
import type { FlowDocument } from '../lib/document';
import FlowEditor from './FlowEditor.vue';
import TriggerCard from './TriggerCard.vue';

const CHARGED = saleCharged('es');
const CREATED = { name: 'customer.customer.created', app: 'customer', app_name: 'Clientes' };
const SAMPLES: Record<string, unknown> = {
  [CHARGED.name]: { found: true, event: CHARGED.name, at: '2026-12-20T10:00:00+01:00', payload: { total: 150, payment_method_name: 'Card' }, amounts: { 'input.total': '1,50 €' } },
  [CREATED.name]: { found: true, event: CREATED.name, at: '2026-12-21T10:00:00+01:00', payload: { customer_id: 'c-1', name: 'Ana' }, amounts: {} },
};
const ASK = { id: 's1', kind: 'ask', title: '¿Bien el cobro de {{input.total}}?', details: '', role: '', hours: 24, on_no: 'stop' } as FlowDocument['steps'][number];
const NOT_BROUGHT = 'La última vez que pasó «se crea una ficha de cliente» no trajo datos que lee esta automatización: revisa los marcados.';

async function editing(filter: Record<string, Record<string, unknown>>, steps: FlowDocument['steps']) {
  let event = CHARGED.name;
  const initial: FlowDocument = { name: 'Cobros', enabled: true, trigger: { kind: 'event', event, filter }, steps };
  const s = await mountFlow(FlowEditor, {
    locale: 'es',
    props: { tab: 'steps', draft: null, flow: null, initial },
    answers: {
      '/api/flow/catalog': [200, { off_apps: [], events: [CHARGED, CREATED], actions: [] }],
      '/api/flow/events/sample': () => Promise.resolve(Response.json(SAMPLES[event])),
      '/api/flow/flows': [200, { ...SAVED_FLOW, enabled: true }],
    },
  });
  await settle();
  const warned = () => s.find('flow-editor-warning').exists() && s.find('flow-editor-warning').text().includes(NOT_BROUGHT);
  const choose = async (name: string) => {
    event = name;
    s.wrapper.findComponent(TriggerCard).findComponent(Combo).vm.$emit('update:modelValue', { id: name, label: name });
    await settle();
  };
  await click(s.find('flow-trigger-open').element);
  return { ...s, warned, choose };
}

it('a condition on what the new event did not bring is marked in the card, said above, and saved', async () => {
  const s = await editing({ 'input.payment_method_name': { eq: 'Card' } }, []);
  expect([s.find('flow-trigger-filter-unbrought-0').exists(), s.warned()]).toEqual([false, false]);
  await s.choose(CREATED.name);
  expect(s.find('flow-trigger-filter-unbrought-0').text()).toBe(
    'La última vez que pasó «se crea una ficha de cliente» no trajo «Nombre de la forma de pago». Si no lo trae nunca, elige otro dato o quítalo.',
  );
  expect(s.warned()).toBe(true);
  expect(s.wrapper.findComponent(TriggerCard).classes()).toContain('flow-node--unbrought');
  await click(s.find('flow-editor-save').element);
  await settle();
  const created = s.sent().find((call) => call.method === 'POST' && call.path === '/api/flow/flows');
  expect((created?.body as { trigger?: unknown } | undefined)?.trigger).toEqual({ kind: 'event', event: CREATED.name, filter: { 'input.payment_method_name': { eq: 'Card' } } });
  expect(s.find('flow-editor-error').exists()).toBe(false);
});

it('a step that reads what the new event did not bring opens, with its datum marked', async () => {
  const s = await editing({}, [ASK]);
  expect(s.find('flow-step-panel-s1').exists()).toBe(false);
  await s.choose(CREATED.name);
  expect(s.find('flow-step-panel-s1').exists()).toBe(true);
  expect(s.find('flow-ask-title-s1-unbrought').text()).toBe('La última vez que pasó «se crea una ficha de cliente» no trajo «Total». Si no lo trae nunca, elige otro dato o quítalo.');
  expect(s.warned()).toBe(true);
});

it('a datum the automation only asks whether it came says nothing above and marks nothing (hub#5447)', async () => {
  const notice = { kind: 'command', operation: 'whatsapp_inbox.message.notify', params: { phone: 'steps.s3.phone', text: 'Confirmed!' } };
  const told = [
    { id: 's6', ...notice, run_if: { 'input.by_customer': { exists: false } } },
    { id: 's7', ...notice, run_if: { 'input.by_customer': { eq: true } } },
  ] as FlowDocument['steps'];
  const s = await editing({}, told);
  await s.choose(CREATED.name);
  expect(s.warned()).toBe(false);
  await click(s.find('flow-step-open-s7').element);
  await settle();
  expect(s.find('flow-step-runif-cond-s7-unbrought-0').exists()).toBe(false);
  expect(s.find('flow-step-s7').classes()).not.toContain('flow-node--unbrought');
});

it('a step that reads what the last event did not bring is marked in the column, also closed (hub#5447)', async () => {
  const s = await editing({}, [ASK, { id: 's2', kind: 'delay', seconds: 60 }]);
  await s.choose(CREATED.name);
  await click(s.find('flow-step-open-s1').element);
  await settle();
  expect(s.find('flow-step-panel-s1').exists()).toBe(false);
  expect(s.warned()).toBe(true);
  expect(s.find('flow-step-s1').classes()).toContain('flow-node--unbrought');
  expect(s.find('flow-step-s2').classes()).not.toContain('flow-node--unbrought');
});
