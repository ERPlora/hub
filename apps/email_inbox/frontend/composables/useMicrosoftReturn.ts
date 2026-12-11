// Coming back from Microsoft's page (EMAIL_INBOX-F23, F03): the platform's return sends the person to Settings with
// Microsoft's answer in `microsoft_*` parameters. They leave the address at once, and the answer goes to the Hub
// (`email_inbox.account.microsoft_connect`) once, with what the page remembered in this tab before leaving for
// Microsoft (`rememberAttempt`: the address, and the account signed in again).
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { ref } from 'vue';
import { type LocationQuery, useRoute, useRouter } from 'vue-router';

import type { MicrosoftConnectIn, MicrosoftConnectOut } from '../operations/accounts';

const ATTEMPT_KEY = 'email_inbox.microsoft';
const PREFIX = 'microsoft_';

export interface MicrosoftAttempt {
  address: string;
  accountId?: string;
}

export interface MicrosoftReturn {
  state: 'connecting' | 'connected' | 'failed';
  attempt: MicrosoftAttempt | null;
  account: MicrosoftConnectOut | null;
  failure: ApiError | null;
}

/** Remembers in this tab what a sign-in started for, to say it again when Microsoft's page comes back. */
export function rememberAttempt(attempt: MicrosoftAttempt, storage: Storage = sessionStorage): void {
  try {
    storage.setItem(ATTEMPT_KEY, JSON.stringify(attempt));
  } catch {
    // Without the tab's storage the window comes back without the address, and asks for it again.
  }
}

function takeAttempt(storage: Storage): MicrosoftAttempt | null {
  try {
    const kept = storage.getItem(ATTEMPT_KEY);
    storage.removeItem(ATTEMPT_KEY);
    const attempt: unknown = kept ? JSON.parse(kept) : null;
    return typeof (attempt as MicrosoftAttempt | null)?.address === 'string' ? (attempt as MicrosoftAttempt) : null;
  } catch {
    return null;
  }
}

function answerOf(query: LocationQuery): MicrosoftConnectIn | null {
  const read = (name: string): string | undefined => {
    const value = query[`${PREFIX}${name}`];
    return typeof value === 'string' && value ? value : undefined;
  };
  const state = read('state');
  if (!state) return null;
  const answer: MicrosoftConnectIn = { state };
  for (const name of ['code', 'error', 'error_description'] as const) {
    const value = read(name);
    if (value) answer[name] = value;
  }
  return answer;
}

export function useMicrosoftReturn(storage: Storage = sessionStorage) {
  const route = useRoute();
  const router = useRouter();
  const connect = useCommand('email_inbox.account.microsoft_connect');
  const back = ref<MicrosoftReturn | null>(null);

  const answer = answerOf(route.query);
  if (answer) {
    const attempt = takeAttempt(storage);
    back.value = { state: 'connecting', attempt, account: null, failure: null };
    const rest = Object.fromEntries(Object.entries(route.query).filter(([name]) => !name.startsWith(PREFIX)));
    void router.replace({ query: rest });
    connect.run(answer).then(
      (account) => (back.value = { state: 'connected', attempt, account, failure: null }),
      (failure: ApiError) => (back.value = { state: 'failed', attempt, account: null, failure }),
    );
  }

  return { back, done: () => (back.value = null) };
}
