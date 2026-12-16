// Whether the customer gets the team's answers by email. The link to stop them only makes the page ask once the
// conversation is read: nothing changes until the customer confirms, so a program that opens the links of an email
// stops nobody's emails. The customer asks for them again under the conversation.
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { computed, type Ref, shallowRef, watch } from 'vue';

import type { ConversationKey } from './useConversationKey';

const NOT_FOUND = 'chat.conversation_not_found';

/** What the conversation says of the emails, what the customer chose, and how it forgets a key that opens nothing. */
export interface EmailsOf {
  emails: Readonly<Ref<boolean | null>>;
  chose(emails: boolean): void;
  forget(error: ApiError): void;
}

export function useEmails(api: ApiClient, keys: ConversationKey, conversation: EmailsOf) {
  /** The link asked to stop them, and the customer has not answered yet. */
  const wanted = shallowRef(keys.stopEmails);
  const pending = shallowRef(false);
  const error = shallowRef<ApiError | null>(null);
  const asking = computed(() => wanted.value && conversation.emails.value === true);

  // The question is about the conversation of the link: another one, started after it opened nothing, is not asked.
  watch(keys.key, () => {
    wanted.value = false;
  });

  async function choose(emails: boolean): Promise<boolean> {
    pending.value = true;
    error.value = null;
    try {
      const out = await api.call('chat.public.set_emails', { key: keys.key.value, emails });
      conversation.chose(out.emails);
      return true;
    } catch (failure) {
      const refusal = failure instanceof ApiError ? failure : new ApiError(0, 'client_error', String(failure));
      if (refusal.code === NOT_FOUND) conversation.forget(refusal);
      else error.value = refusal;
      return false;
    } finally {
      pending.value = false;
    }
  }

  async function stop(): Promise<void> {
    if (await choose(false)) wanted.value = false;
  }

  function cancel(): void {
    wanted.value = false;
    error.value = null;
  }

  return { asking, pending, error, stop, cancel, resume: () => choose(true) };
}
