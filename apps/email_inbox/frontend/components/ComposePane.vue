<script setup lang="ts">
// «Write an email» in the inbox's page, beside the list or on the whole page: from one of the person's accounts (with
// one, already set), to whoever is typed, with its subject, text and files. The email's key is kept until the Hub takes
// it, so sending again never sends it twice; once taken, its conversation opens. A refused field says why under it; a
// refusal of no field says so above, keeping what was written, with «Retry». What is typed is told to the page, which
// asks before throwing it away; the assistant opens beside it without closing anything.
import { InlineFeedback, useFormRefusal } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSelect, IonSelectOption, IonSpinner, IonTextarea } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import { useAssistantDraft } from '../composables/useAssistantDraft';
import { useAttachments } from '../composables/useAttachments';
import { useT } from '../../../../base/frontend/lib/translate';
import { addressList, fieldError } from '../../../../base/frontend/lib/addresses';
import type { AccountOut } from '../operations/accounts';
import AttachButton from './AttachButton.vue';
import PaneTop from './PaneTop.vue';
import PickedFiles from './PickedFiles.vue';

const TESTID = 'email-inbox-compose';

const props = defineProps<{ accounts: readonly AccountOut[]; accountId: string; wide: boolean }>();
const emit = defineEmits<{ close: []; sent: [conversationId: string]; dirty: [holding: boolean] }>();

const t = useT();
const send = useCommand('email_inbox.message.send');
const files = useAttachments();
const assistant = useAssistantDraft();
/** The account it is written from at first: the one chosen in the inbox, or the person's only one. */
const firstFrom = () => props.accountId || (props.accounts.length === 1 ? props.accounts[0].id : '');
const form = ref({ from: firstFrom(), to: '', cc: '', subject: '', text: '' });
const failure = ref<ApiError | null>(null);
const key = crypto.randomUUID();

const { fieldErrors, refusedFields } = useFormRefusal(useTemplateRef('composeForm'), failure);
/** A refusal that belongs to no field (the account's server, the network…). */
const notSent = computed(() => (failure.value && Object.keys(refusedFields.value).length === 0 ? failure.value.message : ''));
const invalid = (reason: string) => ({ 'ion-invalid ion-touched': !!reason });

// The accounts may arrive after it opened.
watch(
  () => props.accounts,
  () => {
    if (!form.value.from) form.value = { ...form.value, from: firstFrom() };
  },
);
// What is typed counts as unsent; the account it goes from does not.
const holding = computed(() => {
  const { to, cc, subject, text } = form.value;
  return [to, cc, subject, text].some((typed) => typed.trim() !== '') || files.files.value.length > 0;
});
watch(holding, (now) => emit('dirty', now));

/** The assistant opens beside it with the question, from the account chosen. */
function assist(): void {
  const from = props.accounts.find((row) => row.id === form.value.from)?.address ?? props.accounts[0]?.address ?? '';
  assistant.draft(t('email_inbox.compose.assistQuestion', { account: from }));
}

async function submit(): Promise<void> {
  failure.value = null;
  try {
    const sent = await send.run({
      account_id: form.value.from,
      to: addressList(form.value.to),
      cc: addressList(form.value.cc),
      subject: form.value.subject,
      text: form.value.text,
      attachments: await files.payload(),
      send_key: key,
    });
    emit('sent', sent.conversation_id);
  } catch (error) {
    failure.value = error as ApiError;
  }
}
</script>

<template>
  <section
    class="ei-compose"
    :class="{ 'ei-compose--beside': wide }"
    :data-testid="TESTID"
    :aria-label="t('email_inbox.compose.title')"
  >
    <PaneTop
      :title="t('email_inbox.compose.title')"
      :wide="wide"
      :testid="TESTID"
      @close="emit('close')"
    />
    <InlineFeedback
      v-if="notSent"
      tone="danger"
      role="alert"
      :data-testid="`${TESTID}-error`"
      :heading="t('email_inbox.compose.notSent')"
    >
      {{ notSent }}
      <template #actions>
        <ion-button
          fill="outline"
          size="small"
          :data-testid="`${TESTID}-retry`"
          :disabled="send.pending.value"
          @click="submit"
        >
          {{ t('email_inbox.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <form
      ref="composeForm"
      class="ei-compose__form ep-form-fields"
      novalidate
      @submit.prevent="submit"
    >
      <ion-select
        v-model="form.from"
        mode="md"
        fill="outline"
        label-placement="floating"
        interface="popover"
        name="account_id"
        :data-testid="`${TESTID}-from`"
        :label="t('email_inbox.compose.from')"
        :error-text="fieldErrors.account_id"
        :class="invalid(fieldErrors.account_id ?? '')"
      >
        <ion-select-option
          v-for="row in accounts"
          :key="row.id"
          :value="row.id"
        >
          {{ row.address }}
        </ion-select-option>
      </ion-select>
      <ion-input
        v-model="form.to"
        mode="md"
        fill="outline"
        label-placement="floating"
        inputmode="email"
        name="to"
        :data-testid="`${TESTID}-to`"
        :label="t('email_inbox.compose.to')"
        :error-text="fieldError(fieldErrors, 'to')"
        :class="invalid(fieldError(fieldErrors, 'to'))"
      />
      <ion-input
        v-model="form.cc"
        mode="md"
        fill="outline"
        label-placement="floating"
        inputmode="email"
        name="cc"
        :data-testid="`${TESTID}-cc`"
        :label="t('email_inbox.compose.cc')"
        :helper-text="t('email_inbox.composer.ccHint')"
        :error-text="fieldError(fieldErrors, 'cc')"
        :class="invalid(fieldError(fieldErrors, 'cc'))"
      />
      <ion-input
        v-model="form.subject"
        mode="md"
        fill="outline"
        label-placement="floating"
        name="subject"
        :data-testid="`${TESTID}-subject`"
        :label="t('email_inbox.compose.subject')"
        :error-text="fieldError(fieldErrors, 'subject')"
        :class="invalid(fieldError(fieldErrors, 'subject'))"
      />
      <ion-textarea
        v-model="form.text"
        mode="md"
        fill="outline"
        label-placement="floating"
        auto-grow
        :rows="6"
        name="text"
        :data-testid="`${TESTID}-text`"
        :label="t('email_inbox.compose.text')"
        :error-text="fieldErrors.text"
        :class="invalid(fieldErrors.text ?? '')"
      />
      <PickedFiles
        :testid="TESTID"
        :files="files.files.value"
        @remove="files.remove"
      />
    </form>
    <div class="ei-compose__bar">
      <AttachButton
        :testid="TESTID"
        :disabled="send.pending.value"
        @pick="files.add"
      />
      <ion-button
        v-if="assistant.allowed.value"
        fill="clear"
        :data-testid="`${TESTID}-assist`"
        :disabled="send.pending.value"
        :aria-label="t('email_inbox.composer.assist')"
        :title="t('email_inbox.composer.assist')"
        @click="assist"
      >
        <HubIcon
          slot="icon-only"
          name="ion:sparkles-outline"
        />
      </ion-button>
      <span class="ei-compose__spacer" />
      <ion-button
        fill="clear"
        :data-testid="`${TESTID}-cancel`"
        :disabled="send.pending.value"
        @click="emit('close')"
      >
        {{ t('email_inbox.cancel') }}
      </ion-button>
      <ion-button
        :data-testid="`${TESTID}-send`"
        :disabled="send.pending.value"
        :aria-label="t('email_inbox.composer.send')"
        :title="t('email_inbox.composer.send')"
        @click="submit"
      >
        <ion-spinner
          v-if="send.pending.value"
          slot="icon-only"
          name="crescent"
        />
        <HubIcon
          v-else
          slot="icon-only"
          name="ion:send"
        />
      </ion-button>
    </div>
  </section>
</template>

<style scoped>
.ei-compose {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
/* Beside the list, a zone of its own that scrolls inside, as the list does. */
.ei-compose--beside {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
  border: 1px solid var(--ep-border);
  border-radius: var(--ep-radius-lg);
  background: var(--ion-background-color);
}
.ei-compose__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.ei-compose__spacer {
  flex: 1;
}
.ei-compose__bar ion-button {
  min-height: var(--ep-touch-min);
}
@media (min-width: 641px) {
  .ei-compose:not(.ei-compose--beside) {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
  }
}
</style>
