<script setup lang="ts">
// «Write an email» in the inbox's page, beside the list or on the whole page: the composer of a new email, from one of
// the person's accounts (with one, already set), kept as a draft by itself, so leaving keeps it in «Drafts». Opened from
// «Drafts», it goes on with that draft. Once kept the page is told its id, so a link or a reload opens the same one;
// once sent the page takes it for «Undo». While it is being sent it stays; the assistant opens beside it and writes in
// it. Opened on one scheduled (from «Scheduled»), it shows it as the thread does, with its buttons, until it is a draft
// again.
import { useLive } from '@erplora/ui/sdk';
import { toastInfo } from '@erplora/ui/shell';
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';

import { useScheduledSend } from '../composables/useScheduledSend';
import { useT } from '../../../../base/frontend/lib/translate';
import type { DraftOut, DraftSentOut, EmailAccountOut } from '../../../../frontend/generated/operation-types/email_inbox';
import EmailComposer from './EmailComposer.vue';
import PaneTop from './PaneTop.vue';
import ScheduledMessage from './ScheduledMessage.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const TESTID = 'email-inbox-compose';

const props = defineProps<{
  accounts: readonly EmailAccountOut[];
  accountId: string;
  /** The draft it goes on with; `null` for a new one. */
  draftId: string | null;
  wide: boolean;
  zone: string | undefined;
}>();
const emit = defineEmits<{
  close: [];
  sent: [sent: DraftSentOut];
  scheduled: [draft: DraftOut];
  saved: [draft: DraftOut];
  dirty: [holding: boolean];
  sending: [now: boolean];
}>();

const t = useT();
/** The account it is written from at first: the one chosen in the inbox, else the first of the person's, in sight. */
const account = ref(props.accountId || props.accounts[0]?.id || '');
const from = computed(() => account.value);
// The accounts may arrive after it opened.
watch(
  () => props.accounts,
  () => {
    if (!account.value) account.value = props.accounts[0]?.id ?? '';
  },
);
/** The draft it writes: a new one, or the one it goes on with; it goes from the account chosen when it is kept. */
const target = { accountId: () => from.value, draftId: props.draftId };
const sending = ref(false);
/** What is written could not be kept: leaving asks, so once left it was discarded. */
const holding = ref(false);
const composer = useTemplateRef<InstanceType<typeof EmailComposer>>('composer');

/** The draft it opened on, followed: one scheduled shows as it is; before it is known, nothing is written in it. */
const kept = props.draftId ? useLive('email_inbox.draft.get', { id: props.draftId }) : null;
const known = computed(() => !kept || kept.data.value !== undefined || readFailed(kept.status.value, kept.error.value, kept.data.value !== undefined));
const later = computed(() => {
  const draft = kept && readFailed(kept.status.value, kept.error.value, kept.data.value !== undefined) ? null : kept?.data.value;
  return draft && (draft.status === 'scheduled' || draft.status === 'failed') ? draft : null;
});
const scheduling = useScheduledSend(() => props.zone);

async function sendNow(draft: DraftOut): Promise<void> {
  if (await scheduling.sendNow(draft)) emit('close');
}

/** What is written was already said to be in «Drafts»: it is not said again until something more is written. */
let told = false;
watch(
  () => composer.value?.dirty,
  (dirty) => {
    if (dirty) told = false;
  },
);

/** Leaving with something written keeps it in «Drafts», and says so once it is kept. */
async function tellKept(): Promise<void> {
  const left = composer.value;
  if (told || sending.value || holding.value || !left?.written) return;
  told = true;
  if (await left.flush()) toastInfo(t('email_inbox.drafts.keptInDrafts'));
  else told = false;
}
onBeforeUnmount(() => void tellKept());

/** While the email is on its way it stays: closing it then could send it twice. */
function leave(): void {
  if (!sending.value) emit('close');
}

function onHolding(now: boolean): void {
  holding.value = now;
  emit('dirty', now);
}

function onSending(now: boolean): void {
  sending.value = now;
  emit('sending', now);
}

defineExpose({
  /** Before the page leaves it: kept now; whether nothing written is lost, and whether there was anything. */
  flush: async (): Promise<boolean> => (composer.value ? composer.value.flush() : true),
  written: () => !!composer.value?.written,
  /** Brings into view what is being written. */
  showWritten: async () => composer.value?.show(),
  /** The page went out of view, mounted under another screen: the person left this email as if they had closed it. */
  pageLeft: tellKept,
});
</script>

<template>
  <section
    class="ei-compose"
    :data-testid="TESTID"
    :aria-label="t('email_inbox.compose.title')"
  >
    <PaneTop
      :title="t('email_inbox.compose.title')"
      :wide="wide"
      :testid="TESTID"
      :held="sending"
      @close="leave"
    />
    <p
      v-if="!known"
      class="ei-compose__loading"
      data-testid="email-inbox-compose-loading"
    >
      {{ t('email_inbox.conversation.loading') }}
    </p>
    <ScheduledMessage
      v-else-if="later"
      :draft="later"
      :zone="zone"
      :busy="scheduling.busy(later.id)"
      @send-now="sendNow(later)"
      @reschedule="(at) => scheduling.reschedule(later!, at)"
      @cancel="scheduling.cancel(later, () => undefined, { quiet: true })"
      @take="scheduling.take(later)"
    />
    <EmailComposer
      v-else
      ref="composer"
      v-model:account="account"
      testid="email-inbox-composer"
      :target="target"
      :zone="zone"
      :accounts="accounts"
      @sent="(out) => emit('sent', out)"
      @scheduled="(out) => emit('scheduled', out)"
      @saved="(draft) => emit('saved', draft)"
      @holding="onHolding"
      @sending="onSending"
    />
  </section>
</template>

<style scoped>
.ei-compose {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.ei-compose__loading {
  margin: 0;
  color: var(--ep-text-muted);
}
</style>
