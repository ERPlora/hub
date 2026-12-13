// A mailbox's password in «Connect an account» and «Correct» (EMAIL_INBOX-F01, F03): hidden, with the eye that shows it,
// named `password` so the window tells it apart, and the server's reason for it said under it, marked.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { ionValue, marked, mountInbox } from '../__tests__/mount-inbox';
import PasswordField from './PasswordField.vue';

const typed = ref('');

function inWindow(error?: string) {
  return defineComponent(() => () =>
    h(PasswordField, {
      'modelValue': typed.value,
      'onUpdate:modelValue': (value: string) => (typed.value = value),
      'label': 'Password',
      'autocomplete': 'current-password',
      'error': error,
      'data-testid': 'email-inbox-connect-password',
    }),
  );
}

describe('PasswordField', () => {
  it('is a hidden password named after what it sends, with the eye that shows it', async () => {
    const m = await mountInbox(inWindow());
    const field = m.find('email-inbox-connect-password').element as HTMLElement & { name?: string; type?: string; label?: string; autocomplete?: string };
    expect([field.name, field.type, field.label, field.autocomplete]).toEqual(['password', 'password', 'Password', 'current-password']);
    expect(field.querySelector('ion-input-password-toggle')?.getAttribute('slot')).toBe('end');
    expect(marked(m.find('email-inbox-connect-password'))).toEqual([undefined, false]);
  });

  it('says what is typed', async () => {
    typed.value = '';
    const m = await mountInbox(inWindow());
    await ionValue(m.find('email-inbox-connect-password').element, 'secreto', 'ionInput');
    expect(typed.value).toBe('secreto');
  });

  it('says the server’s reason under it, marked', async () => {
    const m = await mountInbox(inWindow('This field is required.'));
    expect(marked(m.find('email-inbox-connect-password'))).toEqual(['This field is required.', true]);
  });
});
