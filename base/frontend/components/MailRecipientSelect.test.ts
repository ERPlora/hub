// MailRecipientSelect: whom a letter from ERPlora's address goes to, chosen among the business's people the server
// offers (`base.business_mail.recipients`), each by their name and email; never an address typed freely.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { ionValue, mountBase } from '../__tests__/mount-base';
import MailRecipientSelect from './MailRecipientSelect.vue';

const PEOPLE = [
  { name: 'Eva', email: 'eva@salon.example' },
  { name: 'Olga', email: 'olga@salon.example' },
];

function host(initial: string | string[], props: Record<string, unknown> = {}) {
  const chosen = ref<string | string[]>(initial);
  const component = defineComponent({
    setup: () => () =>
      h(MailRecipientSelect, {
        recipients: PEOPLE,
        label: 'Send to',
        testid: 'letter-to',
        name: 'to',
        ...props,
        modelValue: chosen.value,
        'onUpdate:modelValue': (value: string | string[]) => {
          chosen.value = value;
        },
      }),
  });
  return { chosen, component };
}

type IonSelectElement = HTMLElement & {
  value?: unknown;
  label?: string;
  fill?: string;
  multiple?: boolean;
  disabled?: boolean;
  helperText?: string;
  errorText?: string;
};

async function mounted(initial: string | string[], props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const { chosen, component } = host(initial, props);
  const m = await mountBase(component, { locale });
  const select = () => m.find('letter-to');
  return { ...m, chosen, select, field: () => select().element as IonSelectElement };
}

describe('MailRecipientSelect', () => {
  it('offers each person of the business by name and email, and nothing typed', async () => {
    const s = await mounted('eva@salon.example');
    const options = s.select().findAll('ion-select-option');
    const valueOf = (option: (typeof options)[number]) => (option.element as HTMLElement & { value?: string }).value;
    expect(options.map((option) => [valueOf(option), option.text()])).toEqual([
      ['eva@salon.example', 'Eva · eva@salon.example'],
      ['olga@salon.example', 'Olga · olga@salon.example'],
    ]);
    expect(s.find('letter-to').element.tagName).toBe('ION-SELECT');
    expect(s.field().label).toBe('Send to');
  });

  it('gives back the person chosen', async () => {
    const s = await mounted('eva@salon.example');
    await ionValue(s.select().element, 'olga@salon.example');
    expect(s.chosen.value).toBe('olga@salon.example');
  });

  it('chooses several when it takes several', async () => {
    const s = await mounted([], { multiple: true });
    expect(s.field().multiple).toBe(true);
    await ionValue(s.select().element, ['eva@salon.example', 'olga@salon.example']);
    expect(s.chosen.value).toEqual(['eva@salon.example', 'olga@salon.example']);
  });

  it('draws outlined in md mode, the only one where the outline paints', async () => {
    const s = await mounted('eva@salon.example');
    expect([s.field().fill, s.select().attributes('mode')]).toEqual(['outline', 'md']);
  });

  it('says the server refusal under the field', async () => {
    const s = await mounted('eva@salon.example', { errorText: 'Not one of us' });
    expect(s.field().errorText).toBe('Not one of us');
    expect(s.select().classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
  });

  it('while whom to offer is not known yet it waits, saying what its window says', async () => {
    const s = await mounted('', { recipients: null, helperText: 'Looking for the people of the business…' });
    expect(s.field().disabled).toBe(true);
    expect(s.field().helperText).toBe('Looking for the people of the business…');
  });

  it('with nobody to offer says so, in the reader’s language', async () => {
    const s = await mounted('', { recipients: [] }, 'es');
    expect(s.field().disabled).toBe(true);
    expect(s.field().helperText).toBe('Nadie del negocio tiene un correo al que enviarlo.');
  });
});
