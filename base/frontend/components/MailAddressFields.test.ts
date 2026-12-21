import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { ionValue, mountBase } from '../__tests__/mount-base';
import MailAddressFields from './MailAddressFields.vue';

const PEOPLE = [
  { name: 'Eva', email: 'eva@salon.example' },
  { name: 'Olga', email: 'olga@salon.example' },
];
const CITAS = 'citas@salon.example';

type Field = HTMLElement & {
  value?: unknown;
  name?: string;
  type?: string;
  label?: string;
  fill?: string;
  multiple?: boolean;
  disabled?: boolean;
  helperText?: string;
  errorText?: string;
};

interface Start {
  from?: string;
  to?: string | string[];
  props?: Record<string, unknown>;
  locale?: 'en' | 'es';
}

async function mounted(start: Start = {}) {
  const from = ref(start.from ?? '');
  const to = ref<string | string[]>(start.to ?? 'eva@salon.example');
  const component = defineComponent({
    setup: () => () =>
      h(MailAddressFields, {
        senders: [CITAS],
        recipients: PEOPLE,
        testid: 'letter',
        addressLabel: 'Customer’s email',
        ...start.props,
        from: from.value,
        'onUpdate:from': (value: string) => {
          from.value = value;
        },
        to: to.value,
        'onUpdate:to': (value: string | string[]) => {
          to.value = value;
        },
      }),
  });
  const m = await mountBase(component, { locale: start.locale ?? 'en' });
  const field = (name: 'from' | 'to') => m.wrapper.find(`[data-testid="letter-${name}"]`);
  const element = (name: 'from' | 'to') => field(name).element as Field;
  return { ...m, from, to, field, element };
}

describe('MailAddressFields', () => {
  it('without an address of the business’s own it asks nothing about where from, and chooses a person', async () => {
    const s = await mounted({ props: { senders: [] } });
    expect(s.field('from').exists()).toBe(false);
    expect([s.element('to').tagName, s.element('to').label, s.element('to').value]).toEqual(['ION-SELECT', 'Send to', 'eva@salon.example']);
  });

  it('offers the addresses it may leave from, ERPlora’s first, outlined in md mode', async () => {
    const s = await mounted({ props: { senders: [CITAS, 'info@salon.example'] } });
    const from = s.element('from');
    expect([from.label, from.value, from.fill, s.field('from').attributes('mode'), from.name]).toEqual([
      'Send from',
      '',
      'outline',
      'md',
      'send_from',
    ]);
    const options = s.field('from').findAll('ion-select-option');
    expect(options.map((option) => [(option.element as Field).value, option.text()])).toEqual([
      ['', 'ERPlora, on the business’s behalf'],
      [CITAS, CITAS],
      ['info@salon.example', 'info@salon.example'],
    ]);
  });

  it('gives back the address chosen', async () => {
    const s = await mounted();
    await ionValue(s.element('from'), CITAS);
    expect(s.from.value).toBe(CITAS);
  });

  it('from an address of the business’s own it goes to the address typed', async () => {
    const s = await mounted({ from: CITAS, to: 'ana@cliente.example', props: { helperText: 'Replies reach you.' } });
    const to = s.element('to');
    expect([to.tagName, to.label, to.value, to.helperText, to.fill, s.field('to').attributes('mode')]).toEqual([
      'ION-INPUT',
      'Customer’s email',
      'ana@cliente.example',
      'Replies reach you.',
      'outline',
      'md',
    ]);
    expect([to.type, to.name]).toEqual(['email', 'to']);
    await ionValue(to, 'compras@cliente.example', 'ionInput');
    expect(s.to.value).toBe('compras@cliente.example');
  });

  it('with several, from an address of the business’s own, takes them separated by commas and keeps what is written', async () => {
    const s = await mounted({ from: CITAS, to: ['ana@gestoria.example'], props: { multiple: true, toName: 'send_to' } });
    const to = s.element('to');
    expect([to.tagName, to.value, to.name]).toEqual(['ION-TEXTAREA', 'ana@gestoria.example', 'send_to']);
    await ionValue(to, 'ana@gestoria.example, luis@gestoria.example,', 'ionInput');
    expect(s.to.value).toEqual(['ana@gestoria.example', 'luis@gestoria.example']);
    expect(s.element('to').value).toBe('ana@gestoria.example, luis@gestoria.example,');
  });

  it('with several, from ERPlora’s address, chooses several people', async () => {
    const s = await mounted({ to: ['eva@salon.example'], props: { multiple: true } });
    expect([s.element('to').tagName, s.element('to').multiple]).toEqual(['ION-SELECT', true]);
    await ionValue(s.element('to'), ['eva@salon.example', 'olga@salon.example']);
    expect(s.to.value).toEqual(['eva@salon.example', 'olga@salon.example']);
  });

  it('keeps offering the address it leaves from when the reader may not choose it', async () => {
    const s = await mounted({ from: 'info@salon.example', to: 'ana@cliente.example' });
    const options = s.field('from').findAll('ion-select-option').map((option) => (option.element as Field).value);
    expect(options).toEqual(['', CITAS, 'info@salon.example']);
    expect(s.element('from').value).toBe('info@salon.example');
  });

  it('says the server’s refusal under each field', async () => {
    const s = await mounted({ from: CITAS, to: 'x', props: { errors: { send_from: 'You cannot send from that address.', to: 'Bad address' } } });
    expect([s.element('from').errorText, s.element('to').errorText]).toEqual(['You cannot send from that address.', 'Bad address']);
    expect(s.field('from').classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
    expect(s.field('to').classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
  });

  it('says the refusal of one of several addresses under their field', async () => {
    const s = await mounted({ to: ['eva@salon.example'], props: { multiple: true, toName: 'send_to', errors: { 'send_to.1': 'Enter a valid email address.' } } });
    expect(s.element('to').errorText).toBe('Enter a valid email address.');
    expect(s.field('from').classes()).not.toContain('ion-invalid');
  });

  it('when it may no longer change, neither field takes anything', async () => {
    const s = await mounted({ from: CITAS, to: 'ana@cliente.example', props: { disabled: true } });
    expect([s.element('from').disabled, s.element('to').disabled]).toEqual([true, true]);
  });

  it('speaks Spanish', async () => {
    const s = await mounted({ locale: 'es' });
    expect(s.element('from').label).toBe('Enviar desde');
    expect(s.element('to').label).toBe('Enviar a');
    expect(s.field('from').findAll('ion-select-option')[0].text()).toBe('ERPlora, en nombre del negocio');
  });
});
