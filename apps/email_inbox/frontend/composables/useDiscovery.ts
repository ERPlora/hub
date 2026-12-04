// Finding an address's servers as it is typed, as Thunderbird does: once the address looks complete, and the person
// stopped typing, the Hub looks them up (`email_inbox.account.discover`). The Hub decides: Gmail (it needs an app
// password), Microsoft 365 and Outlook.com (refused until they can be connected) and an address without servers found.
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { onScopeDispose, ref, watch } from 'vue';

const COMPLETE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PAUSE_MS = 600;

export function useDiscovery(address: () => string, pauseMs = PAUSE_MS) {
  const discover = useCommand('email_inbox.account.discover');
  const gmail = ref(false);
  const microsoft = ref(false);
  const notFound = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asked = '';

  async function lookUp(typed: string): Promise<void> {
    asked = typed;
    try {
      const found = await discover.run({ address: typed });
      if (asked !== typed) return;
      gmail.value = found.is_gmail;
      notFound.value = !found.found;
    } catch (error) {
      // Any other refusal (an address the Hub does not take) is said by «Connect», which tries it.
      if (asked === typed) microsoft.value = (error as ApiError).code === 'email_inbox.microsoft_unsupported';
    }
  }

  watch(address, (typed) => {
    clearTimeout(timer);
    gmail.value = false;
    microsoft.value = false;
    notFound.value = false;
    asked = '';
    const trimmed = typed.trim();
    if (COMPLETE.test(trimmed)) timer = setTimeout(() => void lookUp(trimmed), pauseMs);
  });
  onScopeDispose(() => clearTimeout(timer));

  return { gmail, microsoft, notFound, looking: discover.pending };
}
