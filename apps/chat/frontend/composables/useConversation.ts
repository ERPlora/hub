// A customer's conversation on the chat page, read and written through base's public door. A visitor has no session for
// live queries, so the newest messages are read again every few seconds while the page is in sight. Each message carries
// a key of its own, the same on a retry, so the server keeps it once; the first one carries the customer's email and
// starts the conversation.
import {
  type SupportChatDraft,
  type SupportChatMessage,
  type SupportChatThread,
  withEarlier,
  withNewest,
  withSent,
} from '@erplora/ui/components';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { onScopeDispose, shallowRef, watch } from 'vue';

import type { PublicMessagesOut } from '../operations';
import type { ConversationId } from './useConversationId';

export const REREAD_MS = 10_000;
const NOT_FOUND = 'chat.conversation_not_found';

type Thread = SupportChatThread<SupportChatMessage>;
const EMPTY: Thread = { messages: [], hasMore: false };

/** What the first message says of the customer, and the form's hidden field. */
export interface Contact {
  email: string;
  website: string;
}

export interface ConversationOptions {
  contact: () => Contact;
  newKey?: () => string;
}

const isLost = (error: unknown): error is ApiError => error instanceof ApiError && error.code === NOT_FOUND;

function useThread(api: ApiClient, conversation: ConversationId) {
  const thread = shallowRef<Thread>(EMPTY);
  const loading = shallowRef(false);
  const failed = shallowRef(false);
  let lastAsked = 0;
  let inFlight = 0;

  function forget(error: ApiError): void {
    conversation.forget(error.message);
    thread.value = EMPTY;
  }

  /** Asks for a page and shows what `take` makes of it, unless another was asked for meanwhile. A quiet read (the
   *  page's own, every few seconds) neither says it is loading nor that it failed. */
  async function ask(before: string | undefined, take: (page: PublicMessagesOut) => Thread, quiet = false): Promise<void> {
    const id = conversation.id.value;
    if (!id) return;
    const asked = ++lastAsked;
    inFlight += 1;
    if (!quiet) {
      loading.value = true;
      failed.value = false;
    }
    try {
      const page = await api.call('chat.public.messages', before ? { conversation_id: id, before } : { conversation_id: id });
      if (asked !== lastAsked) return;
      thread.value = take(page);
      failed.value = false;
    } catch (error) {
      if (asked !== lastAsked) return;
      if (isLost(error)) forget(error);
      else if (!quiet) failed.value = true;
    } finally {
      inFlight -= 1;
      if (asked === lastAsked) loading.value = false;
    }
  }

  const newest = (quiet = false) => ask(undefined, (page) => withNewest(thread.value, page), quiet);
  const earlier = async () => {
    const first = thread.value.messages[0]?.id;
    if (first) await ask(first, (page) => withEarlier(thread.value, page, first));
  };
  const reading = () => inFlight > 0;

  return { thread, loading, failed, forget, newest, earlier, reading };
}

/** Runs `read` every `REREAD_MS` while the page is in sight and `on` holds, and at once when the page comes back. */
function rereadInSight(on: () => boolean, read: () => void, watched: ConversationId['id']): void {
  let timer: ReturnType<typeof setInterval> | undefined;
  const inSight = () => document.visibilityState === 'visible' && on();
  const sync = (): void => {
    clearInterval(timer);
    timer = inSight() ? setInterval(read, REREAD_MS) : undefined;
  };
  const onVisibility = (): void => {
    if (inSight()) read();
    sync();
  };
  document.addEventListener('visibilitychange', onVisibility);
  watch(watched, sync, { flush: 'sync' });
  sync();
  onScopeDispose(() => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibility);
  });
}

export function useConversation(api: ApiClient, conversation: ConversationId, options: ConversationOptions) {
  const newKey = options.newKey ?? (() => globalThis.crypto.randomUUID());
  const { thread, loading, failed, forget, newest, earlier, reading } = useThread(api, conversation);
  let clientKey = newKey();
  /** What «Try again» does again: the last that was asked for. */
  let again = loadNewest;

  async function loadNewest(): Promise<void> {
    again = loadNewest;
    await newest();
  }

  async function loadEarlier(): Promise<void> {
    again = loadEarlier;
    await earlier();
  }

  async function send(draft: SupportChatDraft): Promise<void> {
    const id = conversation.id.value;
    const first = id ? { conversation_id: id } : options.contact();
    let sent;
    try {
      sent = await api.call('chat.public.send', { ...first, ...draft, client_key: clientKey });
    } catch (error) {
      if (isLost(error)) forget(error);
      throw error;
    }
    clientKey = newKey();
    if (!id) conversation.keep(sent.conversation_id);
    thread.value = withSent(thread.value, sent.message);
    // A page asked for before the message was kept may not carry it.
    if (reading()) void newest(true);
  }

  rereadInSight(
    () => !!conversation.id.value,
    () => {
      if (!reading()) void newest(true);
    },
    conversation.id,
  );
  void conversation.found.then(() => {
    if (conversation.id.value) void loadNewest();
  });

  return { thread, loading, failed, lost: conversation.lost, send, loadEarlier, retry: () => again() };
}
