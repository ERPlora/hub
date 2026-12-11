// What the sign-in started for is kept in this tab: the full page load back from Microsoft has nothing else to say it.
import { useCommand } from '@erplora/ui/sdk';
import { computed, ref } from 'vue';

import { leaveTo } from '../../../../base/frontend/lib/access';
import { type MicrosoftAttempt, rememberAttempt } from './useMicrosoftReturn';

export function useMicrosoftSignIn() {
  const signIn = useCommand('email_inbox.account.microsoft_sign_in');
  const leaving = ref(false);

  async function start(attempt: MicrosoftAttempt): Promise<void> {
    const page = await signIn.run(attempt.accountId ? { account_id: attempt.accountId } : { address: attempt.address });
    leaving.value = true;
    rememberAttempt({ ...attempt, adminConsentUrl: page.admin_consent_url });
    leaveTo(page.url);
  }

  return { start, busy: computed(() => signIn.pending.value || leaving.value) };
}
