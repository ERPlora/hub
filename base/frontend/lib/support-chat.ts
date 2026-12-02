// The person's conversation with ERPlora's support (BASE-F135), which erplora.com keeps and the Hub hands over: asked for
// when the screen opens and each time support answers, and marked read while somebody can see it.
import { attachmentKind, type SupportChatAttachment, type SupportChatDraft } from '@erplora/ui/components';
import { ApiError, fetchFile, type OutputOf, useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { onIonViewDidLeave, onIonViewWillEnter } from '@ionic/vue';
import { computed, onBeforeUnmount, onMounted, type Ref, shallowRef, watch } from 'vue';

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

const holds = (thread: Thread, id: string): boolean => thread.messages.some((message) => message.id === id);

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

type Api = ReturnType<typeof useLiveClient>['api'];

/** The messages on screen: the newest, asked for again when something changes, and the earlier ones read back. */
function useThread(api: Api) {
  const thread = shallowRef<Thread>({ messages: [], hasMore: false });
  const loading = shallowRef(false);
  const failed = shallowRef(false);
  /** Why this session has no conversation, in the Hub's words; '' while it may have one. */
  const refusal = shallowRef('');
  let lastAsked = 0;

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

  const loadNewest = () => ask(null, (page) => (thread.value = withNewest(thread.value, page)));
  const loadEarlier = () =>
    ask(thread.value.messages[0]?.id ?? null, (page) => {
      thread.value = { messages: [...page.messages, ...thread.value.messages], hasMore: page.has_more };
    });

  return { thread, loading, failed, refusal, loadNewest, loadEarlier };
}

/** Marks read what support answered, on erplora.com and in the bell, while somebody can see it. `waiting` is the last
 *  answer the business was told of and nobody has read: it has to be on screen, or all would be marked without it. */
function useReadMark(api: Api, thread: Readonly<Ref<Thread>>, waiting: () => string | null) {
  const inView = shallowRef(true);
  let readUpTo: string | undefined;

  async function markRead(): Promise<void> {
    if (!inView.value || document.visibilityState === 'hidden') return;
    const answer = thread.value.messages.findLast(({ author }) => author === 'agent')?.id;
    const told = waiting();
    if (told ? !holds(thread.value, told) : answer === readUpTo) return;
    try {
      await api.call('base.support.read', {});
      readUpTo = answer;
    } catch {
      // Still unread: the bell goes on saying so, and the next look at the conversation marks it.
    }
  }

  const onVisible = () => void markRead();
  onMounted(() => document.addEventListener('visibilitychange', onVisible));
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible));
  return { inView, markRead };
}

export function useSupportChat() {
  const { api } = useLiveClient();
  const sending = useCommand('base.support.send');
  const told = useLive('base.support.unread', {});
  const { thread, loading, failed, refusal, loadNewest, loadEarlier: askEarlier } = useThread(api);
  const waiting = computed(() => (told.data.value?.count ? told.data.value.last_message_id : null));
  const { inView, markRead } = useReadMark(api, thread, () => waiting.value);

  /** What «Retry» does again: the last that was asked for. */
  let again = refresh;

  async function refresh(): Promise<void> {
    again = refresh;
    await loadNewest();
    await markRead();
  }

  async function loadEarlier(): Promise<void> {
    again = loadEarlier;
    await askEarlier();
  }

  watch(waiting, (answer) => {
    if (answer) void (holds(thread.value, answer) ? markRead() : refresh());
  });
  onMounted(refresh);
  // The screen stays mounted under the one opened over it.
  onIonViewDidLeave(() => {
    inView.value = false;
  });
  onIonViewWillEnter(() => {
    if (inView.value) return;
    inView.value = true;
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
