<script setup lang="ts">
// The thread of a conversation: its emails (the server gives them newest first) and its internal notes, from the
// oldest to the most recent, flat. The older emails fold to one line, as a mail program shows a long thread; the last
// one, and one still on its way or refused, stay open. An email that answers an earlier one than the email before it
// says which, and takes the person there. Whoever may answer has each email's actions: answer it, answer all, forward
// it and, while the conversation has more than one email, move it to a conversation of its own.
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { computed, nextTick, reactive, ref } from 'vue';

import type { MessageOut } from '../operations/messages';
import type { NoteOut } from '../operations/notes';
import ThreadMessage from './ThreadMessage.vue';

const props = defineProps<{
  conversationId: string;
  /** The conversation's subject: an email says its own only when it differs. */
  subject: string;
  zone: string | undefined;
  messages: readonly MessageOut[];
  notes: readonly NoteOut[];
  loading: boolean;
  error?: string;
  hasMore: boolean;
  retrying?: string;
  /** Whoever reads it may answer, forward and move its emails. */
  actions?: boolean;
}>();
const emit = defineEmits<{
  earlier: [];
  retry: [message: MessageOut];
  answer: [message: MessageOut, mode: 'reply' | 'replyAll' | 'forward'];
  move: [message: MessageOut];
}>();
defineSlots<{ note?: (props: { note: NoteOut }) => unknown }>();

type Entry = { kind: 'message'; at: string; message: MessageOut } | { kind: 'note'; at: string; note: NoteOut };

const entries = computed<Entry[]>(() => {
  // Oldest first as the server orders them, so emails of the same instant keep its order when sorted by time.
  const all: Entry[] = [
    ...[...props.messages].reverse().map((message) => ({ kind: 'message' as const, at: message.sent_at, message })),
    ...props.notes.map((note) => ({ kind: 'note' as const, at: note.created_at, note })),
  ];
  return all.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
});

const lastId = computed(() => props.messages[0]?.id);
/** The emails the person was taken to: open from then on. */
const reached = reactive(new Set<string>());
const thread = ref<HTMLElement | null>(null);

const bare = (subject: string) => subject.replace(/^((re|fw|fwd|rv)\s*:\s*)+/i, '').trim().toLowerCase();

function folded(message: MessageOut): boolean {
  return message.id !== lastId.value && !reached.has(message.id) && (message.status === 'received' || message.status === 'sent');
}

/** For each email, the earlier one it answers when that is not the email right before it (and it is loaded). */
const replyTo = computed(() => {
  const byId = new Map(props.messages.map((message) => [message.id, message]));
  const said = new Map<string, { id: string; name: string; at: string }>();
  let previous: MessageOut | undefined;
  for (const message of [...props.messages].reverse()) {
    const answered = message.answers_id ? byId.get(message.answers_id) : undefined;
    if (answered && previous && answered.id !== previous.id) said.set(message.id, { id: answered.id, name: answered.from_name, at: answered.sent_at });
    previous = message;
  }
  return said;
});

async function reach(id: string): Promise<void> {
  reached.add(id);
  await nextTick();
  const target = thread.value?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(id)}"]`);
  target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  target?.focus({ preventScroll: true });
}
</script>

<template>
  <section
    ref="thread"
    class="ei-thread"
    data-testid="email-inbox-thread"
    :aria-label="$t('email_inbox.thread.label')"
    :aria-busy="loading ? 'true' : undefined"
  >
    <ion-button
      v-if="hasMore"
      class="ei-thread__earlier"
      fill="clear"
      size="small"
      data-testid="email-inbox-earlier"
      @click="emit('earlier')"
    >
      {{ $t('email_inbox.conversation.earlier') }}
    </ion-button>
    <p
      v-if="loading && !messages.length"
      class="ei-thread__loading"
      data-testid="email-inbox-thread-loading"
    >
      {{ $t('email_inbox.conversation.loading') }}
    </p>
    <InlineFeedback
      v-if="error"
      tone="danger"
      data-testid="email-inbox-thread-error"
      :heading="$t('email_inbox.conversation.loadError')"
    >
      {{ error }}
    </InlineFeedback>
    <template
      v-for="entry in entries"
      :key="entry.kind === 'message' ? entry.message.id : entry.note.id"
    >
      <ThreadMessage
        v-if="entry.kind === 'message'"
        :message="entry.message"
        :conversation-id="conversationId"
        :zone="zone"
        :show-subject="bare(entry.message.subject) !== bare(subject)"
        :collapsed="folded(entry.message)"
        :retrying="retrying === entry.message.id"
        :reply-to="replyTo.get(entry.message.id)"
        :actions="actions"
        :can-move="messages.length > 1 || hasMore"
        @retry="emit('retry', entry.message)"
        @goto="reach"
        @answer="(mode) => emit('answer', entry.message, mode)"
        @move="emit('move', entry.message)"
      />
      <slot
        v-else
        name="note"
        :note="entry.note"
      />
    </template>
  </section>
</template>

<style scoped>
.ei-thread {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ei-thread__earlier {
  align-self: center;
}
.ei-thread__loading {
  margin: 0;
  color: var(--ep-text-muted);
}
</style>
