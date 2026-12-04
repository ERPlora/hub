<script setup lang="ts">
// The thread of a conversation: its emails (the server gives them newest first) and its internal notes, from the
// oldest to the most recent. The older emails fold to one line, as a mail program shows a long thread; the last one,
// and one still on its way or refused, stay open.
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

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
}>();
const emit = defineEmits<{ earlier: []; retry: [message: MessageOut] }>();
defineSlots<{ note?: (props: { note: NoteOut }) => unknown }>();

type Entry = { kind: 'message'; at: string; message: MessageOut } | { kind: 'note'; at: string; note: NoteOut };

const entries = computed<Entry[]>(() => {
  const all: Entry[] = [
    ...props.messages.map((message) => ({ kind: 'message' as const, at: message.sent_at, message })),
    ...props.notes.map((note) => ({ kind: 'note' as const, at: note.created_at, note })),
  ];
  return all.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
});

const lastId = computed(() => props.messages[0]?.id);

const bare = (subject: string) => subject.replace(/^((re|fw|fwd|rv)\s*:\s*)+/i, '').trim().toLowerCase();

function folded(message: MessageOut): boolean {
  return message.id !== lastId.value && (message.status === 'received' || message.status === 'sent');
}
</script>

<template>
  <section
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
        @retry="emit('retry', entry.message)"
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
