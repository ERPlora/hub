// The form of «Ask the assistant» (WORKBOOK FLOW-F37): what it is asked (with data inserted), the reads and actions it
// may use — only the ones the assistant can use, each a permission of the automation —, whether a change waits for a
// yes («Ask me first») or it makes it on its own, and its most turns. Refusals show by field.
import { describe, expect, it } from 'vitest';

import type { CatalogOut } from '../operations/catalog';
import type { AssistantStep, Step } from '../operations/document';
import type { FixedByAppOut } from '../operations/flows';
import { catalogNames, internalCodesIn, internalCodesInValues, screenText } from '../__tests__/internal-codes';
import { ionValue, mountFlow } from '../__tests__/mount-flow';
import AssistantStepPanel from './AssistantStepPanel.vue';
import ValueBox from './ValueBox.vue';

const STEP: Step = { id: 's1', kind: 'assistant', prompt: 'Book {{input.name}}', tools: ['task.task.list'], mode: 'ask', max_rounds: 6 };

const action = (name: string, kind: 'command' | 'query', assistant: boolean, ask_first = false) => ({
  name, kind, app: 'task', app_name: 'Tasks', description: '', fields: [], outputs: [], assistant, ask_first,
});
const CATALOG: CatalogOut = {
  off_apps: [],
  events: [],
  actions: [
    action('task.task.list', 'query', true),
    action('task.task.create', 'command', true),
    action('customer.health.detail', 'query', false),
    action('reservation.reservation.cancel', 'command', true, true),
  ],
};
const options = (s: Awaited<ReturnType<typeof setup>>) =>
  (s.wrapper.findComponent({ name: 'Combo' }).props('options') as { id: string }[]).map((option) => option.id);

async function setup(step: Step = STEP, errors: Record<string, string> = {}) {
  const m = await mountFlow(AssistantStepPanel, { props: { step, index: 0, steps: [step], catalog: CATALOG, errors, pick: async () => 'input.name' } });
  const emitted = () => (m.wrapper.emitted('update:step') ?? []).map(([value]) => value as Step);
  const box = m.wrapper.findAllComponents(ValueBox).find((candidate) => candidate.props('testid') === 'flow-assistant-prompt-s1')!;
  return { ...m, emitted, box };
}

describe('AssistantStepPanel', () => {
  it('a tool of an app that is off says so under the tools, in its language, until the app is on again (hub#1054)', async () => {
    const step = { ...STEP, tools: ['task.task.list', 'appointment.appointment.cancel'] } as Step;
    const off = { ...CATALOG, off_apps: [{ app: 'appointment', app_name: 'Appointments' }] };
    const s = await mountFlow(AssistantStepPanel, { props: { step, index: 0, steps: [step], catalog: off, errors: {}, pick: async () => '' } });
    expect(s.find('flow-assistant-tools-off-s1').text()).toBe(
      '“Cancel an appointment” is from Appointments, which is off in this business: turn it on in Apps, or remove it.',
    );
    const es = await mountFlow(AssistantStepPanel, {
      locale: 'es',
      props: { step, index: 0, steps: [step], catalog: { ...CATALOG, off_apps: [{ app: 'appointment', app_name: 'Citas' }] }, errors: {}, pick: async () => '' },
    });
    expect(es.find('flow-assistant-tools-off-s1').text()).toBe(
      '«Anular una cita» es de Citas, que está apagada en este negocio: enciéndela en Apps o quítala.',
    );
    await s.wrapper.setProps({ catalog: CATALOG });
    expect(s.find('flow-assistant-tools-off-s1').exists()).toBe(false);
  });

  it('writes what it is asked, a datum alone as text', async () => {
    const s = await setup();
    s.box.vm.$emit('update:modelValue', 'input.name');
    expect(s.emitted().at(-1)).toMatchObject({ prompt: '{{input.name}}' });
  });

  it('offers only what the assistant can use, and adds and removes it', async () => {
    const s = await setup();
    expect(s.find('flow-assistant-tool-s1-task.task.list').text()).toBe('Look for tasks');
    const combo = s.wrapper.findComponent({ name: 'Combo' });
    expect(options(s)).toEqual(['reservation.reservation.cancel', 'task.task.create']);
    combo.vm.$emit('update:modelValue', { id: 'task.task.create', label: 'Create' });
    expect(s.emitted().at(-1)).toMatchObject({ tools: ['task.task.list', 'task.task.create'] });
    // Once added, the search holds the choice and then nothing again (the Combo empties its field), the same Combo:
    // never a new one over the old one's open list.
    await s.wrapper.vm.$nextTick();
    expect(combo.props('modelValue')).toMatchObject({ id: 'task.task.create' });
    await new Promise((resolve) => setTimeout(resolve));
    const after = s.wrapper.findComponent({ name: 'Combo' });
    expect([after.vm.$.uid, after.props('modelValue')]).toEqual([combo.vm.$.uid, null]);
    await s.find('flow-assistant-tool-remove-s1-task.task.list').trigger('click');
    expect(s.emitted().at(-1)).toMatchObject({ tools: [] });
  });

  it('a change waits for a yes by default, or it makes it on its own', async () => {
    const s = await setup();
    expect(s.find('flow-assistant-modehint-s1').text()).toBe(
      'A change it wants waits for a yes in Automations, under “Waiting for your answer”. What it only looks up never waits.',
    );
    await ionValue(s.find('flow-assistant-mode-s1').element, 'auto');
    expect(s.emitted().at(-1)).toMatchObject({ mode: 'auto' });
    const own = await setup({ ...STEP, mode: 'auto' });
    expect(own.find('flow-assistant-modehint-s1').text()).toBe('It makes the changes on its own, as this automation, with the permissions you gave it.');
  });

  it('offers cancelling a booking only when it asks first, and says who can say yes to it', async () => {
    const asking = await setup({ ...STEP, tools: ['reservation.reservation.cancel'] });
    expect(asking.find('flow-assistant-askfirst-s1').text()).toBe(
      'Only after a yes from someone who may do it themselves: “Cancel a reservation”.',
    );
    const own = await setup({ ...STEP, mode: 'auto' });
    expect(options(own)).toEqual(['task.task.create']);
    expect(own.wrapper.find('[data-testid="flow-assistant-askfirst-s1"]').exists()).toBe(false);
    // Named but on its own (a row the server would refuse): the hint belongs to «Ask me first» alone.
    const slipped = await setup({ ...STEP, mode: 'auto', tools: ['reservation.reservation.cancel'] });
    expect(slipped.wrapper.find('[data-testid="flow-assistant-askfirst-s1"]').exists()).toBe(false);
    const plain = await setup();
    expect(plain.wrapper.find('[data-testid="flow-assistant-askfirst-s1"]').exists()).toBe(false);
  });

  it('takes from one to ten turns', async () => {
    const s = await setup();
    await ionValue(s.find('flow-assistant-rounds-s1').element, '3', 'ionInput');
    expect(s.emitted().at(-1)).toMatchObject({ max_rounds: 3 });
    // Out of 1 to 10 it is kept as typed, and the server refuses it next to the field (hub#3442).
    await ionValue(s.find('flow-assistant-rounds-s1').element, '40', 'ionInput');
    expect(s.emitted().at(-1)).toMatchObject({ max_rounds: 40 });
    await ionValue(s.find('flow-assistant-rounds-s1').element, '0', 'ionInput');
    expect(s.emitted().at(-1)).toMatchObject({ max_rounds: 0 });
  });

  it('shows the server refusals next to their field', async () => {
    const s = await setup(STEP, { 'steps.0.tools': 'The assistant cannot use “customer.health.detail”.' });
    expect(s.find('flow-assistant-tools-error-s1').text()).toBe('The assistant cannot use “customer.health.detail”.');
  });
});

// Fixed data: a datum a tool always gets, filled in when it runs, that the assistant never sees nor changes —
// «On behalf of the customer» = their card.
describe('AssistantStepPanel fixed data', () => {
  const field = (name: string, required = false) => ({ name, type: 'string', required, description: '', choices: [] });
  const BOOKING: CatalogOut = {
    off_apps: [],
    events: [],
    actions: [
      { ...action('reservation.reservation.cancel', 'command', true, true), app: 'reservation', app_name: 'Reservations', fields: [field('id'), field('reason'), field('on_behalf_of')] },
      { ...action('reservation.reservation.update', 'command', true), app: 'reservation', app_name: 'Reservations', fields: [field('id'), field('on_behalf_of')] },
      action('task.task.list', 'query', true),
    ],
  };
  const TABLE: Step = { ...STEP, tools: ['reservation.reservation.cancel', 'reservation.reservation.update'] };
  const PINNED: Step = { ...TABLE, pinned: { 'reservation.reservation.cancel': { on_behalf_of: '{{steps.s0.id}}' } } };

  async function mount(step: Step, errors: Record<string, string> = {}) {
    const m = await mountFlow(AssistantStepPanel, { props: { step, index: 0, steps: [step], catalog: BOOKING, errors, pick: async () => 'input.name' } });
    const emitted = () => (m.wrapper.emitted('update:step') ?? []).map(([value]) => value as Step);
    const combo = () => m.wrapper.findAllComponents({ name: 'Combo' }).find((candidate) => candidate.props('testid') === 'flow-assistant-addpin-s1');
    return { ...m, emitted, combo };
  }

  it('says when nothing is fixed, and offers each datum of each tool it may use', async () => {
    const s = await mount(TABLE);
    expect(s.find('flow-assistant-nopins-s1').text()).toBe('None: the assistant fills in every datum itself.');
    const offered = (s.combo()!.props('options') as { id: string; label: string; hint: string }[]).map(({ id, label, hint }) => [id, label, hint]);
    expect(offered).toEqual([
      ['reservation.reservation.cancel|id', 'Id', 'Cancel a reservation'],
      ['reservation.reservation.cancel|reason', 'Reason', 'Cancel a reservation'],
      ['reservation.reservation.cancel|on_behalf_of', 'On behalf of the customer', 'Cancel a reservation'],
      ['reservation.reservation.update|id', 'Id', 'Change a reservation'],
      ['reservation.reservation.update|on_behalf_of', 'On behalf of the customer', 'Change a reservation'],
    ]);
  });

  it('fixes a datum, empty to fill in, and fills it in as a value of a step', async () => {
    const s = await mount(TABLE);
    s.combo()!.vm.$emit('update:modelValue', { id: 'reservation.reservation.cancel|on_behalf_of', label: 'On behalf of the customer' });
    expect(s.emitted().at(-1)).toMatchObject({ pinned: { 'reservation.reservation.cancel': { on_behalf_of: '' } } });
    const filled = await mount(PINNED);
    const box = filled.wrapper.findAllComponents(ValueBox).find((candidate) => candidate.props('testid') === 'flow-assistant-pin-s1-reservation.reservation.cancel-on_behalf_of')!;
    expect(box.props('label')).toBe('Cancel a reservation › On behalf of the customer');
    expect(box.props('modelValue')).toBe('{{steps.s0.id}}');
    box.vm.$emit('update:modelValue', 'input.customer');
    expect(filled.emitted().at(-1)).toMatchObject({ pinned: { 'reservation.reservation.cancel': { on_behalf_of: 'input.customer' } } });
    // A fixed datum is not offered twice.
    expect((filled.combo()!.props('options') as { id: string }[]).map((option) => option.id)).not.toContain('reservation.reservation.cancel|on_behalf_of');
  });

  it('a datum whose name means something else in another app goes by the word of its own, offered and fixed (FLOW-F11)', async () => {
    const LIST = 'email_inbox.conversation.list';
    const catalog = { ...BOOKING, actions: [{ ...action(LIST, 'query', true), app: 'email_inbox', app_name: 'Bandeja de correo', fields: [field('order')] }] };
    const step: Step = { ...STEP, tools: [LIST] };
    const offered = await mountFlow(AssistantStepPanel, { locale: 'es', props: { step, index: 0, steps: [step], catalog, errors: {}, pick: async () => '' } });
    const combo = offered.wrapper.findAllComponents({ name: 'Combo' }).find((candidate) => candidate.props('testid') === 'flow-assistant-addpin-s1')!;
    expect((combo.props('options') as { label: string }[]).map((option) => option.label)).toEqual(['Orden']);
    const pinned: Step = { ...step, pinned: { [LIST]: { order: '' } } };
    const fixed = await mountFlow(AssistantStepPanel, { locale: 'es', props: { step: pinned, index: 0, steps: [pinned], catalog, errors: {}, pick: async () => '' } });
    const box = fixed.wrapper.findAllComponents(ValueBox).find((candidate) => candidate.props('testid') === `flow-assistant-pin-s1-${LIST}-order`)!;
    expect(box.props('label')).toMatch(/ › Orden$/);
  });

  it('a datum fixed for a tool that asks for a number is a figure, and no other (hub#4309)', async () => {
    const LIST = 'inventory.stock.receive';
    const catalog = { ...BOOKING, actions: [{ ...action(LIST, 'command', true), fields: [{ ...field('quantity'), type: 'number' }, field('reason')] }] };
    const step: Step = { ...STEP, tools: [LIST], pinned: { [LIST]: { quantity: 2.5, reason: '2.5' } } };
    const m = await mountFlow(AssistantStepPanel, { locale: 'es', props: { step, index: 0, steps: [step], catalog, errors: {}, pick: async () => '' } });
    const pins = m.wrapper.findAllComponents(ValueBox).filter((box) => String(box.props('testid')).startsWith('flow-assistant-pin-'));
    expect(pins.map((box) => box.props('figure'))).toEqual([true, false]);
  });

  it('unfixes a datum, and forgets the fixed data of a tool it may no longer use', async () => {
    const s = await mount(PINNED);
    for (const close of [
      s.find('flow-assistant-unpin-s1-reservation.reservation.cancel-on_behalf_of'),
      s.find('flow-assistant-tool-remove-s1-reservation.reservation.cancel'),
    ]) {
      expect(close.attributes('title')).toBeDefined();
      expect(close.attributes('title')).toBe(close.attributes('aria-label'));
    }
    await s.find('flow-assistant-unpin-s1-reservation.reservation.cancel-on_behalf_of').trigger('click');
    expect(s.emitted().at(-1)!).toMatchObject({ tools: TABLE.tools });
    expect((s.emitted().at(-1) as { pinned?: unknown }).pinned).toBeUndefined();
    const t = await mount(PINNED);
    await t.find('flow-assistant-tool-remove-s1-reservation.reservation.cancel').trigger('click');
    expect(t.emitted().at(-1)).toMatchObject({ tools: ['reservation.reservation.update'] });
    expect((t.emitted().at(-1) as { pinned?: unknown }).pinned).toBeUndefined();
  });

  it('shows nothing to fix while it may use nothing, and the server refusal next to the fixed data', async () => {
    const none = await mount({ ...STEP, tools: [] });
    expect(none.wrapper.find('[data-testid="flow-assistant-pinned-s1"]').exists()).toBe(false);
    const s = await mount(PINNED, { 'steps.0.pinned': '“Customer” is no datum of “Cancel a reservation”.' });
    expect(s.find('flow-assistant-pinned-error-s1').text()).toBe('“Customer” is no datum of “Cancel a reservation”.');
    expect(s.find('flow-assistant-pinnedhint-s1').text()).toBe(
      'The assistant never sees them nor can change them: they are filled in when it is asked, and a tool whose fixed datum is empty is not used.',
    );
  });

  it('shows a datum its app fixes as set by its app, never to take off; the owner changes it or takes its tool off (FLOW-F36)', async () => {
    const step: Step = {
      ...TABLE,
      pinned: { 'reservation.reservation.cancel': { on_behalf_of: 'input.customer' }, 'reservation.reservation.update': { on_behalf_of: 'input.card' } },
    };
    const fixedByApp: FixedByAppOut = { app: 'reservation', app_name: 'Reservations', event: '', filter: [], pinned: { s1: { 'reservation.reservation.cancel': ['on_behalf_of'] } } };
    const m = await mountFlow(AssistantStepPanel, { props: { step, index: 0, steps: [step], catalog: BOOKING, errors: {}, pick: async () => null, fixedByApp } });
    const emitted = () => (m.wrapper.emitted('update:step') ?? []).map(([value]) => value as Step);
    expect(m.find('flow-assistant-unpin-s1-reservation.reservation.cancel-on_behalf_of').exists()).toBe(false);
    expect(m.find('flow-assistant-setbyapp-s1-reservation.reservation.cancel-on_behalf_of').text()).toBe('Set by Reservations: you can change it, not take it off.');
    // The owner's own datum still comes off.
    expect(m.find('flow-assistant-unpin-s1-reservation.reservation.update-on_behalf_of').exists()).toBe(true);
    expect(m.find('flow-assistant-setbyapp-s1-reservation.reservation.update-on_behalf_of').exists()).toBe(false);
    // Its value is the owner's to change.
    const box = m.wrapper.findAllComponents(ValueBox).find((candidate) => candidate.props('testid') === 'flow-assistant-pin-s1-reservation.reservation.cancel-on_behalf_of')!;
    box.vm.$emit('update:modelValue', 'input.card');
    expect(emitted().at(-1)).toMatchObject({ pinned: { 'reservation.reservation.cancel': { on_behalf_of: 'input.card' } } });
    // Taking its tool off the step is a way out: its fixed data go with it.
    await m.find('flow-assistant-tool-remove-s1-reservation.reservation.cancel').trigger('click');
    expect(emitted().at(-1)).toMatchObject({ tools: ['reservation.reservation.update'], pinned: { 'reservation.reservation.update': { on_behalf_of: 'input.card' } } });
  });

  it('locks nothing on a step its app does not fix', async () => {
    const fixedByApp: FixedByAppOut = { app: 'reservation', app_name: 'Reservations', event: '', filter: [], pinned: { s9: { 'reservation.reservation.cancel': ['on_behalf_of'] } } };
    const m = await mountFlow(AssistantStepPanel, { props: { step: PINNED, index: 0, steps: [PINNED], catalog: BOOKING, errors: {}, pick: async () => null, fixedByApp } });
    expect(m.find('flow-assistant-unpin-s1-reservation.reservation.cancel-on_behalf_of').exists()).toBe(true);
  });

  it('locks nothing of a tool the step may no longer use: its leftover fixed datum still comes off (FLOW-F36)', async () => {
    const step: Step = { ...TABLE, tools: ['reservation.reservation.update'], pinned: PINNED.pinned };
    const fixedByApp: FixedByAppOut = { app: 'reservation', app_name: 'Reservations', event: '', filter: [], pinned: { s1: { 'reservation.reservation.cancel': ['on_behalf_of'] } } };
    const m = await mountFlow(AssistantStepPanel, { props: { step, index: 0, steps: [step], catalog: BOOKING, errors: {}, pick: async () => null, fixedByApp } });
    expect(m.find('flow-assistant-unpin-s1-reservation.reservation.cancel-on_behalf_of').exists()).toBe(true);
    expect(m.find('flow-assistant-setbyapp-s1-reservation.reservation.cancel-on_behalf_of').exists()).toBe(false);
  });

  it('a fixed yes or no and a fixed value of a closed list are chosen by their words, never «true» or «whatsapp» (FLOW-F36)', async () => {
    const choice = (name: string, type: string, choices: string[] = []) => ({ ...field(name), type, choices });
    const APPOINTMENTS: CatalogOut = {
      off_apps: [],
      events: [],
      actions: [
        { ...action('appointment.appointment.create', 'command', true), app: 'appointment', app_name: 'Citas', fields: [field('customer_id'), choice('source', 'choice', ['manual', 'whatsapp'])] },
        { ...action('appointment.appointment.cancel', 'command', true, true), app: 'appointment', app_name: 'Citas', fields: [field('id'), choice('on_behalf_of_customer', 'boolean')] },
      ],
    };
    const step: Step = {
      ...STEP,
      tools: ['appointment.appointment.create', 'appointment.appointment.cancel'],
      pinned: { 'appointment.appointment.create': { source: 'whatsapp' }, 'appointment.appointment.cancel': { on_behalf_of_customer: true } },
    };
    const m = await mountFlow(AssistantStepPanel, { locale: 'es', props: { step, index: 0, steps: [step], catalog: APPOINTMENTS, errors: {}, pick: async () => null } });
    const emitted = () => (m.wrapper.emitted('update:step') ?? []).map(([value]) => value as Step);
    const words = (testid: string) => m.find(testid).findAll('ion-select-option').map((option) => option.text());
    expect(words('flow-assistant-pin-s1-appointment.appointment.create-source-choice')).toEqual(['A mano', 'WhatsApp']);
    const behalf = m.find('flow-assistant-pin-s1-appointment.appointment.cancel-on_behalf_of_customer-choice');
    expect(words('flow-assistant-pin-s1-appointment.appointment.cancel-on_behalf_of_customer-choice')).toEqual(['Sí', 'No']);
    const values = m.wrapper.findAll('input').map((input) => (input.element as HTMLInputElement).value);
    expect([...internalCodesIn(screenText(m.wrapper), catalogNames(APPOINTMENTS)), ...internalCodesInValues(values, catalogNames(APPOINTMENTS))]).toEqual([]);
    await ionValue(behalf.element, 'false');
    expect(emitted().at(-1)).toMatchObject({ pinned: { 'appointment.appointment.cancel': { on_behalf_of_customer: false } } });
  });

  it('waits for the catalog before it shows the fixed data: a value is never shown as the action keeps it meanwhile', async () => {
    const m = await mountFlow(AssistantStepPanel, { props: { step: PINNED, index: 0, steps: [PINNED], catalog: null, errors: {}, pick: async () => null } });
    expect(m.wrapper.find('[data-testid="flow-assistant-pins-loading-s1"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="flow-assistant-pin-s1-reservation.reservation.cancel-on_behalf_of"]').exists()).toBe(false);
    expect(m.wrapper.findAllComponents({ name: 'Combo' }).some((candidate) => candidate.props('testid') === 'flow-assistant-addpin-s1')).toBe(false);
    await m.wrapper.setProps({ catalog: BOOKING });
    expect(m.wrapper.find('[data-testid="flow-assistant-pins-loading-s1"]').exists()).toBe(false);
    expect(m.find('flow-assistant-pin-s1-reservation.reservation.cancel-on_behalf_of').exists()).toBe(true);
  });
});

// «Fix a datum» offers each datum of each tool once, by its own name: a record a tool takes by its id or by its words
// (the customer by `customer_id` or `customer`) is one datum, named by its words, as «Add information» (FLOW-F11).
describe('AssistantStepPanel «Fix a datum» (hub#4355)', () => {
  const SLOTS = 'appointment.availability.slots';
  const CANCEL = 'appointment.appointment.cancel';
  const datum = (name: string, { required = false, type = 'string', by_id = null as string | null } = {}) => ({ name, type, required, description: '', choices: [], by_id });
  const APPOINTMENTS: CatalogOut = {
    off_apps: [],
    events: [],
    actions: [
      {
        ...action(SLOTS, 'query', true),
        app: 'appointment',
        app_name: 'Citas',
        fields: [datum('service_ids', { type: 'array' }), datum('services', { type: 'array', by_id: 'service_ids' }), datum('date', { required: true, type: 'date' }), datum('staff_id', { type: 'uuid' }), datum('staff', { by_id: 'staff_id' })],
      },
      {
        ...action(CANCEL, 'command', true, true),
        app: 'appointment',
        app_name: 'Citas',
        fields: [datum('on_behalf_of_customer', { type: 'boolean' }), datum('customer_id', { type: 'uuid' }), datum('customer', { by_id: 'customer_id' }), datum('id', { type: 'uuid' }), datum('number', { by_id: 'id' }), datum('reason')],
      },
    ],
  };
  const BOTH: Step = { ...STEP, tools: [SLOTS, CANCEL] };

  async function mount(step: Step, fixedByApp: FixedByAppOut | null = null) {
    const m = await mountFlow(AssistantStepPanel, { locale: 'es', props: { step, index: 0, steps: [step], catalog: APPOINTMENTS, errors: {}, pick: async () => null, fixedByApp } });
    const emitted = () => (m.wrapper.emitted('update:step') ?? []).map(([value]) => value as AssistantStep);
    const offered = () =>
      (m.wrapper.findAllComponents({ name: 'Combo' }).find((candidate) => candidate.props('testid') === 'flow-assistant-addpin-s1')!.props('options') as { id: string; label: string; hint: string }[]).map(
        ({ id, label, hint }) => [id, label, hint],
      );
    const box = (field: string, tool = CANCEL) => m.wrapper.findAllComponents(ValueBox).find((candidate) => candidate.props('testid') === `flow-assistant-pin-s1-${tool}-${field}`)!;
    return { ...m, emitted, offered, box };
  }

  it('offers each datum once and by its own name: the services, the professional and the customer by their words, never by their id beside them', async () => {
    const s = await mount(BOTH);
    expect(s.offered()).toEqual([
      [`${SLOTS}|services`, 'Servicios', 'Buscar horas libres'],
      [`${SLOTS}|date`, 'Fecha', 'Buscar horas libres'],
      [`${SLOTS}|staff`, 'Profesional', 'Buscar horas libres'],
      [`${CANCEL}|on_behalf_of_customer`, 'En nombre del cliente', 'Anular una cita'],
      [`${CANCEL}|customer`, 'Cliente', 'Anular una cita'],
      [`${CANCEL}|number`, 'Número', 'Anular una cita'],
      [`${CANCEL}|reason`, 'Motivo', 'Anular una cita'],
    ]);
  });

  it('keeps a customer fixed to a card under its id, read by the customer, and one fixed by a name under the words', async () => {
    const s = await mount({ ...BOTH, pinned: { [CANCEL]: { customer: '' } } });
    s.box('customer').vm.$emit('update:modelValue', 'input.customer_id');
    expect(s.emitted().at(-1)!.pinned).toEqual({ [CANCEL]: { customer_id: 'input.customer_id' } });

    const card = await mount({ ...BOTH, pinned: { [CANCEL]: { customer_id: 'input.customer_id' } } });
    expect(card.box('customer_id').props('label')).toBe('Anular una cita › Cliente');
    expect(card.offered().map(([id]) => id)).not.toContain(`${CANCEL}|customer`);
    card.box('customer_id').vm.$emit('update:modelValue', 'Ana');
    expect(card.emitted().at(-1)!.pinned).toEqual({ [CANCEL]: { customer: 'Ana' } });
    // The appointment fixed by its id reads as its words say it, never «Id».
    const byItsId = await mount({ ...BOTH, pinned: { [CANCEL]: { id: 'input.appointment_id' } } });
    expect(byItsId.box('id').props('label')).toBe('Anular una cita › Número');
  });

  it('a customer its app fixes by the card stays under the card, whatever is written in it (FLOW-F36)', async () => {
    const fixedByApp: FixedByAppOut = { app: 'whatsapp_inbox', app_name: 'Bandeja de WhatsApp', event: '', filter: [], pinned: { s1: { [CANCEL]: ['customer_id'] } } };
    const s = await mount({ ...BOTH, pinned: { [CANCEL]: { customer_id: 'input.customer_id' } } }, fixedByApp);
    expect(s.box('customer_id').props('label')).toBe('Anular una cita › Cliente');
    s.box('customer_id').vm.$emit('update:modelValue', 'Ana');
    expect(s.emitted().at(-1)!.pinned).toEqual({ [CANCEL]: { customer_id: 'Ana' } });
  });
});
