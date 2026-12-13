// The servers of an account written by hand (EMAIL_INBOX-F01, F03): the incoming (IMAP) and the outgoing (SMTP) server,
// each with its port, its security (SSL/TLS or STARTTLS) and its user; each refused field says why under it.
import { describe, expect, it } from 'vitest';
import { h, ref } from 'vue';

import { ionValue, mountInbox } from '../__tests__/mount-inbox';
import { emptyServers } from '../lib/servers';
import ServerFields from './ServerFields.vue';

async function mountFields(errors: Record<string, string> = {}) {
  const servers = ref({ ...emptyServers('ana@salon.example'), imap_host: 'imap.salon.example' });
  const m = await mountInbox({
    render: () => h(ServerFields, { modelValue: servers.value, 'onUpdate:modelValue': (now: typeof servers.value) => (servers.value = now), errors }),
  });
  const prop = (testid: string, name: string) => (m.find(testid).element as unknown as Record<string, unknown>)[name];
  return { ...m, servers, prop };
}

describe('ServerFields', () => {
  it('names each field of both servers and shows what is written', async () => {
    const m = await mountFields();
    expect(m.prop('email-inbox-imap-host', 'label')).toBe('Incoming server (IMAP)');
    expect(m.prop('email-inbox-imap-host', 'value')).toBe('imap.salon.example');
    expect(m.prop('email-inbox-smtp-host', 'label')).toBe('Outgoing server (SMTP)');
    expect(m.prop('email-inbox-imap-port', 'label')).toBe('Port');
    expect(m.prop('email-inbox-imap-security', 'label')).toBe('Security');
    expect(m.prop('email-inbox-smtp-username', 'value')).toBe('ana@salon.example');
  });

  it('hands up what is typed, a port as a number', async () => {
    const m = await mountFields();
    await ionValue(m.find('email-inbox-smtp-host').element, 'smtp.salon.example', 'ionInput');
    await ionValue(m.find('email-inbox-smtp-port').element, '587', 'ionInput');
    await ionValue(m.find('email-inbox-smtp-security').element, 'starttls');
    expect(m.servers.value).toMatchObject({ smtp_host: 'smtp.salon.example', smtp_port: 587, smtp_security: 'starttls' });
  });

  it('a port typed with a comma («99,3») is handed up as typed, for the server to refuse under it, never as 99', async () => {
    const m = await mountFields();
    await ionValue(m.find('email-inbox-imap-port').element, '99,3', 'ionInput');
    expect(m.servers.value.imap_port).toBe('99,3');
  });

  it('says why a field was refused, under it', async () => {
    const m = await mountFields({ imap_host: 'This field is required.' });
    expect(m.prop('email-inbox-imap-host', 'errorText')).toBe('This field is required.');
  });
});
