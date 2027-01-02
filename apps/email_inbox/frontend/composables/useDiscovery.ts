// Finding an address's servers as it is typed, as Thunderbird does: once the address looks complete, and the person
// stopped typing, the Hub looks them up (`email_inbox.account.discover`). The Hub decides: the servers it found, Google
// (it needs an app password), Microsoft 365 and Outlook.com (signed in with Microsoft, `signIn`, or refused while the
// Hub cannot, `microsoft`) and an address without servers found.
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { onScopeDispose, ref, watch } from 'vue';

import type { EmailAccountDiscoverOut, EmailAccountUpdateIn } from '../../../../frontend/generated/operation-types/email_inbox';

const COMPLETE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PAUSE_MS = 600;

function serversOf(found: EmailAccountDiscoverOut): Omit<EmailAccountUpdateIn, 'account_id' | 'password'> | null {
  const { imap_host, imap_port, imap_security, imap_username, smtp_host, smtp_port, smtp_security, smtp_username } = found;
  if (!found.found || !imap_host || !imap_port || !imap_security || !smtp_host || !smtp_port || !smtp_security) return null;
  return {
    imap_host,
    imap_port,
    imap_security,
    imap_username: imap_username ?? '',
    smtp_host,
    smtp_port,
    smtp_security,
    smtp_username: smtp_username ?? '',
  };
}

export function useDiscovery(address: () => string, pauseMs = PAUSE_MS) {
  const discover = useCommand('email_inbox.account.discover');
  const gmail = ref(false);
  const microsoft = ref(false);
  const signIn = ref(false);
  const notFound = ref(false);
  const servers = ref<Omit<EmailAccountUpdateIn, 'account_id' | 'password'> | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asked = '';

  async function lookUp(typed: string): Promise<void> {
    asked = typed;
    try {
      const found = await discover.run({ address: typed });
      if (asked !== typed) return;
      gmail.value = found.is_gmail;
      signIn.value = found.microsoft === true;
      notFound.value = !found.found && !signIn.value;
      servers.value = serversOf(found);
    } catch (error) {
      // Any other refusal (an address the Hub does not take) is said by «Connect», which tries it.
      if (asked === typed) microsoft.value = (error as ApiError).code === 'email_inbox.microsoft_unsupported';
    }
  }

  watch(address, (typed) => {
    clearTimeout(timer);
    gmail.value = false;
    microsoft.value = false;
    signIn.value = false;
    notFound.value = false;
    servers.value = null;
    asked = '';
    const trimmed = typed.trim();
    if (COMPLETE.test(trimmed)) timer = setTimeout(() => void lookUp(trimmed), pauseMs);
  });
  onScopeDispose(() => clearTimeout(timer));

  return { gmail, microsoft, signIn, notFound, servers, looking: discover.pending };
}
