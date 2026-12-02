// The person's conversation with ERPlora's support (BASE-F135), which erplora.com keeps and the Hub hands over: asked for
// when the screen opens and each time support answers, and marked read while somebody can see it.
import { attachmentKind, type SupportChatAttachment, type SupportChatDraft } from '@erplora/ui/components';
import { ApiError, fetchFile, type OutputOf, useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { onIonViewDidLeave, onIonViewWillEnter } from '@ionic/vue';
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue';

import type { SupportMessage } from '../operations/support';

type MessagesPage = OutputOf<'base.support.messages'>;

interface Thread {
  /** Oldest first. */
  messages: SupportMessage[];
  hasMore: boolean;
}

/** What the server keeps of the screen a message was written from. */
const PAGE_MAX = 500;

/** `held` with the newest page of the conversation: earlier messages already read back stay, if the page reaches them. */
export function withNewest(held: Thread, newest: MessagesPage): Thread {
  const from = held.messages.findIndex(({ id }) => id === newest.messages[0]?.id);
  if (from < 0) return { messages: newest.messages, hasMore: newest.has_more };
  return { messages: [...held.messages.slice(0, from), ...newest.messages], hasMore: from > 0 ? held.hasMore : newest.has_more };
}

export const attachmentUrl = ({ id }: Pick<SupportChatAttachment, 'id'>): string => `/api/support/attachments?id=${id}`;

/** The bytes of a file of the conversation. The Hub gives its own type only to what the chat shows in place. */
export async function attachmentBlob(attachment: SupportChatAttachment): Promise<Blob> {
  const shown = attachmentKind(attachment.content_type) !== 'file';
  const { blob } = await fetchFile(attachmentUrl(attachment), shown ? attachment.content_type : 'application/octet-stream');
  return blob;
}

/** The screen the person was on before this one, as the router keeps it in the browser's history. */
function cameFrom(): string | null {
  const back = (window.history.state as { back?: unknown } | null)?.back;
  return typeof back === 'string' ? back.slice(0, PAGE_MAX) : null;
}

export function useSupportChat() {
  const { api } = useLiveClient();
  const sending = useCommand('base.support.send');
  const unread = useLive('base.support.unread', {});

  const thread = shallowRef<Thread>({ messages: [], hasMore: false });
  const loading = shallowRef(false);
  const failed = shallowRef(false);
  /** Why this session has no conversation, in the Hub's words; '' while it may have one. */
  const refusal = shallowRef('');

  let lastAsked = 0;
  /** What «Retry» does again: the last that was asked for. */
  let again = refresh;

  /** Asks for a page and hands it to `take`, unless another was asked for meanwhile. */
  async function ask(before: string | null, take: (page: MessagesPage) => void): Promise<void> {
    const asked = ++lastAsked;
    loading.value = true;
    failed.value = false;
    try {
      const page = await api.call('base.support.messages', before ? { before } : {});
      if (asked === lastAsked) take(page);
    } catch (error) {
      if (asked !== lastAsked) return;
      if (error instanceof ApiError && error.code === 'base.support_needs_account') refusal.value = error.message;
      else failed.value = true;
    } finally {
      if (asked === lastAsked) loading.value = false;
    }
  }

  async function refresh(): Promise<void> {
    again = refresh;
    await ask(null, (page) => (thread.value = withNewest(thread.value, page)));
    await markRead();
  }

  async function loadEarlier(): Promise<void> {
    again = loadEarlier;
    await ask(thread.value.messages[0]?.id ?? null, (page) => {
      thread.value = { messages: [...page.messages, ...thread.value.messages], hasMore: page.has_more };
    });
  }

  let away = false;
  let readUpTo: string | undefined;

  async function markRead(): Promise<void> {
    if (away || document.visibilityState === 'hidden') return;
    const answer = thread.value.messages.findLast(({ author }) => author === 'agent')?.id;
    if (!answer || (answer === readUpTo && !unread.data.value?.count)) return;
    try {
      await api.call('base.support.read', {});
      readUpTo = answer;
    } catch {
      // Still unread: the bell goes on saying so, and the next look at the conversation marks it.
    }
  }

  watch(unread.data, (told) => {
    if (!told?.count) return;
    const here = thread.value.messages.some(({ id }) => id === told.last_message_id);
    void (here ? markRead() : refresh());
  });

  const onVisible = () => void markRead();
  onMounted(() => {
    void refresh();
    document.addEventListener('visibilitychange', onVisible);
  });
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible));
  // The screen stays mounted under the one opened over it.
  onIonViewDidLeave(() => {
    away = true;
  });
  onIonViewWillEnter(() => {
    if (!away) return;
    away = false;
    void refresh();
  });

  async function send(draft: SupportChatDraft): Promise<void> {
    const kept = await sending.run({ ...draft, page: cameFrom() });
    thread.value = { ...thread.value, messages: [...thread.value.messages, kept] };
    // A page asked for before the message was kept may not carry it.
    if (loading.value) void refresh();
  }

  return { thread, loading, failed, refusal, send, loadEarlier, retry: () => again() };
}
