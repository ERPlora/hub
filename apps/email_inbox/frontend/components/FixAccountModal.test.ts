// «Correct» an account (EMAIL_INBOX-F03): its password and its servers, as Settings knows them; «Save» tries them with
// the server and closes once it takes them; what the server says, in the window, and the account stays as it was.
import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { account, flush, ionValue, marked, mountInbox, prop } from '../__tests__/mount-inbox';
import FixAccountModal from './FixAccountModal.vue';

const ROW = account({
  status: 'password_rejected',
  imap_host: 'imap.salon.example',
  imap_port: 993,
  imap_security: 'ssl',
  imap_username: 'citas@salon.example',
  smtp_host: 'smtp.salon.example',
  smtp_port: 587,
  smtp_security: 'starttls',
  smtp_username: 'citas@salon.example',
});

async function mountFix(answer: [number, unknown] = [200, { id: 'a1', address: 'citas@salon.example', status: 'connected' }]) {
  const m = await mountInbox(FixAccountModal, { props: { open: true, account: ROW }, api: () => Response.json(answer[1], { status: answer[0] }) });
  const modal = () => m.wrapper.findComponent(FormModal as unknown as Component);
  return { ...m, modal };
}

describe('FixAccountModal', () => {
  it('is titled by the account and shows its servers', async () => {
    const m = await mountFix();
    expect(m.modal().props()).toMatchObject({ title: 'Correct citas@salon.example', submitLabel: 'Save' });
    expect((m.find('email-inbox-smtp-host').element as HTMLElement & { value?: string }).value).toBe('smtp.salon.example');
  });

  it('sends the new password with the servers and closes once the server takes them', async () => {
    const m = await mountFix();
    await ionValue(m.find('email-inbox-fix-password').element, 'nueva', 'ionInput');
    m.modal().vm.$emit('submit');
    await flush();
    expect(m.sent().map((call) => [call.path, call.body])).toEqual([
      [
        '/api/email_inbox/accounts/update',
        {
          account_id: 'a1',
          password: 'nueva',
          imap_host: 'imap.salon.example',
          imap_port: 993,
          imap_security: 'ssl',
          imap_username: 'citas@salon.example',
          smtp_host: 'smtp.salon.example',
          smtp_port: 587,
          smtp_security: 'starttls',
          smtp_username: 'citas@salon.example',
        },
      ],
    ]);
    expect(m.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('says what the server answered and stays open', async () => {
    const m = await mountFix([409, { error: { code: 'email_inbox.password_rejected', message: 'The server does not take the password: no' } }]);
    await ionValue(m.find('email-inbox-fix-password').element, 'mala', 'ionInput');
    m.modal().vm.$emit('submit');
    await flush();
    expect(prop(m.modal(), 'error')).toMatchObject({ message: 'The server does not take the password: no' });
    expect(m.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('says the server’s reason for the password under it, marked', async () => {
    const m = await mountFix([422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { password: 'This field is required.' } } }]);
    m.modal().vm.$emit('submit');
    await flush();
    expect(marked(m.find('email-inbox-fix-password'))).toEqual(['This field is required.', true]);
  });
});
