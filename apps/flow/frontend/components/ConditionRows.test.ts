// «Only continue if…» and «Only when…» (WORKBOOK FLOW-F10, F11): one row per comparison — Data, Is,
// Value —, every one must hold. The data are chosen from what the automation has; «present» asks
// yes or no; «one of» takes values separated by commas; a number typed is sent as one.
import { describe, expect, it } from 'vitest';
import { computed, shallowRef } from 'vue';

import { catalogNames, internalCodesIn, internalCodesInValues, screenText } from '../__tests__/internal-codes';
import { click, ionValue, mountFlow, saleCharged, TASK_LISTS, whatsappReceived } from '../__tests__/mount-flow';
import { EVENT_SAMPLE, type SampleState } from '../composables/useEventSample';
import { TRIGGER_EVENT } from '../composables/useTriggerEvent';
import type { CatalogOut } from '../operations/catalog';
import ConditionRows from './ConditionRows.vue';

/** The WhatsApp inbox lists the values of a message's direction and source, said in the reader's language. */
const LISTED = { off_apps: [], actions: [], events: [whatsappReceived('es')] } as CatalogOut;
const RECEIVED = whatsappReceived().name;

const CHOICES = [
  { path: 'input.total', group: 'input', example: 12500 },
  { path: 'input.customer_id', group: 'input', example: 'c-1' },
];

async function setup(modelValue: Record<string, Record<string, unknown>>, pick?: () => Promise<string | null>) {
  const m = await mountFlow(ConditionRows, { props: { modelValue, choices: CHOICES, steps: [], catalog: null, testid: 'cond', pick } });
  const emitted = () => (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value);
  const el = (testid: string) => m.find(testid).element;
  return { ...m, emitted, el };
}

describe('ConditionRows', () => {
  // hub#4455: it was thrown away on saving, without a word.
  it('a row without its datum goes up with the others, and says there what the server says of it', async () => {
    const s = await setup({ 'input.total': { gte: 10000 } });
    await click(s.el('cond-add'));
    await ionValue(s.el('cond-value-1'), '200', 'ionInput');
    expect(s.emitted().at(-1)).toEqual({ 'input.total': { gte: 10000 }, '': { eq: 200 } });

    await s.wrapper.setProps({ modelValue: s.emitted().at(-1) as never, error: 'Choose the “Data” of this condition.' });
    const said = (testid: string) => (s.el(testid) as HTMLIonSelectElement & { errorText?: string }).errorText;
    expect([said('cond-path-0'), said('cond-path-1')]).toEqual([undefined, 'Choose the “Data” of this condition.']);
    expect(s.el('cond-path-1').classList.contains('ion-invalid')).toBe(true);
    expect(s.find('cond-reason').exists()).toBe(false);
  });

  it('with nothing to choose as its datum, what is missing is said under the rows, not in the greyed field', async () => {
    const s = await setup({ '': { eq: 200 } });
    await s.wrapper.setProps({ choices: [], error: 'Choose the “Data” of this condition.' } as never);
    const field = s.el('cond-path-0') as HTMLIonSelectElement & { errorText?: string };
    expect([field.disabled, field.errorText]).toEqual([true, undefined]);
    expect(field.classList.contains('ion-invalid')).toBe(true);
    expect(s.find('cond-reason').text()).toBe('Choose the “Data” of this condition.');
  });

  it('an empty row counts from the moment it is added', async () => {
    const s = await setup({});
    await click(s.el('cond-add'));
    expect(s.emitted()).toEqual([{ '': { eq: '' } }]);
  });

  it('what is wrong with rows that have their datum is said under them', async () => {
    const s = await setup({});
    await s.wrapper.setProps({ error: 'Add at least one comparison.' } as never);
    expect(s.find('cond-reason').text()).toBe('Add at least one comparison.');
  });

  it('paints one row per comparison, the data in words', async () => {
    const s = await setup({ 'input.total': { gte: 10000 } });
    expect((s.el('cond-path-0') as HTMLIonSelectElement & { value: string }).value).toBe('input.total');
    expect(s.find('cond-path-0').text()).toContain('Total');
    expect((s.el('cond-op-0') as unknown as { value: string }).value).toBe('gte');
    expect((s.el('cond-value-0') as unknown as { value: string }).value).toBe('10000');
  });

  it('a value typed is sent as a number when it is one, and the operator changes', async () => {
    const s = await setup({ 'input.total': { gte: 10000 } });
    await ionValue(s.el('cond-value-0'), '5000', 'ionInput');
    await ionValue(s.el('cond-op-0'), 'lt');
    expect(s.emitted()).toEqual([{ 'input.total': { gte: 5000 } }, { 'input.total': { lt: 5000 } }]);
  });

  it('«present» asks yes or no; «one of» takes a list', async () => {
    const s = await setup({ 'input.customer_id': { exists: true } });
    expect((s.el('cond-value-0') as unknown as { value: string }).value).toBe('true');
    await ionValue(s.el('cond-value-0'), 'false');
    await ionValue(s.el('cond-op-0'), 'in');
    await ionValue(s.el('cond-value-0'), 'a, b, 3', 'ionInput');
    expect(s.emitted().at(-1)).toEqual({ 'input.customer_id': { in: ['a', 'b', 3] } });
    expect(s.find('cond-hint-0').text()).toBe('Separate the values with commas.');
  });

  // hub#4309: «2,5» was kept as the text «2,5», which no stock is under: the automation never went on, without a word.
  describe('a figure with decimals, with the Hub in Spanish', () => {
    async function inSpanish(modelValue: Record<string, Record<string, unknown>>) {
      const m = await mountFlow(ConditionRows, { locale: 'es', props: { modelValue, choices: CHOICES, steps: [], catalog: null, testid: 'cond' } });
      const value = () => (m.find('cond-value-0').element as unknown as { value: string }).value;
      const type = (text: string) => ionValue(m.find('cond-value-0').element, text, 'ionInput');
      const last = () => (m.wrapper.emitted('update:modelValue') ?? []).at(-1)?.[0];
      const compare = (op: string) => ionValue(m.find('cond-op-0').element, op);
      return { ...m, value, type, last, compare };
    }

    it.each(['2,5', '2.5'])('«%s» is sent as the number, and stays as typed while it is typed', async (text) => {
      const s = await inSpanish({ 'input.total': { lt: 1 } });
      await s.type(text);
      expect(s.last()).toEqual({ 'input.total': { lt: 2.5 } });
      await s.wrapper.setProps({ modelValue: s.last() as never });
      expect(s.value()).toBe(text);
    });

    // hub#4284: «1.000» was saved as 1, and the automation started with every invoice.
    it('«1.000,50» is sent as a thousand and a half, as every amount of the Hub reads it', async () => {
      const s = await inSpanish({ 'input.total': { gte: 1 } });
      await s.type('1.000,50');
      expect(s.last()).toEqual({ 'input.total': { gte: 1000.5 } });
    });

    it('«1.000», which reads two ways, stays as typed, also after changing the comparison, never as one of them', async () => {
      const s = await inSpanish({ 'input.total': { gte: 1 } });
      await s.type('1.000');
      expect(s.last()).toEqual({ 'input.total': { gte: '1.000' } });
      await s.compare('lt');
      expect(s.last()).toEqual({ 'input.total': { lt: '1.000' } });
      expect(s.value()).toBe('1.000');
    });

    it('the zero of a figure half typed is not taken off («2,0» on the way to «2,05»)', async () => {
      const s = await inSpanish({ 'input.total': { lt: 1 } });
      await s.type('2,0');
      expect(s.last()).toEqual({ 'input.total': { lt: 2 } });
      expect(s.value()).toBe('2,0');
    });

    it.each([2.5, '2.5', '2,5'])('one saved as %j opens with its comma', async (saved) => {
      expect((await inSpanish({ 'input.total': { lt: saved } })).value()).toBe('2,5');
    });

    it('«one of» takes them separated by semicolons, says so and opens them the same', async () => {
      const s = await inSpanish({ 'input.total': { in: [2.5, 3] } });
      expect(s.value()).toBe('2,5; 3');
      expect(s.find('cond-hint-0').text()).toBe('Separa los valores con comas; si alguno lleva decimales, con punto y coma (2,5; 3).');
      await s.type('2,5; 4');
      expect(s.last()).toEqual({ 'input.total': { in: [2.5, 4] } });
    });

    it('«contains» looks for the text as it is typed; another comparison reads its figure', async () => {
      const s = await inSpanish({ 'input.total': { contains: 'v' } });
      await s.type('2,5');
      expect(s.last()).toEqual({ 'input.total': { contains: '2,5' } });
      await s.compare('lt');
      expect(s.last()).toEqual({ 'input.total': { lt: 2.5 } });
      await s.compare('contains');
      expect(s.last()).toEqual({ 'input.total': { contains: '2,5' } });
      expect(s.value()).toBe('2,5');
      await s.compare('in');
      expect(s.last()).toEqual({ 'input.total': { in: [2.5] } });
    });

    it('what was typed does not come back once the value is another', async () => {
      const s = await inSpanish({ 'input.total': { lt: 1 } });
      await s.type('2,5');
      await s.compare('exists');
      await s.compare('lt');
      expect(s.last()).toEqual({ 'input.total': { lt: '' } });
      expect(s.value()).toBe('');
    });

    it('a text with a comma in it stays a text', async () => {
      const s = await inSpanish({ 'input.total': { eq: 'v 2,5' } });
      expect(s.value()).toBe('v 2,5');
      await s.type('v 3,5');
      expect(s.last()).toEqual({ 'input.total': { eq: 'v 3,5' } });
    });
  });

  it('adds a row, which counts once its data is chosen, and removes one', async () => {
    const s = await setup({ 'input.total': { gte: 1 } });
    await click(s.el('cond-add'));
    expect(s.wrapper.findAll('[data-testid^="cond-row-"]')).toHaveLength(2);
    await ionValue(s.el('cond-path-1'), 'input.customer_id');
    expect(s.emitted().at(-1)).toEqual({ 'input.total': { gte: 1 }, 'input.customer_id': { eq: '' } });
    await click(s.el('cond-remove-0'));
    expect(s.emitted().at(-1)).toEqual({ 'input.customer_id': { eq: '' } });
  });

  it('compares with another datum: picked, shown in words as a pill and taken out again', async () => {
    let asked = 0;
    const s = await setup({ 'input.total': { gte: 10000 } }, async () => {
      asked += 1;
      return 'input.customer_id';
    });
    const insert = s.find('cond-insert-0');
    expect([insert.text(), insert.attributes('aria-label'), insert.attributes('title')]).toEqual(['', 'Insert data', 'Insert data']);
    await click(s.el('cond-insert-0'));
    expect(asked).toBe(1);
    expect(s.emitted().at(-1)).toEqual({ 'input.total': { gte: 'input.customer_id' } });
    expect(s.find('cond-pill-0').text()).toContain('Customer');
    expect(s.wrapper.find('[data-testid="cond-value-0"]').exists()).toBe(false);
    const unpill = s.find('cond-unpill-0');
    expect(unpill.attributes('title')).toBeDefined();
    expect(unpill.attributes('title')).toBe(unpill.attributes('aria-label'));
    await click(s.el('cond-unpill-0'));
    expect(s.emitted().at(-1)).toEqual({ 'input.total': { gte: '' } });
    expect(s.wrapper.find('[data-testid="cond-value-0"]').exists()).toBe(true);
  });

  it('a datum it was saved with is a pill even without a picker; «present» and «one of» insert none', async () => {
    const s = await setup({ 'input.total': { eq: 'input.customer_id' }, 'input.customer_id': { exists: true } });
    expect(s.find('cond-pill-0').text()).toContain('Customer');
    expect(s.wrapper.find('[data-testid="cond-insert-0"]').exists()).toBe(false);
    const picking = await setup({ 'input.customer_id': { exists: true } }, async () => 'input.total');
    expect(picking.wrapper.find('[data-testid="cond-insert-0"]').exists()).toBe(false);
    await ionValue(picking.el('cond-op-0'), 'in');
    expect(picking.wrapper.find('[data-testid="cond-insert-0"]').exists()).toBe(false);
  });

  // FLOW-F25, FLOW-F28: what a step leaves as yes or no («Failed», «Approved»…) is compared with Yes / No
  // chosen, never typed: a «yes» typed would be text and never hold.
  it('a yes-or-no datum of a step is compared with Yes or No, chosen', async () => {
    const choices = [...CHOICES, { path: 'steps.s1.approved', group: 's1', example: undefined }, { path: 'steps.s1.note', group: 's1', example: undefined }];
    const m = await mountFlow(ConditionRows, { props: { modelValue: { 'steps.s1.approved': { eq: true } }, choices, steps: [], catalog: null, testid: 'cond' } });
    const emitted = () => (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value);
    expect(m.find('cond-value-0').element.tagName).toBe('ION-SELECT');
    expect((m.find('cond-value-0').element as unknown as { value: string }).value).toBe('true');
    await ionValue(m.find('cond-value-0').element, 'false');
    expect(emitted().at(-1)).toEqual({ 'steps.s1.approved': { eq: false } });
    await ionValue(m.find('cond-path-0').element, 'steps.s1.note');
    expect(m.find('cond-value-0').element.tagName).toBe('ION-INPUT');
    await ionValue(m.find('cond-path-0').element, 'steps.s1.approved');
    expect(emitted().at(-1)).toEqual({ 'steps.s1.approved': { eq: true } });
  });

  // FLOW-F36: «Fill the gap when a customer cancels» comes with «By customer · equal to · Yes» set by Appointments; the
  // event's yes-or-no data are known by their value or by a real event's example, as there is no catalog of them.
  it('a yes-or-no datum of the event is compared with Yes or No, chosen, never the text «true»', async () => {
    const lockedBy = { app: 'Citas', paths: ['input.by_customer'] };
    const m = await mountFlow(ConditionRows, {
      locale: 'es',
      props: { modelValue: { 'input.by_customer': { eq: true } }, choices: [], steps: [], catalog: null, testid: 'cond', lockedBy },
    });
    const value = m.find('cond-value-0');
    expect(value.element.tagName).toBe('ION-SELECT');
    expect(value.findAll('ion-select-option').map((option) => option.text())).toEqual(['Sí', 'No']);
    await ionValue(value.element, 'false');
    expect((m.wrapper.emitted('update:modelValue') ?? []).map(([emitted]) => emitted).at(-1)).toEqual({ 'input.by_customer': { eq: false } });
    const sampled = await mountFlow(ConditionRows, {
      props: { modelValue: {}, choices: [{ path: 'input.by_customer', group: 'input', example: false }], steps: [], catalog: null, testid: 'cond' },
    });
    await click(sampled.find('cond-add').element);
    await ionValue(sampled.find('cond-path-0').element, 'input.by_customer');
    expect(sampled.find('cond-value-0').element.tagName).toBe('ION-SELECT');
    expect((sampled.wrapper.emitted('update:modelValue') ?? []).map(([emitted]) => emitted).at(-1)).toEqual({ 'input.by_customer': { eq: true } });
  });

  // hub#3348 (FLOW-F10): «WhatsApp → booked appointment» comes with «Direction · equal to · inbound» and «Source · equal
  // to · live», set by the WhatsApp inbox: a datum whose event's app lists its values is chosen from them by their words,
  // one or several, never typed nor shown as the app keeps it.
  it('a datum whose event lists its values is chosen from them, by their words', async () => {
    const lockedBy = { app: 'Bandeja de WhatsApp', paths: ['input.direction', 'input.source'] };
    const m = await mountFlow(ConditionRows, {
      locale: 'es',
      provide: { [TRIGGER_EVENT as symbol]: computed(() => RECEIVED) },
      props: { modelValue: { 'input.direction': { eq: 'inbound' }, 'input.source': { eq: 'live' } }, choices: [], steps: [], catalog: LISTED, testid: 'cond', lockedBy },
    });
    const emitted = () => (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value);
    const direction = m.find('cond-value-0');
    expect(direction.element.tagName).toBe('ION-SELECT');
    expect((direction.element as unknown as { value: string }).value).toBe('inbound');
    expect(direction.findAll('ion-select-option').map((option) => option.text())).toEqual(['Del cliente', 'Del negocio']);
    const held = m.wrapper.findAll('ion-input').map((field) => String((field.element as unknown as { value: unknown }).value ?? ''));
    expect(internalCodesInValues(held, catalogNames(LISTED))).toEqual([]);
    expect(internalCodesIn(screenText(m.wrapper), catalogNames(LISTED))).toEqual([]);
    await ionValue(direction.element, 'outbound');
    expect(emitted().at(-1)).toEqual({ 'input.direction': { eq: 'outbound' }, 'input.source': { eq: 'live' } });
    await ionValue(m.find('cond-op-1').element, 'in');
    const source = m.find('cond-value-1');
    expect([source.element.tagName, (source.element as unknown as { multiple: boolean }).multiple]).toEqual(['ION-SELECT', true]);
    expect(m.wrapper.find('[data-testid="cond-hint-1"]').exists()).toBe(false);
    await ionValue(source.element, ['live', 'history']);
    expect(emitted().at(-1)).toEqual({ 'input.direction': { eq: 'outbound' }, 'input.source': { in: ['live', 'history'] } });
  });

  // hub#4471: «High», typed as the screen says it, never matched the `high` the step leaves.
  it('a datum an earlier step leaves from a list is compared with one chosen by its words', async () => {
    const steps = [{ id: 's1', kind: 'command', operation: 'task.task.create', params: {} }];
    const m = await mountFlow(ConditionRows, { props: { modelValue: { 'steps.s1.priority': { eq: '' } }, choices: [], steps, catalog: TASK_LISTS, testid: 'cond' } });
    const value = m.find('cond-value-0');
    expect(value.findAll('ion-select-option').map((option) => option.text())).toEqual(['Low', 'High']);
    await ionValue(value.element, 'high');
    expect(m.wrapper.emitted('update:modelValue')?.at(-1)).toEqual([{ 'steps.s1.priority': { eq: 'high' } }]);
  });

  describe('a value saved that is not on its list', () => {
    const CHARGED = { off_apps: [], actions: [], events: [saleCharged('es')] } as CatalogOut;
    type Value = string | string[];

    /** A condition on the payment method of a charged sale, which keeps «Card» for the «Tarjeta» of its screens. */
    async function paidWith(comparison: Record<string, unknown>) {
      const m = await mountFlow(ConditionRows, {
        locale: 'es',
        provide: { [TRIGGER_EVENT as symbol]: computed(() => 'sale.sale.completed') },
        props: { modelValue: { 'input.payment_method_name': comparison }, choices: [], steps: [], catalog: CHARGED, testid: 'cond' },
      });
      const value = () => m.find('cond-value-0');
      return {
        chosen: () => (value().element as unknown as { value: Value }).value,
        offered: () => value().findAll('ion-select-option').map((option) => [(option.element as unknown as { value: string }).value, option.text()]),
        choose: (next: Value) => ionValue(value().element, next),
        emitted: () => (m.wrapper.emitted('update:modelValue') ?? []).map(([now]) => now),
      };
    }
    const LIST = [['Cash', 'Efectivo'], ['Card', 'Tarjeta']];
    const TYPED = ['Tarjeta', 'Tarjeta (no está en la lista)'];

    it.each(['eq', 'neq'])('«%s»: is still seen in its row, marked apart from the one on the list, and goes once another is chosen', async (op) => {
      const s = await paidWith({ [op]: 'Tarjeta' });
      expect(s.chosen()).toBe('Tarjeta');
      expect(s.offered()).toEqual([...LIST, TYPED]);
      // Nothing changes by itself.
      expect(s.emitted()).toEqual([]);
      await s.choose('Card');
      expect(s.emitted()).toEqual([{ 'input.payment_method_name': { [op]: 'Card' } }]);
      expect(s.offered()).toEqual(LIST);
    });

    it('«one of»: is not lost when another is added, and goes once it is taken off', async () => {
      const s = await paidWith({ in: ['Cash', 'Tarjeta', 'Visa'] });
      expect(s.chosen()).toEqual(['Cash', 'Tarjeta', 'Visa']);
      expect(s.offered()).toEqual([...LIST, TYPED, ['Visa', 'Visa (no está en la lista)']]);
      await s.choose(['Cash', 'Tarjeta', 'Visa', 'Card']);
      expect(s.emitted().at(-1)).toEqual({ 'input.payment_method_name': { in: ['Cash', 'Tarjeta', 'Visa', 'Card'] } });
      expect(s.offered()).toEqual([...LIST, TYPED, ['Visa', 'Visa (no está en la lista)']]);
      await s.choose(['Cash', 'Card', 'Visa']);
      expect(s.offered()).toEqual([...LIST, ['Visa', 'Visa (no está en la lista)']]);
    });

    it('a row without a value yet offers the list alone', async () => {
      expect((await paidWith({ eq: '' })).offered()).toEqual(LIST);
    });
  });

  // hub#4828: moved from «Payment method name» to «Total», the row kept the «Card» chosen from the old list, as Sales
  // keeps it («Total igual a Card»).
  describe('a row moved to another datum', () => {
    const CHARGED = { off_apps: [], actions: [], events: [saleCharged('es')] } as CatalogOut;
    const choices = [...CHOICES, { path: 'input.subtotal', group: 'input', example: 10000 }];

    async function moved(from: Record<string, Record<string, unknown>>, to: string) {
      const m = await mountFlow(ConditionRows, {
        locale: 'es',
        provide: { [TRIGGER_EVENT as symbol]: computed(() => 'sale.sale.completed') },
        props: { modelValue: from, choices, steps: [], catalog: CHARGED, testid: 'cond' },
      });
      await ionValue(m.find('cond-path-0').element, to);
      return (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value).at(-1);
    }

    it('drops the value chosen from the list of the datum it had', async () => {
      expect(await moved({ 'input.payment_method_name': { eq: 'Card' } }, 'input.total')).toEqual({ 'input.total': { eq: '' } });
      expect(await moved({ 'input.payment_method_name': { in: ['Cash', 'Card'] } }, 'input.document_type')).toEqual({
        'input.document_type': { in: [] },
      });
    });

    it('keeps what was typed', async () => {
      expect(await moved({ 'input.total': { gt: 100 } }, 'input.subtotal')).toEqual({ 'input.subtotal': { gt: 100 } });
      expect(await moved({ 'input.payment_method_name': { eq: 'Visa' } }, 'input.total')).toEqual({ 'input.total': { eq: 'Visa' } });
    });

    it('keeps a value the new datum lists too: the status it had and the status it has', async () => {
      const both = { ...saleCharged('es'), choices: { status: [{ value: 'paid', label: 'Pagada' }], 'before.status': [{ value: 'paid', label: 'Pagada' }] } };
      const m = await mountFlow(ConditionRows, {
        locale: 'es',
        provide: { [TRIGGER_EVENT as symbol]: computed(() => 'sale.sale.completed') },
        props: { modelValue: { 'input.before.status': { eq: 'paid' } }, choices: [{ path: 'input.status', group: 'input', example: 'paid' }], steps: [], catalog: { ...CHARGED, events: [both] }, testid: 'cond' },
      });
      await ionValue(m.find('cond-path-0').element, 'input.status');
      expect((m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value).at(-1)).toEqual({ 'input.status': { eq: 'paid' } });
    });
  });

  it('another event lists nothing for the same datum: its value is typed', async () => {
    const m = await mountFlow(ConditionRows, {
      provide: { [TRIGGER_EVENT as symbol]: computed(() => 'sale.sale.completed') },
      props: { modelValue: { 'input.direction': { eq: 'north' } }, choices: [], steps: [], catalog: LISTED, testid: 'cond' },
    });
    expect(m.find('cond-value-0').element.tagName).toBe('ION-INPUT');
  });

  // hub#4342: with an event that never happened here, «Data» opened an empty list without a word.
  describe('without data of the event to choose', () => {
    const NEVER = { [EVENT_SAMPLE as symbol]: { sample: shallowRef(null), state: shallowRef<SampleState>('missing'), error: shallowRef(null), reload: async () => undefined } };
    const rows = (props: Record<string, unknown>) =>
      mountFlow(ConditionRows, { locale: 'es', provide: NEVER, props: { modelValue: undefined, choices: [], steps: [], catalog: null, testid: 'cond', ...props } });
    const dataList = (m: Awaited<ReturnType<typeof rows>>) => m.find('cond-path-0').element as unknown as { disabled: boolean };

    it('says why once a condition is added, and the empty list does not open', async () => {
      const m = await rows({});
      expect(m.find('cond-not-yet').exists()).toBe(false);
      await click(m.find('cond-add').element);
      expect(m.find('cond-not-yet').text()).toContain('aún no ha pasado en tu negocio');
      expect(dataList(m).disabled).toBe(true);
    });

    it('keeps open the list with the datum a row already has, or what an earlier step leaves', async () => {
      expect(dataList(await rows({ modelValue: { 'input.total': { gte: 1 } } })).disabled).toBe(false);
      const m = await rows({ choices: [{ path: 'steps.s1.number', group: 's1', example: undefined }] });
      await click(m.find('cond-add').element);
      expect(dataList(m).disabled).toBe(false);
    });
  });

  // hub#4828: what starts it changed, and a condition on a datum the new event did not bring never held, without a word.
  it('a row on a datum the last event of what starts it did not bring says so under it, also the datum it compares with', async () => {
    const provide = {
      [EVENT_SAMPLE as symbol]: { sample: shallowRef({ name: 'Ana' }), state: shallowRef<SampleState>('found'), error: shallowRef(null), reload: async () => undefined },
      [TRIGGER_EVENT as symbol]: computed(() => 'customer.customer.created'),
    };
    const modelValue = { 'input.payment_method_name': { eq: 'Card' }, 'input.name': { eq: 'Ana', neq: 'input.total' } };
    const m = await mountFlow(ConditionRows, { locale: 'es', provide, props: { modelValue, choices: CHOICES, steps: [], catalog: null, testid: 'cond' } });
    const said = (n: number) => (m.find(`cond-unbrought-${n}`).exists() ? m.find(`cond-unbrought-${n}`).text() : null);
    expect([said(0), said(1), said(2)]).toEqual([
      'La última vez que pasó «se crea una ficha de cliente» no trajo «Nombre de la forma de pago». Si no lo trae nunca, elige otro dato o quítalo.',
      null,
      'La última vez que pasó «se crea una ficha de cliente» no trajo «Total». Si no lo trae nunca, elige otro dato o quítalo.',
    ]);
  });
});
