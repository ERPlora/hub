// A customer's conversation on the chat page, read and written through base's public door. A visitor has no session for
// live queries, so the newest messages are read again every few seconds while the page is open, also out of sight, where
// an answer rings (`useAnswerRing`). Each message carries
// a key of its own, the same on a retry, so the server keeps it once; the first one carries the customer's email and
// gives the conversation its provisional key, which the page keeps. An email's link confirms its email before its first
// use. Each read also says whether the business blocked the conversation, which a refused message says too, and, with
// the email's key only, whether the customer gets the team's answers by email. A message with an email that already has its conversation goes in
// it, but the page gets nothing of it: its link goes to that email. A key the browser kept that opens nothing any more
// (its email confirmed, or written without a key) says the link to continue is in the email; an email's link that opens
// nothing, as its conversation was erased, says what the Hub says, also where the browser kept it.
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { onScopeDispose, shallowRef, watch } from 'vue';

import { keyFor, type MessageKey, startAnother } from '../../../../base/frontend/lib/message-key';
import {
  type SupportChatDraft,
  type SupportChatMessage,
  type SupportChatThread,
  withEarlier,
  withNewest,
  withSent,
} from '../lib/ui-parts';
import type { PublicMessagesOut } from '../../../../frontend/generated/operation-types/chat';
import type { ConversationKey } from './useConversationKey';

export const REREAD_MS = 10_000;
const NOT_FOUND = 'chat.conversation_not_found';
const BLOCKED = 'chat.blocked';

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
  /** What the page says when the key this browser kept opens nothing any more. */
  keptKeyLost: () => string;
}

const isLost = (error: unknown): error is ApiError => error instanceof ApiError && error.code === NOT_FOUND;

/** What each read says of the conversation besides its messages: whether the customer gets the team's answers by email,
 *  unless the customer chose after that read was asked, and whether the business blocked it. */
function useReadsSay() {
  const emails = shallowRef<boolean | null>(null);
  const blocked = shallowRef(false);
  let choices = 0;

  function chose(value: boolean): void {
    choices += 1;
    emails.value = value;
  }

  /** A read asked now: what it says, once it arrives. */
  function asked(): (page: PublicMessagesOut) => void {
    const then = choices;
    return (page) => {
      if (choices === then) emails.value = page.emails;
      blocked.value = page.blocked;
    };
  }

  function forget(): void {
    emails.value = null;
    blocked.value = false;
  }

  return { emails, blocked, chose, asked, forget };
}

function useThread(api: ApiClient, keys: ConversationKey, keptKeyLost: () => string) {
  const thread = shallowRef<Thread>(EMPTY);
  const loading = shallowRef(false);
  const failed = shallowRef(false);
  /** Why the key this browser had opens nothing; '' while it does. */
  const lost = shallowRef('');
  const said = useReadsSay();
  let lastAsked = 0;
  let inFlight = 0;

  function forget(error: ApiError): void {
    lost.value = keys.fromLink() ? error.message : keptKeyLost();
    keys.forget();
    thread.value = EMPTY;
    said.forget();
  }

  /** Asks for a page and shows what `take` makes of it, unless another was asked for meanwhile. A quiet read (the
   *  page's own, every few seconds) neither says it is loading nor that it failed. */
  async function ask(before: string | undefined, take: (page: PublicMessagesOut) => Thread, quiet = false): Promise<void> {
    const key = keys.key.value;
    if (!key) return;
    const asked = ++lastAsked;
    const heard = said.asked();
    inFlight += 1;
    if (!quiet) {
      loading.value = true;
      failed.value = false;
    }
    try {
      await keys.confirm(api);
      const page = await api.call('chat.public.messages', before ? { key, before } : { key });
      if (asked !== lastAsked) return;
      keys.opened();
      thread.value = take(page);
      heard(page);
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

  const { emails, blocked, chose } = said;
  return { thread, loading, failed, lost, emails, chose, blocked, forget, newest, earlier, reading };
}

/** Where the link of the conversation a message without its key went: the email it gave; '' when none did. */
function useEmailedLink(thread: ReturnType<typeof useThread>) {
  const emailed = shallowRef('');

  function sent(email: string): void {
    emailed.value = email;
    thread.lost.value = '';
  }

  function kept(): void {
    emailed.value = '';
  }

  return { emailed, sent, kept };
}

/** Runs `read` every `REREAD_MS` while `on` holds, also out of sight, and at once when the page comes back in sight,
 *  as a browser slows down the timers of a tab in the background. */
function rereadWhileOpen(on: () => boolean, read: () => void, watched: ConversationKey['key']): void {
  let timer: ReturnType<typeof setInterval> | undefined;
  const sync = (): void => {
    clearInterval(timer);
    timer = on() ? setInterval(read, REREAD_MS) : undefined;
  };
  const onVisibility = (): void => {
    if (document.visibilityState !== 'visible' || !on()) return;
    read();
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

export function useConversation(api: ApiClient, keys: ConversationKey, options: ConversationOptions) {
  const newKey = options.newKey ?? (() => globalThis.crypto.randomUUID());
  const read = useThread(api, keys, options.keptKeyLost);
  const { thread, loading, failed, lost, emails, chose, blocked, forget, newest, earlier, reading } = read;
  const link = useEmailedLink(read);
  const writing: MessageKey = { key: newKey() };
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
    const key = keys.key.value;
    const contact: Partial<Contact> = key ? {} : options.contact();
    let sent;
    try {
      await keys.confirm(api);
      sent = await api.call('chat.public.send', { key, ...contact, ...draft, client_key: keyFor(writing, draft, newKey) });
    } catch (error) {
      if (isLost(error)) forget(error);
      // A first message refused for its email says so under the email: another one may still start a conversation.
      if (key && error instanceof ApiError && error.code === BLOCKED) blocked.value = true;
      throw error;
    }
    startAnother(writing, newKey);
    if (!sent.message) {
      link.sent(contact.email ?? '');
      return;
    }
    keys.keep(sent.key);
    link.kept();
    thread.value = withSent(thread.value, sent.message);
    // A page asked for before the message was kept may not carry it.
    if (reading()) void newest(true);
  }

  rereadWhileOpen(
    () => !!keys.key.value,
    () => {
      if (!reading()) void newest(true);
    },
    keys.key,
  );
  if (keys.key.value) void loadNewest();

  const { emailed } = link;
  return { thread, loading, failed, lost, emails, chose, blocked, emailed, forget, send, loadEarlier, retry: () => again() };
}
