<script setup lang="ts">
// «Write an email» in the inbox's page, beside the list or on the whole page: the composer of a new email, from one of
// the person's accounts (with one, already set), kept as a draft by itself, so leaving keeps it in «Drafts». Opened from
// «Drafts», it goes on with that draft. Once kept the page is told its id, so a link or a reload opens the same one;
// once sent the page takes it for «Undo». While it is being sent it stays; the assistant opens beside it.
import { toastInfo } from '@erplora/ui/shell';
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';

import { useAssistantDraft } from '../composables/useAssistantDraft';
import { useT } from '../../../../base/frontend/lib/translate';
import type { AccountOut } from '../operations/accounts';
import type { DraftOut, DraftSentOut } from '../operations/drafts';
import EmailComposer from './EmailComposer.vue';
import PaneTop from './PaneTop.vue';

const TESTID = 'email-inbox-compose';

const props = defineProps<{
  accounts: readonly AccountOut[];
  accountId: string;
  /** The draft it goes on with; `null` for a new one. */
  draftId: string | null;
  wide: boolean;
  zone: string | undefined;
}>();
const emit = defineEmits<{
  close: [];
  sent: [sent: DraftSentOut];
  saved: [draft: DraftOut];
  dirty: [holding: boolean];
  sending: [now: boolean];
}>();

const t = useT();
const assistant = useAssistantDraft();
/** The account it is written from at first: the one chosen in the inbox, or the person's only one. */
const account = ref(props.accountId || (props.accounts.length === 1 ? props.accounts[0].id : ''));
const from = computed(() => account.value || (props.accounts.length === 1 ? props.accounts[0].id : ''));
// The accounts may arrive after it opened: with one, it is already chosen.
watch(
  () => props.accounts,
  () => {
    if (!account.value && props.accounts.length === 1) account.value = props.accounts[0].id;
  },
);
/** The draft it writes: a new one, or the one it goes on with; it goes from the account chosen when it is kept. */
const target = { accountId: () => from.value, draftId: props.draftId };
const sending = ref(false);
/** What is written could not be kept: leaving does not say it stays in «Drafts». */
const holding = ref(false);
const composer = useTemplateRef<InstanceType<typeof EmailComposer>>('composer');

// Leaving with something written keeps it in «Drafts», and says so (the composer keeps it as it goes).
onBeforeUnmount(() => {
  if (composer.value?.written && !holding.value) toastInfo(t('email_inbox.drafts.keptInDrafts'));
});

/** While the email is on its way it stays: closing it then could send it twice. */
function leave(): void {
  if (!sending.value) emit('close');
}

/** The assistant opens beside it with the question, from the account chosen. */
function assist(): void {
  const address = props.accounts.find((row) => row.id === from.value)?.address ?? props.accounts[0]?.address ?? '';
  assistant.draft(t('email_inbox.compose.assistQuestion', { account: address }));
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
    <EmailComposer
      ref="composer"
      v-model:account="account"
      testid="email-inbox-composer"
      :target="target"
      :zone="zone"
      :accounts="accounts"
      @sent="(out) => emit('sent', out)"
      @saved="(draft) => emit('saved', draft)"
      @holding="onHolding"
      @sending="onSending"
      @assist="assist"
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
</style>
