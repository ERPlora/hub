<script setup lang="ts">
// One email of the thread: who sent it, to whom and when; its subject when it changes; its body and its files; the state
// of what the Hub sent, with «Retry» when the server refused it; where it came from when that is not the mailbox's
// usual way; which earlier email it answers, when the thread says so; its Bcc, to whoever may see it. An older email
// folds to one line until it is opened, by a tap or by the reply that leads to it. Whoever may answer has its actions:
// Reply, Reply all, Forward and, in its «⋮», Move to a new conversation.
import { formatDateTime, StatusPill, UserAvatar } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { threadTime } from '../lib/time';
import type { MessageAddressOut, MessageOut } from '../operations/messages';
import AttachmentList from './AttachmentList.vue';
import EmailBody from './EmailBody.vue';
import MessageActions from './MessageActions.vue';

const props = defineProps<{
  message: MessageOut;
  conversationId: string;
  zone: string | undefined;
  /** It says its subject: it is not the thread's. */
  showSubject: boolean;
  /** It starts folded to one line; it opens when this turns false. */
  collapsed: boolean;
  retrying?: boolean;
  /** The earlier email it answers, when it is not the one before it: who sent it and when. */
  replyTo?: { id: string; name: string; at: string };
  /** Whoever reads it may answer it, forward it and move it. */
  actions?: boolean;
  /** It is not the conversation's only email: it may move to a conversation of its own. */
  canMove?: boolean;
}>();
const emit = defineEmits<{ retry: []; goto: [id: string]; answer: [mode: 'reply' | 'replyAll' | 'forward']; move: [] }>();

const t = useT();
const locale = useLocale();
const open = ref(!props.collapsed);
watch(
  () => props.collapsed,
  (folded) => {
    if (!folded) open.value = true;
  },
);

/** When, as short as a mail program says it in a thread, with the whole date at a hover. */
const short = (value: string) => threadTime(value, { locale: locale.value, timeZone: props.zone });
const full = (value: string) => formatDateTime(value, locale.value, { timeZone: props.zone });
const when = computed(() => short(props.message.sent_at));
const whole = computed(() => full(props.message.sent_at));
const fromHub = computed(() => props.message.direction === 'outbound' && props.message.origin === 'hub');

const origin = computed(() => {
  if (props.message.direction === 'outbound' && props.message.origin === 'mailbox') return t('email_inbox.thread.fromOtherProgram');
  return '';
});

const state = computed(() => {
  const status = props.message.status;
  if (status === 'failed') return { tone: 'danger' as const, label: t('email_inbox.thread.failed'), busy: false };
  if (status === 'sent') return { tone: 'success' as const, label: t('email_inbox.thread.sent'), busy: false };
  return { tone: 'info' as const, label: t('email_inbox.thread.sending'), busy: true };
});

function addresses(list: readonly MessageAddressOut[] | null): string {
  return (list ?? []).map((entry) => (entry.name ? `${entry.name} <${entry.address}>` : entry.address)).join(', ');
}

const to = computed(() => addresses(props.message.to));
const cc = computed(() => addresses(props.message.cc));
const bcc = computed(() => addresses(props.message.bcc));
const showAddress = computed(() => !!props.message.from_address && props.message.from_address !== props.message.from_name);
</script>

<template>
  <article
    class="ei-message"
    :class="{ 'ei-message--out': message.direction === 'outbound', 'ei-message--folded': !open }"
    data-testid="email-inbox-message"
    :data-message-id="message.id"
    tabindex="-1"
  >
    <button
      v-if="!open"
      type="button"
      class="ei-message__summary"
      data-testid="email-inbox-message-summary"
      @click="open = true"
    >
      <UserAvatar
        class="ei-message__avatar"
        size="sm"
        decorative
        :name="message.from_name"
      />
      <span class="ei-message__by">
        <strong class="ei-message__who">{{ message.from_name }}</strong>
        <small
          v-if="origin"
          class="ei-message__origin"
          data-testid="email-inbox-message-origin"
        >{{ origin }}</small>
      </span>
      <span class="ei-message__preview">{{ message.text }}</span>
      <small
        class="ei-message__when"
        :title="whole"
      >{{ when }}</small>
    </button>
    <template v-else>
      <header class="ei-message__head">
        <UserAvatar
          size="md"
          decorative
          :name="message.from_name"
        />
        <div class="ei-message__people">
          <p
            class="ei-message__from"
            data-testid="email-inbox-message-from"
          >
            <strong>{{ message.from_name }}</strong>
            <small v-if="showAddress">{{ message.from_address }}</small>
          </p>
          <p
            v-if="origin"
            class="ei-message__origin"
            data-testid="email-inbox-message-origin"
          >
            {{ origin }}
          </p>
          <p
            v-if="to"
            class="ei-message__line"
            data-testid="email-inbox-message-to"
          >
            {{ t('email_inbox.thread.to', { addresses: to }) }}
          </p>
          <p
            v-if="cc"
            class="ei-message__line"
            data-testid="email-inbox-message-cc"
          >
            {{ t('email_inbox.thread.cc', { addresses: cc }) }}
          </p>
          <p
            v-if="bcc"
            class="ei-message__line"
            data-testid="email-inbox-message-bcc"
          >
            {{ t('email_inbox.thread.bcc', { addresses: bcc }) }}
          </p>
        </div>
        <span class="ei-message__side">
          <small
            class="ei-message__when"
            data-testid="email-inbox-message-when"
            :title="whole"
          >{{ when }}</small>
          <MessageActions
            v-if="actions"
            testid="email-inbox-message"
            :can-move="!!canMove"
            @answer="(mode) => emit('answer', mode)"
            @move="emit('move')"
          />
        </span>
      </header>
      <p
        v-if="replyTo"
        class="ei-message__reply-to"
      >
        <HubIcon name="ion:arrow-undo-outline" />
        <button
          type="button"
          data-testid="email-inbox-message-reply-to"
          :title="full(replyTo.at)"
          @click="emit('goto', replyTo.id)"
        >
          {{ t('email_inbox.thread.inReplyTo', { name: replyTo.name, when: short(replyTo.at) }) }}
        </button>
      </p>
      <p
        v-if="showSubject && message.subject"
        class="ei-message__subject"
        data-testid="email-inbox-message-subject"
      >
        {{ message.subject }}
      </p>
      <p
        v-if="message.incomplete"
        class="ei-message__incomplete"
        data-testid="email-inbox-message-incomplete"
      >
        {{ t('email_inbox.thread.incomplete') }}
      </p>
      <EmailBody
        :html="message.html"
        :text="message.text"
        :quoted="message.quoted"
      />
      <AttachmentList
        v-if="message.attachments.length"
        :conversation-id="conversationId"
        :files="message.attachments"
      />
      <footer
        v-if="fromHub"
        class="ei-message__state"
      >
        <StatusPill
          size="sm"
          data-testid="email-inbox-message-state"
          :tone="state.tone"
          :busy="state.busy"
          :label="state.label"
        />
        <span
          v-if="message.status === 'failed' && message.error_message"
          class="ei-message__error"
          data-testid="email-inbox-message-error"
        >{{ message.error_message }}</span>
        <ion-button
          v-if="message.status === 'failed'"
          size="small"
          fill="outline"
          data-testid="email-inbox-message-retry"
          :disabled="retrying"
          @click="emit('retry')"
        >
          {{ t('email_inbox.thread.retry') }}
        </ion-button>
      </footer>
    </template>
  </article>
</template>

<style scoped>
.ei-message {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--ep-border);
  border-radius: var(--ep-radius-lg);
  background: var(--ion-card-background);
}
.ei-message--out {
  background: var(--ep-surface-muted);
}
/* A folded email in one line: who, the start of its text and when; in a narrow thread, the text on its own line under
   who and when, so it is read on a phone and beside the list. */
.ei-message--folded {
  container-type: inline-size;
  padding: 0;
}
.ei-message__summary {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto;
  grid-template-areas: 'avatar by preview when';
  align-items: center;
  gap: 2px 12px;
  width: 100%;
  min-height: var(--ep-touch-lg, 52px);
  padding: 8px 16px;
  border: 0;
  background: transparent;
  color: var(--ion-text-color);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.ei-message__avatar {
  grid-area: avatar;
}
.ei-message__by {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 8px;
  grid-area: by;
  min-width: 0;
}
.ei-message__summary .ei-message__when {
  grid-area: when;
}
@container (max-width: 520px) {
  .ei-message__summary {
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas: 'avatar by when' 'avatar preview preview';
  }
}
.ei-message__preview {
  grid-area: preview;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ep-text-muted);
}
.ei-message__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 4px 12px;
}
.ei-message__people {
  flex: 1 1 12rem;
  min-width: 0;
}
/* When and the email's actions stay together, and go under who wrote it when the pane is narrow. */
.ei-message__side {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  margin-inline-start: auto;
}
.ei-message__people p {
  margin: 0;
  overflow-wrap: anywhere;
}
.ei-message__from {
  display: flex;
  flex-direction: column;
}
.ei-message__from small,
.ei-message__line,
.ei-message__when {
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
}
.ei-message__origin {
  flex: none;
  color: var(--ep-primary-text);
  font-size: 0.8125rem;
  font-weight: 600;
}
.ei-message__reply-to {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--ep-primary-text);
  font-size: 0.875rem;
  font-weight: 600;
}
.ei-message__reply-to button {
  min-height: var(--ep-touch-min);
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.ei-message__subject {
  margin: 0;
  font-weight: 700;
}
.ei-message__incomplete {
  margin: 0;
  color: var(--ep-warning-text);
  font-size: 0.875rem;
}
.ei-message__state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.ei-message__error {
  color: var(--ep-danger-text);
  font-size: 0.875rem;
}
</style>
