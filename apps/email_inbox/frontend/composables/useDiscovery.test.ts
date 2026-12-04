// Finding an address's servers as it is typed (EMAIL_INBOX-F01), as Thunderbird does: once the address is complete the
// Hub looks them up; Gmail says it needs an app password, Microsoft 365 and Outlook.com that they cannot be connected
// yet, and an address whose servers were not found asks for them by hand. The Hub decides each of those.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { flush, mountInbox } from '../__tests__/mount-inbox';
import { useDiscovery } from './useDiscovery';

let captured: ReturnType<typeof useDiscovery> | undefined;
const address = ref('');

const Host = defineComponent({
  setup() {
    captured = useDiscovery(() => address.value, 0);
    return () => h('div');
  },
});

async function setup(answer: [number, unknown]) {
  address.value = '';
  const m = await mountInbox(Host, { api: () => Response.json(answer[1], { status: answer[0] }) });
  const type = async (value: string) => {
    address.value = value;
    await flush();
    await new Promise((resolve) => setTimeout(resolve, 5));
    await flush();
    await flush();
  };
  return { ...m, it: captured!, type };
}

describe('useDiscovery', () => {
  it('looks nothing up while the address is not complete', async () => {
    const s = await setup([200, { found: true, is_gmail: false }]);
    await s.type('ana@salon');
    expect(s.sent()).toEqual([]);
  });

  it('says a Gmail address needs an app password', async () => {
    const s = await setup([200, { found: true, is_gmail: true, imap_host: 'imap.gmail.com' }]);
    await s.type('salon@gmail.com');
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/email_inbox/accounts/discover', { address: 'salon@gmail.com' }]]);
    expect([s.it.gmail.value, s.it.microsoft.value, s.it.notFound.value]).toEqual([true, false, false]);
  });

  it('says the servers of an address were not found', async () => {
    const s = await setup([200, { found: false, is_gmail: false }]);
    await s.type('hola@peluqueria.example');
    expect(s.it.notFound.value).toBe(true);
  });

  it('says Microsoft 365 and Outlook.com cannot be connected yet, as the Hub refuses them', async () => {
    const s = await setup([422, { error: { code: 'email_inbox.microsoft_unsupported', message: 'No.' } }]);
    await s.type('salon@outlook.com');
    expect(s.it.microsoft.value).toBe(true);
  });
});
