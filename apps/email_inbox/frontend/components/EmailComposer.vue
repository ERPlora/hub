<script setup lang="ts">
// The composer of a reply (at the foot of a conversation, with its internal note) and of a new email (on its page): the
// library's InboxComposer with the email's fields, its draft kept by itself and said, somebody else's draft read with
// «Take the draft», a draft changed elsewhere said with «Load the latest», throwing it away asked first, «Send», whose
// answer goes to the page for «Undo», and «Send later» beside it, whose scheduled email goes to the page for its notice.
// The assistant opens beside it from its button and writes in it through the inbox's page, marked with «Undo».
import {
  type InboxComposerMode,
  InboxComposer,
  InboxDraftLine,
  InlineFeedback,
  SendLaterButton,
  useConfirm,
} from '@erplora/ui/components';
import { useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { assistantAllowed, useComposerAssistant } from '../composables/useComposerAssistant';
import { useUndoSend } from '../composables/useUndoSend';
import type { DraftTarget } from '../composables/draftState';
import { useDraft } from '../composables/useDraft';
import { threadTime } from '../lib/time';
import type { AccountOut } from '../operations/accounts';
import type { DraftOut, DraftSentOut } from '../operations/drafts';
import type { MessageOut } from '../operations/messages';
import EmailFields from './EmailFields.vue';
import PickedFiles from './PickedFiles.vue';
import SendingLine from './SendingLine.vue';

const props = withDefaults(
  defineProps<{
    target: DraftTarget;
    testid: string;
    /** The business's time zone. */
    zone: string | undefined;
    /** A reply's account address: «From» says it with whoever writes the reply. */
    address?: string;
    /** Whom a reply goes to, as the inbox names them: said instead of addresses that may not be shown. */
    contact?: string;
    /** A reply's conversation, by its subject: what the assistant is told is open. */
    subject?: string;
    /** A reply's thread: the email it answers is quoted from it. */
    thread?: readonly MessageOut[];
    /** The accounts a new email may go from. */
    accounts?: readonly AccountOut[];
    notePending?: boolean;
    noteError?: string;
    /** «Send later» beside «Send»: not in a conversation of the business's chat, which is answered at once. */
    schedulable?: boolean;
  }>(),
  {
    address: undefined,
    contact: undefined,
    subject: undefined,
    thread: () => [],
    accounts: () => [],
    notePending: false,
    noteError: undefined,
    schedulable: true,
  },
);
const emit = defineEmits<{
  sent: [sent: DraftSentOut];
  scheduled: [draft: DraftOut];
  saved: [draft: DraftOut];
  'add-note': [text: string];
  /** Something written could not be kept: leaving asks first. */
  holding: [holding: boolean];
  /** The draft is being sent: what holds it stays open. */
  sending: [sending: boolean];
}>();
const account = defineModel<string>('account', { default: '' });
const note = defineModel<string>('note', { default: '' });

const t = useT();
const locale = useLocale();
const session = useSession();
const { confirm } = useConfirm();
const draft = useDraft(props.target, (saved) => emit('saved', saved));
const sendings = useUndoSend();
const undoing = ref(false);
const reply = 'conversationId' in props.target;
const mode = ref(reply ? 'reply' : 'new');
const open = ref(!reply);
const allowed = computed(() => assistantAllowed(session));
const shown = useTemplateRef<{ $el: HTMLElement }>('shown');
const assistant = useComposerAssistant({
  draft,
  open,
  mode,
  reply,
  conversationId: 'conversationId' in props.target ? props.target.conversationId : null,
  about: () => ({
    subject: props.subject ?? '',
    contact: props.contact ?? '',
    account: props.address ?? props.accounts.find((one) => one.id === account.value)?.address ?? '',
  }),
  shown: () => shown.value?.$el,
});
const modes = computed<InboxComposerMode[]>(() =>
  reply
    ? [
        { value: 'reply', label: t('email_inbox.composer.reply'), icon: 'ion:arrow-undo-outline' },
        { value: 'note', label: t('email_inbox.composer.note'), icon: 'ion:document-text-outline', note: true },
      ]
    : [{ value: 'new', label: t('email_inbox.compose.title'), icon: 'ion:create-outline' }],
);
/** Somebody else's reply shown here goes out with their name, not with the reader's. */
const writer = computed(() => {
  const theirs = draft.other.value ?? (draft.onItsWay.value?.mine ? null : draft.onItsWay.value);
  return theirs?.author_name ?? session.user.value?.label;
});
const from = computed(() => (props.address ? [writer.value, props.address].filter(Boolean).join(' · ') : undefined));
const when = (value: string | null) => (value ? threadTime(value, { locale: locale.value, timeZone: props.zone }) : '');
const text = computed({ get: () => draft.form.value.text, set: (value: string) => (draft.form.value = { ...draft.form.value, text: value }) });
const canSend = computed(() =>
  reply ? draft.form.value.text.trim() !== '' || draft.files.value.length > 0 : draft.form.value.to.length > 0 || draft.hidden.value,
);
const answered = computed(() => {
  const own = draft.mine.value?.answers_id;
  return props.thread.find((one) => one.id === own) ?? props.thread.find((one) => one.direction === 'inbound') ?? props.thread[0];
});

// Something kept, or somebody else's draft, shows open; a new email is always open. A reply that has left folds it back.
watch([() => draft.mine.value?.id, () => draft.other.value?.id, () => draft.onItsWay.value?.id], (_, [, , was]) => {
  if (draft.locked.value || draft.written.value) open.value = true;
  else if (reply && was) open.value = false;
});
watch(draft.holding, (now) => emit('holding', now));
watch(draft.sending, (now) => emit('sending', now));
// A new email read back goes from its own account.
watch(
  () => draft.mine.value?.account_id,
  (id) => {
    if (!reply && id) account.value = id;
  },
);

async function send(): Promise<void> {
  const sent = await draft.send();
  if (!sent) return;
  if (reply) open.value = false;
  emit('sent', sent);
}

/** «Send later»: scheduled for ``at``, it leaves the composer, and the page says when it leaves. */
async function later(at: string): Promise<void> {
  const scheduled = await draft.schedule(at);
  if (!scheduled) return;
  if (reply) open.value = false;
  emit('scheduled', scheduled);
}

async function discard(): Promise<void> {
  const yes = await confirm({
    title: t('email_inbox.drafts.discardTitle'),
    message: t('email_inbox.drafts.discardMessage'),
    tone: 'danger',
    confirmLabel: t('email_inbox.drafts.discard'),
  });
  if (!yes) return;
  await draft.discard();
  if (reply) open.value = false;
}

/** «Undo» of the reply on its way, from its conversation: it comes back here as a draft. */
async function takeBack(id: string): Promise<void> {
  undoing.value = true;
  await sendings.undo(id);
  undoing.value = false;
}

defineExpose({ flush: draft.flush, written: draft.written });
</script>

<template>
  <InboxComposer
    v-if="draft.ready.value"
    ref="shown"
    v-model="text"
    v-model:open="open"
    v-model:mode="mode"
    v-model:note="note"
    :modes="modes"
    :placeholder="reply ? undefined : t('email_inbox.compose.placeholder')"
    :testid="testid"
    attachable
    :assistant="allowed"
    :assistant-draft="assistant.marked.value"
    :changed="assistant.changed.value"
    :draft-state="draft.state.value"
    :saved-time="when(draft.savedAt.value)"
    :can-send="canSend"
    :sending="draft.sending.value"
    :disabled="draft.locked.value"
    :error="draft.error.value"
    :note-pending="notePending"
    :note-error="noteError"
    @send="send"
    @discard="discard"
    @assist="assistant.ask"
    @undo-assistant="assistant.undo"
    @files="draft.addFiles"
    @add-note="(written) => emit('add-note', written)"
  >
    <template
      v-if="draft.locked.value || draft.conflict.value || draft.loadError.value"
      #banner
    >
      <SendingLine
        v-if="draft.onItsWay.value"
        :mine="draft.onItsWay.value.mine"
        :author="draft.onItsWay.value.author_name"
        :pending="undoing"
        :testid="`${testid}-sending`"
        @undo="takeBack(draft.onItsWay.value.id)"
      />
      <InboxDraftLine
        v-else-if="draft.other.value"
        :author="draft.other.value.author_name"
        :time="when(draft.other.value.saved_at)"
        :typing="draft.typing.value"
        :can-take="session.can('email_inbox.reply')"
        :pending="draft.taking.value"
        :testid="`${testid}-draft-line`"
        @take="draft.take"
      />
      <InlineFeedback
        v-else
        tone="warning"
        :data-testid="`${testid}-conflict`"
        :heading="draft.conflict.value || draft.loadError.value"
      >
        <template #actions>
          <ion-button
            fill="outline"
            size="small"
            :data-testid="`${testid}-load-latest`"
            @click="draft.loadLatest"
          >
            {{ t('email_inbox.drafts.loadLatest') }}
          </ion-button>
        </template>
      </InlineFeedback>
    </template>
    <template
      v-if="schedulable"
      #later="{ sendable }"
    >
      <SendLaterButton
        :time-zone="zone ?? 'UTC'"
        :disabled="!sendable || !zone"
        :testid="`${testid}-later`"
        @schedule="later"
      />
    </template>
    <template #fields>
      <EmailFields
        v-model:to="draft.form.value.to"
        v-model:cc="draft.form.value.cc"
        v-model:subject="draft.form.value.subject"
        v-model:account="account"
        :testid="testid"
        :from="from"
        :accounts="accounts"
        :disabled="draft.locked.value"
        :hidden-to="draft.hidden.value ? contact || '—' : undefined"
      />
    </template>
    <template
      v-if="draft.files.value.length"
      #files
    >
      <PickedFiles
        :files="draft.files.value"
        :testid="testid"
        @remove="draft.removeFile"
      />
    </template>
    <template
      v-if="reply && answered"
      #quote
    >
      <blockquote
        class="ei-quote"
        :data-testid="`${testid}-quote`"
      >
        <small>{{ answered.from_name || answered.from_address }} · {{ when(answered.sent_at) }}</small>
        <p>{{ answered.text }}</p>
      </blockquote>
    </template>
  </InboxComposer>
</template>

<style scoped>
.ei-quote {
  margin: 4px 0 8px;
  padding: 0 0 0 12px;
  border-inline-start: 3px solid var(--ep-border);
  color: var(--ep-text-muted);
  font-size: 0.875rem;
}
.ei-quote p {
  margin: 4px 0 0;
  white-space: pre-wrap;
}
</style>
