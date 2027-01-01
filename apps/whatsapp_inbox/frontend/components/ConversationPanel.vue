<script setup lang="ts">
// The open conversation, in a panel above the inbox as the product's «Abrir» opened it
// (WHATSAPP_INBOX-F05, F07, F10, F35, F36, F37): who it is and their number, its status, «Copy link» and «Close»; the
// customer card it is joined to («View card», «Unlink») or Customers' own search to join one and
// «Create card»; «Assigned to» (the team, for whoever may assign anybody) and «Assign to me», which never
// takes it from somebody else; the status buttons Open / Pending / Closed; the live thread with its notes
// («View earlier» follows 50 more), under what waits for the team's yes in it (F22, F25) and the notice that the agent is paused in it (F41); the composer; and «Erase this number's data» for owner and admin,
// asked first naming the number. Opening it leaves it read, and so does a message arriving while open.
import {
  type ComboOption,
  CopyLinkButton,
  InboxAssignee,
  type InboxPerson,
  type InboxStatus,
  InboxStatusChoice,
  InlineFeedback,
  StatusPill,
  useConfirm,
  useLiveList,
} from '@erplora/ui/components';
import { type ApiError, useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';
import { RouterLink } from 'vue-router';

import CustomerSearch, { type CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import { formatPhone } from '../../../../base/frontend/lib/phone-display';
import { useReadWhileOpen } from '../../../../base/frontend/lib/read-while-open';
import { useBackIfRefused } from '../../../../base/frontend/lib/saved-switch';
import { useT } from '../../../../base/frontend/lib/translate';
import { useWindowMount } from '../../../../base/frontend/lib/window-mount';
import type { UnsentWriting } from '../lib/writing';
import type { ChannelOut } from '../operations/channel';
import type { NoteOut } from '../operations/notes';
import AutoReplyPaused from './AutoReplyPaused.vue';
import MessageComposer from './MessageComposer.vue';
import ProposalsWaiting from './ProposalsWaiting.vue';
import ThreadView from './ThreadView.vue';

const PAGE = 50;
const STATUS_TONES = { open: 'success', pending: 'warning', closed: 'neutral' } as const;

const props = withDefaults(
  defineProps<{
    conversationId: string;
    /** What is written and not sent in each conversation: the page's, which outlives this panel. */
    unsent: UnsentWriting;
    /** The business's number and its month (the inbox's own `channel.get`): the box says why nothing is sent. */
    channel?: ChannelOut | null;
  }>(),
  { channel: null },
);
const emit = defineEmits<{ close: []; erased: [] }>();

const t = useT();
const session = useSession();
const client = useLiveClient();
const { confirm } = useConfirm();
const canAssign = computed(() => session.can('whatsapp_inbox.assign'));
const canErase = computed(() => session.can('whatsapp_inbox.erase'));

const { data: conversation, error: detailError } = useLive('whatsapp_inbox.conversation.detail', () => ({ id: props.conversationId }));
// Erased meanwhile: there is nobody left to send to what was written, so leaving the inbox does not ask about it.
watch(detailError, (error) => {
  if (error?.code === 'whatsapp_inbox.conversation_not_found') props.unsent.forget(props.conversationId);
});

// The thread: the newest 50 first, «View earlier» follows 50 more (each window its own subscription).
const pages = ref(1);
watch(
  () => props.conversationId,
  () => (pages.value = 1),
);
const windows = computed(() => Array.from({ length: pages.value }, (_, i) => ({ limit: PAGE, offset: i * PAGE })));
const { data: messages, pending: messagesPending, error: messagesError } = useLiveList(
  'whatsapp_inbox.message.list',
  () => ({ id: props.conversationId }),
  () => windows.value,
);
const { data: notes } = useLive('whatsapp_inbox.note.list', () => ({ id: props.conversationId, limit: 100 }));
const hasMore = computed(() => (messages.value?.total ?? 0) > pages.value * PAGE);

const markRead = useCommand('whatsapp_inbox.conversation.mark_read');
const assign = useCommand('whatsapp_inbox.conversation.assign');
const setStatus = useCommand('whatsapp_inbox.conversation.set_status');
const resumeAutoReply = useCommand('whatsapp_inbox.conversation.resume_auto_reply');
const link = useCommand('whatsapp_inbox.conversation.link_customer');
const erase = useCommand('whatsapp_inbox.conversation.erase');
const deleteNote = useCommand('whatsapp_inbox.note.delete');
const retry = useCommand('whatsapp_inbox.message.retry');

const thread = useTemplateRef<InstanceType<typeof ThreadView>>('thread');

/** The last refusal of an action of this panel, said under its actions. */
const actionError = ref<ApiError | null>(null);

async function act(job: () => Promise<unknown>): Promise<boolean> {
  actionError.value = null;
  try {
    await job();
    return true;
  } catch (error) {
    actionError.value = error as ApiError;
    return false;
  }
}

const { backIfRefused, repaint: statusRepaint } = useBackIfRefused();

const changeStatus = (status: InboxStatus): Promise<void> =>
  backIfRefused(act(() => setStatus.run({ id: props.conversationId, status })));

// A conversation on screen is a conversation read, also when a message arrives while it is open.
useReadWhileOpen(conversation, { unread: (row) => row.unread_count > 0, read: (row) => markRead.run({ id: row.id }) });
watch(
  () => props.conversationId,
  () => (actionError.value = null),
);

const me = computed(() => session.user.value?.id ?? '');
const assignee = computed<InboxPerson | null>(() =>
  conversation.value?.assigned_to_id != null ? { id: String(conversation.value.assigned_to_id), name: conversation.value.assigned_to_name } : null,
);

async function searchTeam(query: string): Promise<ComboOption[]> {
  const page = await client.api.call('whatsapp_inbox.agent.list', { ...(query ? { search: query } : {}), limit: 20 });
  return page.rows.map((person) => ({ id: String(person.id), label: person.name }));
}


// The card picked in Customers' search takes the search out of the panel: it stays until Ionic has closed its window.
const { open: choosingCard, mounted: cardSearchShown, dismissed: cardSearchDismissed } = useWindowMount();

function linkCard(card: CustomerSnapshot | null): void {
  if (card) void act(() => link.run({ id: props.conversationId, customer_id: card.customer_id }));
}

async function eraseNumber(): Promise<void> {
  const phone = conversation.value?.phone || conversation.value?.display_name || '—';
  const yes = await confirm({
    title: t('whatsapp_inbox.conversation.eraseTitle'),
    message: t('whatsapp_inbox.conversation.eraseMessage', { phone: formatPhone(phone) }),
    tone: 'danger',
    confirmLabel: t('whatsapp_inbox.conversation.eraseConfirm'),
    cancelLabel: t('whatsapp_inbox.cancel'),
  });
  if (!yes) return;
  if (await act(() => erase.run({ id: props.conversationId }))) emit('erased');
}

async function removeNote(note: NoteOut): Promise<void> {
  const yes = await confirm({
    title: t('whatsapp_inbox.thread.deleteNoteTitle'),
    message: note.text,
    tone: 'danger',
    confirmLabel: t('whatsapp_inbox.thread.deleteNote'),
    cancelLabel: t('whatsapp_inbox.cancel'),
  });
  if (yes) await act(() => deleteNote.run({ id: note.id }));
}
</script>

<template>
  <section
    class="wa-detail"
    data-testid="whatsapp-inbox-detail"
  >
    <InlineFeedback
      v-if="detailError"
      tone="danger"
      data-testid="whatsapp-inbox-detail-error"
      :heading="t('whatsapp_inbox.conversation.loadError')"
    >
      {{ detailError.message }}
    </InlineFeedback>
    <header class="wa-detail__head">
      <h3 data-testid="whatsapp-inbox-detail-name">
        {{ formatPhone(conversation?.display_name) }}
      </h3>
      <span
        v-if="conversation?.phone"
        class="wa-detail__phone"
        data-testid="whatsapp-inbox-detail-phone"
      >{{ formatPhone(conversation.phone) }}</span>
      <StatusPill
        v-if="conversation"
        size="sm"
        data-testid="whatsapp-inbox-detail-status"
        :tone="STATUS_TONES[conversation.status]"
        :label="t(`whatsapp_inbox.status.${conversation.status}`)"
      />
      <span class="wa-detail__spacer" />
      <CopyLinkButton
        size="small"
        fill="clear"
        data-testid="whatsapp-inbox-detail-copy-link"
      />
      <ion-button
        size="small"
        fill="clear"
        data-testid="whatsapp-inbox-detail-close"
        @click="emit('close')"
      >
        {{ $t('whatsapp_inbox.conversation.close') }}
      </ion-button>
    </header>

    <template v-if="conversation">
      <div class="wa-detail__row">
        <span class="wa-detail__label">{{ $t('whatsapp_inbox.conversation.customer') }}</span>
        <template v-if="conversation.customer_id && !cardSearchShown">
          <strong data-testid="whatsapp-inbox-detail-customer">{{ conversation.customer_name }}</strong>
          <RouterLink
            class="wa-detail__link"
            data-testid="whatsapp-inbox-detail-view-card"
            :to="`/customer/customers/${conversation.customer_id}`"
          >
            {{ $t('whatsapp_inbox.conversation.viewCard') }}
          </RouterLink>
          <ion-button
            size="small"
            fill="clear"
            data-testid="whatsapp-inbox-detail-unlink"
            :disabled="link.pending.value"
            @click="act(() => link.run({ id: conversationId, unlink: true }))"
          >
            {{ $t('whatsapp_inbox.conversation.unlink') }}
          </ion-button>
        </template>
        <template v-else>
          <span
            class="wa-detail__quiet"
            data-testid="whatsapp-inbox-detail-no-customer"
          >{{ $t('whatsapp_inbox.conversation.noCustomer') }}</span>
          <CustomerSearch
            v-model:open="choosingCard"
            :model-value="null"
            :assign-label="t('whatsapp_inbox.conversation.linkCard')"
            @update:model-value="linkCard"
            @did-dismiss="cardSearchDismissed"
          />
          <ion-button
            size="small"
            fill="outline"
            data-testid="whatsapp-inbox-detail-create-card"
            :disabled="link.pending.value"
            @click="act(() => link.run({ id: conversationId, create: true }))"
          >
            {{ $t('whatsapp_inbox.conversation.createCard') }}
          </ion-button>
        </template>
      </div>

      <InboxAssignee
        testid="whatsapp-inbox-detail"
        :assignee="assignee"
        :me="me"
        :can-assign="canAssign"
        :search="searchTeam"
        :pending="assign.pending.value"
        @assign="(personId) => act(() => assign.run({ id: conversationId, assignee_id: personId }))"
        @assign-to-me="act(() => assign.run({ id: conversationId, assignee: 'me', only_if_unassigned: true }))"
        @unassign="act(() => assign.run({ id: conversationId, unassign: true }))"
      />
      <InboxStatusChoice
        :key="statusRepaint"
        testid="whatsapp-inbox-detail-status"
        :status="conversation.status"
        @change="changeStatus"
      />

      <InlineFeedback
        v-if="actionError"
        tone="danger"
        answers
        dismissible
        data-testid="whatsapp-inbox-action-error"
        :heading="t('whatsapp_inbox.conversation.actionError')"
        @dismiss="actionError = null"
      >
        {{ actionError.message }}
      </InlineFeedback>

      <ProposalsWaiting :conversation-id="conversationId" />
      <AutoReplyPaused
        :until="conversation.auto_reply_paused_until"
        :pending="resumeAutoReply.pending.value"
        @resume="act(() => resumeAutoReply.run({ id: conversationId }))"
      />
      <ThreadView
        :key="conversationId"
        ref="thread"
        :messages="messages?.rows ?? []"
        :notes="notes?.rows ?? []"
        :loading="messagesPending"
        :error="messagesError && !detailError ? messagesError.message : undefined"
        :has-more="hasMore"
        :reconnect-needed="props.channel?.status === 'reconnect_needed'"
        @earlier="pages += 1"
        @delete-note="removeNote"
        @retry="(message) => act(() => retry.run({ id: message.id }))"
      />
      <MessageComposer
        :conversation="conversation"
        :channel="props.channel"
        :unsent="unsent"
        @written="thread?.stick()"
      />

      <div
        v-if="canErase"
        class="wa-detail__danger"
      >
        <ion-button
          size="small"
          fill="clear"
          class="wa-detail__erase"
          data-testid="whatsapp-inbox-detail-erase"
          :disabled="erase.pending.value"
          @click="eraseNumber"
        >
          {{ $t('whatsapp_inbox.conversation.erase') }}
        </ion-button>
      </div>
    </template>
  </section>
</template>

<style scoped>
/* The thread lives ABOVE the list (the product's panel), in a card of its own. */
.wa-detail {
  border: 1px solid var(--ion-border-color, #e7e2d6);
  border-radius: 12px;
  padding: 1rem;
  margin: 0 0 1rem;
  background: var(--ion-card-background, var(--ion-background-color));
}
.wa-detail__head {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 0.5rem;
}
.wa-detail__head h3 {
  margin: 0;
  font-size: 1.05rem;
}
.wa-detail__phone,
.wa-detail__quiet {
  color: var(--ion-color-medium-shade);
}
.wa-detail__spacer {
  flex: 1;
}
.wa-detail__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.35rem 0;
}
.wa-detail__label {
  font-size: 0.85rem;
  font-weight: 600;
  min-width: 7rem;
}
.wa-detail__link {
  color: var(--ion-color-primary);
  font-weight: 600;
}
.wa-detail__danger {
  margin-top: 0.75rem;
}
.wa-detail__erase {
  --color: var(--ion-color-danger);
}
/* 44px minimum touch target: this screen is used one-handed, at a counter. */
ion-button {
  --min-height: 44px;
}
</style>
