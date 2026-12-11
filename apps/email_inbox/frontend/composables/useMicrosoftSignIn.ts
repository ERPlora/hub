// Leaving for Microsoft's page: the Hub gives it (`email_inbox.account.microsoft_sign_in`) for an address to connect or
// an account to sign in again, what it was started for is remembered in this tab (`rememberAttempt`), and the page
// leaves for Microsoft. Busy from the press until it has left; a refusal is thrown to whoever pressed.
import { useCommand } from '@erplora/ui/sdk';
import { computed, ref } from 'vue';

import { leaveTo } from '../../../../base/frontend/lib/access';
import { type MicrosoftAttempt, rememberAttempt } from './useMicrosoftReturn';

export function useMicrosoftSignIn() {
  const signIn = useCommand('email_inbox.account.microsoft_sign_in');
  const leaving = ref(false);

  async function start(attempt: MicrosoftAttempt): Promise<void> {
    const { url } = await signIn.run(attempt.accountId ? { account_id: attempt.accountId } : { address: attempt.address });
    leaving.value = true;
    rememberAttempt(attempt);
    leaveTo(url);
  }

  return { start, busy: computed(() => signIn.pending.value || leaving.value) };
}
