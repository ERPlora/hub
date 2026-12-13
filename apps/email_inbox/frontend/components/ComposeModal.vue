<script setup lang="ts">
// «Write an email»: from one of the person's accounts (with one, already set), to whoever is typed, with its subject,
// text and files. The email's key is kept until the Hub takes it, so sending again never sends it twice; once taken,
// the window closes and its conversation opens. A refused field says why under it; Back asks before throwing it away.
import { FormModal } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSelect, IonSelectOption, IonTextarea } from '@ionic/vue';
import { ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useAssistantDraft } from '../composables/useAssistantDraft';
import { useAttachments } from '../composables/useAttachments';
import { useT } from '../../../../base/frontend/lib/translate';
import { addressList, fieldError } from '../../../../base/frontend/lib/addresses';
import type { AccountOut } from '../operations/accounts';
import AttachButton from './AttachButton.vue';
import PickedFiles from './PickedFiles.vue';

const TESTID = 'email-inbox-compose';

const props = defineProps<{ accounts: readonly AccountOut[]; accountId: string }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ sent: [conversationId: string] }>();

const t = useT();
const send = useCommand('email_inbox.message.send');
const files = useAttachments();
const form = ref({ from: '', to: '', cc: '', subject: '', text: '' });
const failure = ref<ApiError | null>(null);
let key = crypto.randomUUID();

/** The account it is written from at first: the one chosen in the inbox, or the person's only one. */
const firstFrom = () => props.accountId || (props.accounts.length === 1 ? props.accounts[0].id : '');

function reset(): void {
  form.value = { from: firstFrom(), to: '', cc: '', subject: '', text: '' };
  files.clear();
  failure.value = null;
  key = crypto.randomUUID();
}

watch(open, (now) => now && reset(), { immediate: true });
// The accounts may arrive after the window opened.
watch(
  () => props.accounts,
  () => {
    if (!form.value.from) form.value = { ...form.value, from: firstFrom() };
  },
);
// What is typed counts as unsent; the account it goes from does not.
const canDismiss = useUnsavedFormOnOpen(TESTID, () => ({ ...form.value, from: undefined, files: files.files.value.length }), open);
const assistant = useAssistantDraft();

/** The window gives way to the assistant (asking first about what was typed), from the account chosen. */
async function assist(): Promise<void> {
  if (!(await canDismiss())) return;
  const from = props.accounts.find((row) => row.id === form.value.from)?.address ?? props.accounts[0]?.address ?? '';
  open.value = false;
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
    open.value = false;
    emit('sent', sent.conversation_id);
  } catch (error) {
    failure.value = error as ApiError;
  }
}
</script>

<template>
  <FormModal
    v-model:open="open"
    size="lg"
    phone-layout="fullscreen"
    :testid="TESTID"
    :title="t('email_inbox.compose.title')"
    :pending="send.pending.value"
    :error="failure"
    :can-dismiss="canDismiss"
    @submit="submit"
  >
    <template #default="{ fieldErrors }">
      <div class="ei-compose">
        <ion-select
          v-model="form.from"
          mode="md"
          fill="outline"
          label-placement="floating"
          interface="popover"
          name="account_id"
          data-testid="email-inbox-compose-from"
          :label="t('email_inbox.compose.from')"
          :error-text="fieldErrors.account_id"
          :class="{ 'ion-invalid ion-touched': fieldErrors.account_id }"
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
          data-testid="email-inbox-compose-to"
          :label="t('email_inbox.compose.to')"
          :error-text="fieldError(fieldErrors, 'to')"
          :class="{ 'ion-invalid ion-touched': fieldError(fieldErrors, 'to') }"
        />
        <ion-input
          v-model="form.cc"
          mode="md"
          fill="outline"
          label-placement="floating"
          inputmode="email"
          name="cc"
          data-testid="email-inbox-compose-cc"
          :label="t('email_inbox.compose.cc')"
          :helper-text="t('email_inbox.composer.ccHint')"
          :error-text="fieldError(fieldErrors, 'cc')"
          :class="{ 'ion-invalid ion-touched': fieldError(fieldErrors, 'cc') }"
        />
        <ion-input
          v-model="form.subject"
          mode="md"
          fill="outline"
          label-placement="floating"
          name="subject"
          data-testid="email-inbox-compose-subject"
          :label="t('email_inbox.compose.subject')"
          :error-text="fieldError(fieldErrors, 'subject')"
          :class="{ 'ion-invalid ion-touched': fieldError(fieldErrors, 'subject') }"
        />
        <ion-textarea
          v-model="form.text"
          mode="md"
          fill="outline"
          label-placement="floating"
          auto-grow
          :rows="6"
          name="text"
          data-testid="email-inbox-compose-text"
          :label="t('email_inbox.compose.text')"
          :error-text="fieldErrors.text"
          :class="{ 'ion-invalid ion-touched': fieldErrors.text }"
        />
        <PickedFiles
          :testid="TESTID"
          :files="files.files.value"
          @remove="files.remove"
        />
      </div>
    </template>
    <template #footer="{ cancel }">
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
          @click="cancel"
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
          <HubIcon
            slot="icon-only"
            name="ion:send"
          />
        </ion-button>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.ei-compose {
  display: flex;
  flex-direction: column;
  gap: 14px;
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
</style>
