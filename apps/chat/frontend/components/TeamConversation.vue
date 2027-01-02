<script setup lang="ts">
// A conversation as the team answers it, the piece any window of the team shows (the conversations' screen and the
// topbar's, keyed by the conversation): above, what the window puts first (the topbar's «Back»), the customer's email,
// their card for whoever opens the customers, whether they get the answers by email, whether they are blocked, Open /
// Closed and the «⋮» that blocks or unblocks them; below, the thread and the box from the team's side, and above the
// box how many answers the team may still send until the customer writes again. A photo, a PDF or a text of the thread
// opens over it, in the viewer of Files. What is written in the box is the screen's (`unsent`), so it outlives the
// window.
import { InlineFeedback, StatusPill, SupportChat, type SupportChatAttachment } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { toastError, useSession } from '@erplora/ui/shell';
import { IonLabel, IonNote, IonSegment, IonSegmentButton } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';
import { RouterLink } from 'vue-router';

import FilePreview from '../../../../base/frontend/components/FilePreview.vue';
import { openAttachment, saveAttachment, type ViewedFile } from '../../../../base/frontend/lib/attachments';
import { saveFile } from '../../../../base/frontend/lib/download';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useAttachments } from '../composables/useAttachments';
import { useBlocking } from '../composables/useBlocking';
import { useTeamConversation } from '../composables/useTeamConversation';
import { attachmentKind } from '../lib/ui-parts';
import type { UnsentWriting } from '../../../../base/frontend/lib/unsent-writing';
import type { ChatWriting } from '../lib/writing';
import type { ConversationOut } from '../../../../frontend/generated/operation-types/chat';
import ConversationMenu from './ConversationMenu.vue';

const props = defineProps<{ conversationId: string; unsent: UnsentWriting<ChatWriting> }>();
/** Who the conversation is with, for the title of the window that shows it. */
const emit = defineEmits<{ named: [name: string] }>();
defineSlots<{ lead?: () => unknown }>();

/** The answers the team may send in a row until the customer writes again (the server's limit). */
const REPLIES_IN_A_ROW = 3;
const STATUSES: readonly ConversationOut['status'][] = ['open', 'closed'];

const base = useBaseI18n();
const session = useSession();
const { api } = useLiveClient();
const writing = props.unsent.of(props.conversationId);
const team = useTeamConversation(props.conversationId, writing);
const { conversation, thread, loading, failed, gone, statusPending, statusError } = team;
// There is nobody to send it to.
watch(gone, (why) => why && props.unsent.forget(props.conversationId));
const blocking = useBlocking(props.conversationId);
const zone = useBusinessZone();
const { pending: blockPending, error: blockError } = blocking;
const bring = (attachment: SupportChatAttachment) =>
  api.call('chat.attachment.get', { conversation_id: props.conversationId, attachment_id: attachment.id });
/** The file in the viewer, which keeps it while it closes: a photo or a video at the address it came to, or a file
 *  brought when it was opened, with its bytes. */
const viewed = shallowRef<{ attachment: SupportChatAttachment; file: ViewedFile['file']; url?: string; blob?: Blob } | null>(null);
const viewing = ref(false);

function view(seen: NonNullable<typeof viewed.value>): void {
  viewed.value = seen;
  viewing.value = true;
}

const { shown, attachmentUrl, open } = useAttachments(
  { fetch: bring, messages: () => thread.value.messages },
  {
    openFile: (attachment, fetchIt) =>
      openAttachment(attachment, fetchIt, { t: base.t, show: ({ file, blob }) => view({ attachment, file, blob }) }),
    failed: toastError,
    show: (attachment, url) => view({ attachment, file: inPlace(attachment), url }),
  },
);

function inPlace({ name, size, content_type }: SupportChatAttachment): ViewedFile['file'] {
  return { path: '', name, size, content_type, preview: attachmentKind(content_type) === 'video' ? 'video' : 'image' };
}

function saveViewed(): void {
  if (!viewed.value) return;
  const { attachment, file, blob } = viewed.value;
  if (blob) {
    void saveFile(file.name, blob, base.t);
    return;
  }
  saveAttachment(attachment, () => bring(attachment), { t: base.t }).catch((error: Error) => toastError(error.message));
}

const name = computed(() => conversation.value?.display_name ?? '');
watch(name, (said) => said && emit('named', said));
/** The email, when the person sees it and it is not already the conversation's name. */
const email = computed(() => {
  const said = conversation.value?.email;
  return said && said !== name.value ? said : '';
});
const card = computed(() =>
  conversation.value?.customer_id && session.can('customer.view') ? `/customer/customers/${conversation.value.customer_id}` : '',
);
const repliesLeft = computed(() => conversation.value?.replies_left ?? REPLIES_IN_A_ROW);

function onStatus(event: CustomEvent<{ value?: unknown }>): void {
  const next = event.detail.value;
  if (next !== conversation.value?.status && STATUSES.includes(next as ConversationOut['status'])) {
    void team.setStatus(next as ConversationOut['status']);
  }
}
</script>

<template>
  <section
    class="team-conversation"
    data-testid="chat-team-conversation"
  >
    <template v-if="gone">
      <header
        v-if="$slots.lead"
        class="team-conversation__head"
        data-testid="chat-team-head"
      >
        <slot name="lead" />
      </header>
      <InlineFeedback
        tone="warning"
        data-testid="chat-team-gone"
        :heading="gone"
      />
    </template>
    <template v-else>
      <header
        class="team-conversation__head"
        data-testid="chat-team-head"
      >
        <slot name="lead" />
        <p class="team-conversation__who">
          <span
            v-if="email"
            data-testid="chat-team-email"
          >{{ email }}</span>
          <RouterLink
            v-if="card"
            data-testid="chat-team-card"
            :to="card"
          >
            {{ $t('chat.team.viewCard') }}
          </RouterLink>
          <ion-note
            v-if="conversation && !conversation.emails"
            data-testid="chat-team-no-emails"
          >
            {{ $t('chat.team.noEmails') }}
          </ion-note>
          <StatusPill
            v-if="conversation?.blocked"
            size="sm"
            tone="danger"
            data-testid="chat-team-blocked"
            :label="$t('chat.conversations.blocked')"
          />
        </p>
        <ion-segment
          v-if="conversation"
          mode="md"
          class="team-conversation__status"
          data-testid="chat-team-status"
          :aria-label="$t('chat.team.status')"
          :value="conversation.status"
          :disabled="statusPending"
          @ion-change="onStatus"
        >
          <ion-segment-button
            v-for="status in STATUSES"
            :key="status"
            :value="status"
            :data-testid="`chat-team-status-${status}`"
          >
            <ion-label>{{ $t(`chat.conversations.status.${status}`) }}</ion-label>
          </ion-segment-button>
        </ion-segment>
        <ConversationMenu
          v-if="conversation"
          :blocked="conversation.blocked"
          :pending="blockPending"
          @block="blocking.block"
          @unblock="blocking.unblock"
        />
      </header>
      <InlineFeedback
        v-if="statusError"
        tone="danger"
        role="alert"
        data-testid="chat-team-status-error"
      >
        {{ statusError.message }}
      </InlineFeedback>
      <InlineFeedback
        v-if="blockError"
        tone="danger"
        answers
        role="alert"
        data-testid="chat-team-block-error"
      >
        {{ blockError.message }}
      </InlineFeedback>
      <SupportChat
        class="team-conversation__chat"
        side="agent"
        :messages="shown"
        :loading="loading"
        :failed="failed"
        :has-more="thread.hasMore"
        support-email=""
        :label="$t('chat.team.conversation', { customer: name })"
        :empty-heading="$t('chat.team.emptyHeading')"
        empty-message=""
        :agent-name="$t('chat.team.agentName')"
        :customer-name="name"
        :time-zone="zone"
        :attachment-url="attachmentUrl"
        :can-send="repliesLeft > 0"
        :send="team.send"
        :writing="writing"
        @retry="team.retry"
        @load-more="team.loadEarlier"
        @open-attachment="open"
      >
        <template #fields>
          <InlineFeedback
            v-if="repliesLeft === 0"
            tone="warning"
            data-testid="chat-team-no-replies-left"
          >
            {{ $t('chat.team.noRepliesLeft', { count: REPLIES_IN_A_ROW }, REPLIES_IN_A_ROW) }}
          </InlineFeedback>
          <ion-note
            v-else
            role="status"
            data-testid="chat-team-replies-left"
          >
            {{ $t('chat.team.repliesLeft', { count: repliesLeft }, repliesLeft) }}
          </ion-note>
        </template>
      </SupportChat>
      <FilePreview
        :file="viewed?.file ?? null"
        :url="viewed?.url"
        :blob="viewed?.blob"
        :open="viewing"
        @close="viewing = false"
        @download="saveViewed"
      />
    </template>
  </section>
</template>

<style scoped>
/* The conversation takes the height of what holds it: the thread scrolls inside and the box stays at the bottom. */
.team-conversation {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}
.team-conversation__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}
.team-conversation__who > * {
  min-width: 0;
}
.team-conversation__who {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  gap: 4px 12px;
  min-width: 0;
  margin: 0;
}
/* As wide as its two words, beside the customer's line while they fit. */
.team-conversation__status {
  width: auto;
}
.team-conversation__chat {
  flex: 1 1 auto;
  height: auto;
  min-height: 0;
}
</style>
