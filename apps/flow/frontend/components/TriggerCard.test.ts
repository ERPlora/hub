// «When this happens…» (WORKBOOK FLOW-F10): the first card of the column says in words when the
// automation starts and opens to choose it — something happens (from the events of this business, in
// words, with «Only when…»), a schedule (every day, week or month at a time), once at a date and time,
// or only by hand —; the server's refusals show next to the field.
import { Combo } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import type { CatalogOut } from '../operations/catalog';
import type { Trigger } from '../operations/document';
import type { FixedByAppOut } from '../operations/flows';
import { click, ionValue, mountFlow } from '../__tests__/mount-flow';
import ConditionRows from './ConditionRows.vue';
import TriggerCard from './TriggerCard.vue';

const CATALOG = {
  off_apps: [],
  events: [
    { name: 'sale.sale.completed', app: 'sale', app_name: 'Sales' },
    { name: 'customer.group.deleted', app: 'customer', app_name: 'Customers' },
  ],
  actions: [],
} as CatalogOut;

async function setup(modelValue: Trigger, open = true, errors: Record<string, string> = {}) {
  const m = await mountFlow(TriggerCard, { props: { modelValue, open, catalog: CATALOG, choices: [], steps: [], errors } });
  const emitted = () => (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value);
  return { ...m, emitted };
}

describe('TriggerCard', () => {
  it('says when it starts and opens on a tap', async () => {
    const s = await setup({ kind: 'event', event: 'sale.sale.completed' }, false);
    expect(s.find('flow-trigger-open').text()).toContain('When this happens…');
    expect(s.find('flow-trigger-open').text()).toContain('When a sale is charged');
    expect(s.find('flow-trigger-panel').exists()).toBe(false);
    await click(s.find('flow-trigger-open').element);
    expect(s.wrapper.emitted('toggle')).toHaveLength(1);
  });

  it('chooses what happens among the events of this business, in words with their app, and its «Only when…»', async () => {
    const s = await setup({ kind: 'event', event: '' });
    const combo = s.wrapper.findComponent(Combo);
    expect(combo.props('options')).toEqual([
      { id: 'customer.group.deleted', label: 'a customer group is deleted', hint: 'Customers' },
      { id: 'sale.sale.completed', label: 'a sale is charged', hint: 'Sales' },
    ]);
    combo.vm.$emit('update:modelValue', { id: 'sale.sale.completed', label: 'a sale is charged' });
    expect(s.emitted()).toEqual([{ kind: 'event', event: 'sale.sale.completed' }]);
    s.wrapper.findComponent(ConditionRows).vm.$emit('update:modelValue', { 'input.total': { gt: 10000 } });
    expect(s.emitted().at(-1)).toEqual({ kind: 'event', event: '', filter: { 'input.total': { gt: 10000 } } });
  });

  it('looking for «carrito» finds Cart & Checkout’s events in its own words, with no online shop it does not have', async () => {
    const carts = {
      off_apps: [],
      events: [
        { name: 'cart_checkout.cart.abandoned', app: 'cart_checkout', app_name: 'Carrito y pago' },
        { name: 'cart_checkout.checkout.initiated', app: 'cart_checkout', app_name: 'Carrito y pago' },
        { name: 'cart_checkout.customer.erased', app: 'cart_checkout', app_name: 'Carrito y pago' },
      ],
      actions: [],
    } as CatalogOut;
    const m = await mountFlow(TriggerCard, {
      locale: 'es',
      props: { modelValue: { kind: 'event', event: '' }, open: true, catalog: carts, choices: [], steps: [], errors: {} },
    });
    const options = m.wrapper.findComponent(Combo).props('options') as Array<{ label: string }>;
    expect(options.filter((option) => option.label.includes('carrito')).map((option) => option.label)).toEqual([
      'se abandona un carrito',
      'se borran los carritos de un cliente',
      'se inicia un pedido desde un carrito',
    ]);
  });

  it('«Something happens» no longer says it does not start on its own: the worker hands it every event (FLOW-F21)', async () => {
    const s = await setup({ kind: 'event', event: 'sale.sale.completed' });
    expect(s.find('flow-trigger-event').exists()).toBe(true);
    expect(s.find('flow-trigger-event-notice').exists()).toBe(false);
    expect(s.wrapper.text()).not.toContain('does not start on its own');
  });

  it('a schedule: how often, which day and what time', async () => {
    const s = await setup({ kind: 'manual' });
    await ionValue(s.find('flow-trigger-kind').element, 'schedule');
    expect(s.emitted().at(-1)).toEqual({ kind: 'schedule', every: 'day', time: '09:00' });
    await s.wrapper.setProps({ modelValue: { kind: 'schedule', every: 'day', time: '09:00' } });
    await ionValue(s.find('flow-trigger-every').element, 'week');
    expect(s.emitted().at(-1)).toEqual({ kind: 'schedule', every: 'week', weekday: 0, time: '09:00' });
    await s.wrapper.setProps({ modelValue: { kind: 'schedule', every: 'week', weekday: 0, time: '09:00' } });
    await ionValue(s.find('flow-trigger-weekday').element, 4);
    await pick(s.find('flow-trigger-time').element, '18:30');
    expect(s.emitted().slice(-2)).toEqual([
      { kind: 'schedule', every: 'week', weekday: 4, time: '09:00' },
      { kind: 'schedule', every: 'week', weekday: 0, time: '18:30' },
    ]);
    await ionValue(s.find('flow-trigger-every').element, 'month');
    expect(s.emitted().at(-1)).toEqual({ kind: 'schedule', every: 'month', day: 1, time: '09:00' });
  });

  it('the day of the month is a text box with the number keyboard: «1,5» stays as typed for the server to refuse under it, never day 1 or 15', async () => {
    const monthly: Trigger = { kind: 'schedule', every: 'month', day: 1, time: '09:00' };
    const s = await setup(monthly, true, { 'trigger.day': 'Enter a whole number.' });
    const day = s.find('flow-trigger-day').element as HTMLElement & { type?: string; inputmode?: string; errorText?: string };
    expect([day.type, day.inputmode, day.errorText]).toEqual(['text', 'numeric', 'Enter a whole number.']);
    await ionValue(day, '1,5', 'ionInput');
    expect(s.emitted().at(-1)).toEqual({ ...monthly, day: '1,5' });
    await ionValue(day, '15', 'ionInput');
    expect(s.emitted().at(-1)).toEqual({ ...monthly, day: 15 });
  });

  it('once at a date and time, picked in the app’s calendar and sent with its offset', async () => {
    const s = await setup({ kind: 'at', at: '' });
    const label = (testid: string) => (s.find(testid).element as HTMLElement & { label?: string }).label;
    expect([label('flow-trigger-at-date'), label('flow-trigger-at-time')]).toEqual(['Date', 'Time']);
    await pick(s.find('flow-trigger-at-date').element, '2026-11-01');
    expect(s.emitted().at(-1), 'a day alone is no instant yet').toEqual({ kind: 'at', at: '' });
    await pick(s.find('flow-trigger-at-time').element, '09:00');
    const sent = s.emitted().at(-1) as { kind: string; at: string };
    expect(sent.kind).toBe('at');
    expect(new Date(sent.at).getTime()).toBe(new Date('2026-11-01T09:00').getTime());
  });

  it('a condition its app puts on its «Only when…» is set by its app: its value changes, it never comes off (FLOW-F36)', async () => {
    const fixedByApp: FixedByAppOut = { app: 'whatsapp_inbox', app_name: 'WhatsApp inbox', event: 'sale.sale.completed', filter: ['input.source'], pinned: {} };
    const filter = { 'input.source': { eq: 'live' }, 'input.total': { gt: 10 } };
    const m = await mountFlow(TriggerCard, {
      props: { modelValue: { kind: 'event', event: 'sale.sale.completed', filter }, open: true, catalog: CATALOG, choices: [], steps: [], errors: {}, fixedByApp },
    });
    expect(m.find('flow-trigger-filter-remove-0').exists()).toBe(false);
    expect((m.find('flow-trigger-filter-path-0').element as unknown as { disabled: boolean }).disabled).toBe(true);
    expect((m.find('flow-trigger-filter-path-1').element as unknown as { disabled: boolean }).disabled).toBe(false);
    expect(m.find('flow-trigger-filter-locked-0').text()).toBe('Set by WhatsApp inbox: you can change it, not take it off.');
    // The owner's own condition still comes off.
    expect(m.find('flow-trigger-filter-remove-1').exists()).toBe(true);
    expect(m.find('flow-trigger-filter-locked-1').exists()).toBe(false);
    // Started with something else, nothing of its app is on it.
    const other = await mountFlow(TriggerCard, {
      props: { modelValue: { kind: 'event', event: 'customer.group.deleted', filter }, open: true, catalog: CATALOG, choices: [], steps: [], errors: {}, fixedByApp },
    });
    expect(other.find('flow-trigger-filter-remove-0').exists()).toBe(true);
  });

  it('an event of an app that is off says so in place, in its language, until the app is on again (hub#1054)', async () => {
    const modelValue: Trigger = { kind: 'event', event: 'task.task.created' };
    const off = { events: [], actions: [], off_apps: [{ app: 'task', app_name: 'Tasks' }] } as unknown as CatalogOut;
    const s = await mountFlow(TriggerCard, { props: { modelValue, open: true, catalog: off, choices: [], steps: [], errors: {} } });
    expect(s.wrapper.findComponent(Combo).props('errorText')).toBe('Its app, Tasks, is off in this business: turn it on in Apps, or choose another event.');
    const es = await mountFlow(TriggerCard, {
      locale: 'es',
      props: { modelValue, open: true, catalog: { ...off, off_apps: [{ app: 'task', app_name: 'Tareas' }] }, choices: [], steps: [], errors: {} },
    });
    expect(es.wrapper.findComponent(Combo).props('errorText')).toBe('Su app, Tareas, está apagada en este negocio: enciéndela en Apps o elige otro aviso.');
    const on = { ...off, events: [{ name: 'task.task.created', app: 'task', app_name: 'Tasks' }], off_apps: [] } as unknown as CatalogOut;
    await s.wrapper.setProps({ catalog: on });
    expect(s.wrapper.findComponent(Combo).props('errorText')).toBeFalsy();
  });

  it('shows the server’s refusals next to their field', async () => {
    const s = await setup({ kind: 'event', event: 'spa.sauna.heated' }, true, { 'trigger.event': 'That does not happen in this business.' });
    expect(s.wrapper.findComponent(Combo).props('errorText')).toBe('That does not happen in this business.');
    const at = await setup({ kind: 'at', at: '2020-01-01T09:00:00Z' }, true, { 'trigger.at': 'That date and time has already passed.' });
    expect(at.find('flow-trigger-error').text()).toBe('That date and time has already passed.');
  });
});
