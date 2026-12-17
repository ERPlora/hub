<script setup lang="ts">
// The composer of a reply (at the foot of a conversation, with its internal note) and of a new email (on its page): the
// library's InboxComposer with the email's fields, its draft kept by itself and said, somebody else's draft read with
// «Take the draft», a draft changed elsewhere said with «Load the latest», throwing it away asked first, «Send», whose
// answer goes to the page for «Undo», and «Send later» beside it, whose scheduled email goes to the page for its notice.
// The assistant opens beside it from its button and writes in it through the inbox's page, marked with «Undo». A reply
// answers as its mode says (Reply or Reply all; Forward hands the email to the page, which opens a forward in its place),
// and a forward starts at once with the email it forwards below its text, said with its notice.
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
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { assistantAllowed, useComposerAssistant } from '../composables/useComposerAssistant';
import { type Answering, useAnswering } from '../composables/useAnswering';
import { useUndoSend } from '../composables/useUndoSend';
import type { DraftTarget } from '../composables/draftState';
import { useDraft } from '../composables/useDraft';
import { threadTime } from '../lib/time';
import type { AccountOut } from '../operations/accounts';
import type { DraftOut, DraftSentOut } from '../operations/drafts';
import type { MessageOut } from '../operations/messages';
import EmailFields from './EmailFields.vue';
import ForwardedQuote from './ForwardedQuote.vue';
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
    /** The email a new forward forwards: it starts at once, with it below. */
    forwardOf?: MessageOut;
    notePending?: boolean;
    noteError?: string;
  }>(),
  {
    address: undefined,
    contact: undefined,
    subject: undefined,
    thread: () => [],
    accounts: () => [],
    forwardOf: undefined,
    notePending: false,
    noteError: undefined,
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
  /** The person picked Forward in a reply: the page opens a forward of ``message`` in its place. */
  forward: [message: MessageOut];
  /** The person picked a reply in a forward: the page opens the reply in its place. */
  reply: [mode: Answering];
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
const mode = ref(props.forwardOf ? 'forward' : reply ? 'reply' : 'new');
/** A draft a button started (Reply all, another email, Forward): one left with nothing written is not kept. */
let started = false;
const answering = useAnswering((ask) => {
  started = true;
  return draft.request(ask);
});
/** A forward, and the email it forwards while it is in the inbox and the person reaches it. */
const forwarding = computed(() => !!props.forwardOf || !!draft.mine.value?.forward);
const forwarded = computed(() => draft.mine.value?.forward_of ?? (draft.mine.value ? null : props.forwardOf) ?? null);
const forwardGone = computed(() => !!draft.mine.value?.forward && !draft.mine.value.forward_of);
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
    toAll: answering.toAll.value,
    forwards: forwarded.value ? { from: forwarded.value.from_name, subject: forwarded.value.subject } : null,
  }),
  shown: () => shown.value?.$el,
});
const answers = (): InboxComposerMode[] => [
  { value: 'reply', label: t('email_inbox.composer.reply'), icon: 'ion:arrow-undo-outline' },
  { value: 'replyAll', label: t('email_inbox.composer.replyAll'), icon: 'mdi:reply-all-outline' },
  { value: 'forward', label: t('email_inbox.composer.forward'), icon: 'ion:arrow-redo-outline' },
];
const modes = computed<InboxComposerMode[]>(() => {
  if (reply) return [...answers(), { value: 'note', label: t('email_inbox.composer.note'), icon: 'ion:document-text-outline', note: true }];
  if (props.forwardOf) return answers();
  return [{ value: 'new', label: t('email_inbox.compose.title'), icon: 'ion:create-outline' }];
});
/** Somebody else's reply shown here goes out with their name, not with the reader's. */
const writer = computed(() => {
  const theirs = draft.other.value ?? (draft.onItsWay.value?.mine ? null : draft.onItsWay.value);
  return theirs?.author_name ?? session.user.value?.label;
});
const from = computed(() => (props.address ? [writer.value, props.address].filter(Boolean).join(' · ') : undefined));
const when = (value: string | null) => (value ? threadTime(value, { locale: locale.value, timeZone: props.zone }) : '');
const text = computed({ get: () => draft.form.value.text, set: (value: string) => (draft.form.value = { ...draft.form.value, text: value }) });
const canSend = computed(() => {
  if (forwardGone.value) return false;
  if (reply) return draft.form.value.text.trim() !== '' || draft.files.value.length > 0;
  return draft.form.value.to.length > 0 || draft.hidden.value;
});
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
watch(mode, (now, was) => {
  if (props.forwardOf) {
    if (now !== 'forward') emit('reply', now as Answering);
    mode.value = 'forward';
  } else if (now === 'forward') {
    if (answered.value) emit('forward', answered.value);
    mode.value = was;
  } else if (now === 'reply' || now === 'replyAll') {
    void answering.answer(now);
  }
});
// A new forward is kept at once with the email it forwards: its files come with that first save.
if (props.forwardOf) {
  const source = props.forwardOf;
  watch(
    draft.ready,
    (ready) => {
      if (!ready || draft.mine.value) return;
      const subject = /^fwd?:/i.test(source.subject) ? source.subject : t('email_inbox.composer.forwardSubject', { subject: source.subject });
      draft.form.value = { ...draft.form.value, subject };
      started = true;
      void draft.request({ forward_of_id: source.id });
    },
    { immediate: true },
  );
}

/** Nothing was written in it: no words and, in a reply, no file; in a forward, nobody to send it to either. */
function untouched(): boolean {
  const { text: words, to } = draft.form.value;
  if (words.trim() !== '') return false;
  return forwarding.value ? to.length === 0 : draft.files.value.length === 0;
}
onBeforeUnmount(() => {
  if (started && draft.mine.value && untouched()) void draft.discard();
});

/** Answer as ``how`` says, from the page (a button of an email of the thread): opened, answering ``messageId``. */
async function answer(how: Answering, messageId?: string): Promise<void> {
  open.value = true;
  const other = messageId && messageId !== answered.value?.id ? messageId : undefined;
  await answering.answer(how, other);
  mode.value = how;
}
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

defineExpose({ flush: draft.flush, written: draft.written, answer });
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
    <template #later="{ sendable }">
      <SendLaterButton
        :time-zone="zone ?? 'UTC'"
        :disabled="!sendable || !zone"
        :testid="`${testid}-later`"
        @schedule="later"
      />
    </template>
    <template #fields>
      <InlineFeedback
        v-if="forwardGone"
        tone="warning"
        :data-testid="`${testid}-forward-gone`"
        :heading="t('email_inbox.composer.forwardGone')"
      />
      <InlineFeedback
        v-else-if="forwarding"
        tone="info"
        :data-testid="`${testid}-forward-notice`"
        :heading="t('email_inbox.composer.forwardNotice')"
      />
      <EmailFields
        v-model:to="draft.form.value.to"
        v-model:cc="draft.form.value.cc"
        v-model:bcc="draft.form.value.bcc"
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
      v-if="forwarded"
      #quote
    >
      <ForwardedQuote
        :message="forwarded"
        :zone="zone"
        :testid="testid"
      />
    </template>
    <template
      v-else-if="reply && answered"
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
