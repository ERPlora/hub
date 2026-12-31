// What an automation reads of the event that starts it and the last such event did not bring (WORKBOOK FLOW-F10,
// F11): a condition's datum and each datum inserted in a value, against the example the editor has of that event.
import { describe, expect, it } from 'vitest';

import { notBrought, placesNotBrought } from './brought';
import type { FlowDocument } from './document';

/** What «a customer record is created» brought the last time. */
const CUSTOMER = { customer_id: 'c-1', name: 'Ana', address: null, before: { phone: '600' } };

describe('notBrought', () => {
  it('names each datum of the event a value reads and the event did not bring, once and in order', () => {
    expect(notBrought('input.total', CUSTOMER)).toEqual(['input.total']);
    expect(notBrought('Is the charge of {{input.guest_name}} for {{ input.total }} right, {{input.guest_name}}?', CUSTOMER)).toEqual([
      'input.guest_name',
      'input.total',
    ]);
  });

  it('reads a condition by its data and by the datum a row compares with', () => {
    const condition = { 'input.payment_method_name': { eq: 'Card' }, 'input.name': { neq: 'input.total' } };
    expect(notBrought(condition, CUSTOMER)).toEqual(['input.payment_method_name', 'input.total']);
  });

  it('reads what a step holds however deep: lists, objects and texts', () => {
    const step = { id: 's1', kind: 'http', url: 'https://example.com/{{input.ref}}', headers: [{ name: 'X-Total', value: '{{input.total}}' }] };
    expect(notBrought(step, CUSTOMER)).toEqual(['input.ref', 'input.total']);
  });

  it('says nothing of what the event brought, empty too, nor of what is inside a datum that came empty', () => {
    expect(notBrought(['input.name', 'input.address', 'input.address.city', 'input.before.phone'], CUSTOMER)).toEqual([]);
    expect(notBrought('input.before.email', CUSTOMER)).toEqual(['input.before.email']);
  });

  it('says nothing of what a step leaves, of what only looks like a datum, nor without an example of the event', () => {
    expect(notBrought(['steps.s1.id', 'input.total is high', '{{input}}', 'Card'], CUSTOMER)).toEqual([]);
    expect(notBrought('input.total', null)).toEqual([]);
  });
});

describe('placesNotBrought', () => {
  const doc = (filter: Record<string, Record<string, unknown>>, steps: FlowDocument['steps']): FlowDocument => ({
    name: '',
    enabled: true,
    trigger: { kind: 'event', event: 'customer.customer.created', filter },
    steps,
  });

  it('«Only when…» by `trigger`, each step by its id, in the order of the column', () => {
    const steps: FlowDocument['steps'] = [
      { id: 's1', kind: 'ask', title: 'Fine, {{input.name}}?', details: '', role: '', hours: 24, on_no: 'stop' },
      { id: 's2', kind: 'condition', when: { 'input.total': { gt: 100 } } },
      { id: 's3', kind: 'command', operation: 'task.task.create', params: { title: '{{input.guest_name}}' } },
    ] as FlowDocument['steps'];
    expect(placesNotBrought(doc({ 'input.payment_method_name': { eq: 'Card' } }, steps), CUSTOMER)).toEqual(['trigger', 's2', 's3']);
    expect(placesNotBrought(doc({ 'input.name': { eq: 'Ana' } }, steps), CUSTOMER)).toEqual(['s2', 's3']);
  });

  it('a datum the automation asks whether it came is no datum it misses, wherever it reads it (hub#5447)', () => {
    const notice = { kind: 'command', operation: 'whatsapp_inbox.message.notify', params: { phone: 'steps.s3.phone', text: 'Confirmed!' } };
    const steps = [
      { id: 's6', ...notice, run_if: { 'input.by_customer': { exists: false } } },
      { id: 's7', ...notice, run_if: { 'input.by_customer': { eq: true }, 'steps.s5.source': { neq: 'whatsapp' } } },
    ] as FlowDocument['steps'];
    expect(placesNotBrought(doc({}, steps), CUSTOMER)).toEqual([]);
    expect(placesNotBrought(doc({}, steps.slice(1)), CUSTOMER)).toEqual(['s7']);
    const guarded = [{ id: 's2', kind: 'condition', when: { 'input.total': { exists: true } } }, ...steps.slice(1)] as FlowDocument['steps'];
    expect(placesNotBrought(doc({ 'input.by_customer': { exists: true } }, guarded), CUSTOMER)).toEqual([]);
    expect(notBrought('input.by_customer', CUSTOMER, new Set(['input.by_customer']))).toEqual([]);
  });

  it('none without an example of the event, or when it does not start on one', () => {
    const steps = [{ id: 's1', kind: 'condition', when: { 'input.total': { gt: 100 } } }] as FlowDocument['steps'];
    expect(placesNotBrought(doc({}, steps), null)).toEqual([]);
    expect(placesNotBrought({ ...doc({}, []), trigger: { kind: 'manual' } }, CUSTOMER)).toEqual([]);
  });
});
