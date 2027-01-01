// «Which data?» (WORKBOOK FLOW-F11): the data a step can insert, grouped by where they come from — what
// started the automation, with a real example of this business, and what each earlier step leaves —;
// one tap picks it. Without data it says what to do first; while the catalog is read, «Loading…»; if it could not
// be read, the error with «Retry» (hub#969).
import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import { computed } from 'vue';

import { catalogNames, internalCodesIn, screenText } from '../__tests__/internal-codes';
import { click, mountFlow, saleCharged, settle, TASK_CATALOG, TASK_STEPS, whatsappReceived } from '../__tests__/mount-flow';
import { TRIGGER_EVENT } from '../composables/useTriggerEvent';
import type { CatalogOut } from '../../../../frontend/generated/operation-types/flow';
import FieldPicker from './FieldPicker.vue';

async function setup(choices: unknown[], more: Record<string, unknown> = {}) {
  const { locale, ...props } = more as { locale?: 'en' | 'es' };
  const m = await mountFlow(FieldPicker, { props: { open: true, choices, steps: TASK_STEPS, catalog: TASK_CATALOG, ...props }, locale });
  await settle();
  return m;
}

describe('FieldPicker', () => {
  it('groups the data by where they come from, each with its words and its example', async () => {
    const m = await setup([
      { path: 'input.total', group: 'input', example: 12500 },
      { path: 'steps.s1.number', group: 's1', example: undefined },
    ]);
    expect(m.find('flow-picker-group-input').text()).toBe('What brought it');
    expect(m.find('flow-picker-group-s1').text()).toBe('What step 1 left');
    expect(m.find('flow-picker-input.total').text()).toContain('Total');
    expect(m.find('flow-picker-input.total').text()).toContain('e.g. 12500');
    expect(m.find('flow-picker-steps.s1.number').text()).toContain('1. Create a task › Number');
  });

  it('says each example as the screen says it: a yes or a no, a date at the business’s clock, nothing for an empty one (hub#2729)', async () => {
    const m = await setup(
      [
        { path: 'input.tax_included', group: 'input', example: true },
        { path: 'input.is_test', group: 'input', example: false },
        { path: 'input.stock_after', group: 'input', example: '9.750' },
        { path: 'input.appointment_id', group: 'input', example: null },
        { path: 'input.created_at', group: 'input', example: '2026-11-27T23:38:51.945538+00:00' },
      ],
      { locale: 'es' },
    );
    expect(m.find('flow-picker-input.tax_included').text()).toContain('p. ej. Sí');
    expect(m.find('flow-picker-input.is_test').text()).toContain('p. ej. No');
    expect(m.find('flow-picker-input.stock_after').text()).toMatch(/p\. ej\. 9,75$/);
    expect(m.find('flow-picker-input.appointment_id').text()).not.toContain('p. ej.');
    expect(m.find('flow-picker-input.created_at').text()).toMatch(/p\. ej\. 2\d nov 2026, \d{1,2}:38$/);
    expect(m.wrapper.text()).not.toMatch(/true|false|null|T23:38/);
  });

  // hub#4815 (FLOW-F11): a day without an hour (a shift's working day, a reservation's date) said «e.g. 2026-12-26»,
  // as kept, while the question says it «26 dic 2026».
  it('says the example of a day without an hour as the language writes it, never as it is kept', async () => {
    const day = [{ path: 'input.business_day', group: 'input', example: '2026-12-26' }];
    const es = await setup(day, { locale: 'es' });
    const en = await setup(day, { locale: 'en' });
    expect(es.find('flow-picker-input.business_day').text()).toMatch(/p\. ej\. 26 dic 2026$/);
    expect(en.find('flow-picker-input.business_day').text()).toMatch(/e\.g\. Dec 26, 2026$/);
  });

  // hub#3348 (FLOW-F10, F11): the last WhatsApp message brought its direction as the app keeps it («inbound»); its
  // example is the words the app gives that value.
  it('says the example of a datum its event lists by the words of the value', async () => {
    const received = whatsappReceived('es');
    const catalog = { ...TASK_CATALOG, events: [received] } as unknown as CatalogOut;
    const m = await mountFlow(FieldPicker, {
      locale: 'es',
      provide: { [TRIGGER_EVENT as symbol]: computed(() => received.name) },
      props: { open: true, choices: [{ path: 'input.direction', group: 'input', example: 'inbound' }], steps: TASK_STEPS, catalog },
    });
    await settle();
    expect(m.find('flow-picker-input.direction').text()).toContain('p. ej. Del cliente');
    expect(m.find('flow-picker-input.direction').text()).not.toContain('inbound');
  });

  // hub#3340 (FLOW-F11): on a Spanish screen the last charge said «e.g. invoice» and «e.g. Card».
  it('says no example as it is kept: each listed value by its words, at any depth', async () => {
    const charged = saleCharged('es');
    const catalog = { ...TASK_CATALOG, events: [charged] } as unknown as CatalogOut;
    const examples = { document_type: 'invoice', payment_method_name: 'Card', 'source.type': 'sale', weekday: 4, customer_name: 'Ana' };
    const m = await mountFlow(FieldPicker, {
      locale: 'es',
      provide: { [TRIGGER_EVENT as symbol]: computed(() => charged.name) },
      props: { open: true, choices: Object.entries(examples).map(([datum, example]) => ({ path: `input.${datum}`, group: 'input', example })), steps: TASK_STEPS, catalog },
    });
    await settle();
    const said = screenText(m.find('flow-picker'));
    for (const words of ['Factura', 'Tarjeta', 'Venta del TPV', 'Viernes', 'Ana']) expect(said).toContain(`p. ej. ${words}`);
    expect(internalCodesIn(said, catalogNames(catalog))).toEqual([]);
  });

  // hub#4327 (FLOW-F11): «Product» gave the internal id of the last product as its example.
  it('gives no example of the reference of a record: the row keeps its name, and it is still picked', async () => {
    const id = '01a2a748-e608-71f1-99bb-e3872f12a695';
    const m = await setup(
      [
        { path: 'input.product_id', group: 'input', example: id },
        { path: 'input.source.id', group: 'input', example: id.toUpperCase() },
        { path: 'input.reference', group: 'input', example: `Pedido ${id.slice(0, 8)}` },
      ],
      { locale: 'es' },
    );
    const row = m.find('flow-picker-input.product_id');
    expect(screenText(row)).toBe('Producto');
    expect(row.find('ion-note').exists()).toBe(false);
    expect(m.find('flow-picker-input.source.id').find('ion-note').exists()).toBe(false);
    expect(m.find('flow-picker-input.reference').text()).toContain('p. ej. Pedido 01a2a748');
    expect(internalCodesIn(screenText(m.find('flow-picker')), catalogNames(TASK_CATALOG))).toEqual([]);
    await click(row.element);
    expect(m.wrapper.emitted('pick')).toEqual([['input.product_id']]);
  });

  it('a tap picks the datum and closes', async () => {
    const m = await setup([{ path: 'input.total', group: 'input', example: 1 }]);
    await click(m.find('flow-picker-input.total').element);
    expect(m.wrapper.emitted('pick')).toEqual([['input.total']]);
    expect(m.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('without data says what to do first', async () => {
    const m = await setup([]);
    expect(m.find('flow-picker-none').text()).toBe(
      'There is no data to insert here yet: choose what happens first, or add an action before.',
    );
  });

  // FLOW-F27: inside a call, the secrets and the call's no-repeat key are offered too, by name.
  it('offers the secrets and the no-repeat key of a call under their own headings', async () => {
    const m = await setup([
      { path: 'secret.STRIPE_KEY', group: 'secret', example: undefined },
      { path: 'run.idempotency_key', group: 'run', example: undefined },
    ]);
    expect(m.find('flow-picker-group-secret').text()).toBe('Secrets');
    expect(m.find('flow-picker-group-run').text()).toBe('This call');
    expect(m.find('flow-picker-secret.STRIPE_KEY').text()).toContain('Secret “STRIPE_KEY”');
    expect(m.find('flow-picker-run.idempotency_key').text()).toContain('No-repeat key');
  });

  // hub#969: opened before the catalog of actions is in, it says it is loading, never that there is nothing.
  it('while the catalog is read says «Loading…», not that there is nothing, and offers nothing yet', async () => {
    const m = await setup([{ path: 'input.total', group: 'input', example: 1 }], { catalog: null, loading: true });
    expect(m.find('flow-picker-loading').text()).toBe('Loading…');
    expect(m.find('flow-picker-loading').attributes('role')).toBe('status');
    expect(m.find('flow-picker-none').exists()).toBe(false);
    expect(m.find('flow-picker-input.total').exists()).toBe(false);
  });

  it('a catalog that could not be read is said in red with «Retry», never «nothing to insert»; what is known stays', async () => {
    const failure = new ApiError(500, 'internal_error', 'Internal error');
    const m = await setup([{ path: 'input.total', group: 'input', example: 1 }], { catalog: null, error: failure });
    expect(m.find('flow-picker-error').text()).toContain('What automations can use here could not be read.');
    expect(m.find('flow-picker-error').text()).not.toContain('Internal error');
    expect(m.find('flow-picker-loading').exists()).toBe(false);
    expect(m.find('flow-picker-input.total').exists()).toBe(true);
    await click(m.find('flow-picker-retry').element);
    expect(m.wrapper.emitted('retry')).toEqual([[]]);
    expect(m.wrapper.emitted('update:open')).toBeUndefined();

    const empty = await setup([], { catalog: null, error: failure });
    expect(empty.find('flow-picker-error').exists()).toBe(true);
    expect(empty.find('flow-picker-none').exists()).toBe(false);
  });
});
