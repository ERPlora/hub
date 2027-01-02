<script setup lang="ts">
// A manager's override, opened by `withApproval` (lib/approval.ts) over the screen whose action was refused: someone
// who may do it approves with their PIN or by swiping their badge at any moment. «Cancel» closes it with no pass, and
// the app then shows the original refusal. From a tablet up the dialog is as tall as its whole pad (see the styles):
// Ionic's fixed-size card cut off the pad's last row.
import { InlineFeedback } from '@erplora/ui/components';
import { ApiError, useCommand, useLive } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonButton, IonButtons, IonHeader, IonSpinner, IonTitle, IonToolbar, modalController } from '@ionic/vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import { createBadgeReader } from '../lib/access';
import { APPROVED, type ApprovalQuestion } from '../lib/approval';
import { useBaseI18n } from '../lib/i18n';
import type { ApprovalIn } from '../../../frontend/generated/operation-types/base';
import PinDoor from './PinDoor.vue';
import { readFailed } from '../lib/live-read';

const props = defineProps<{ question: ApprovalQuestion }>();

const { t } = useBaseI18n();
const { data, status, refresh, error: readError } = useLive('base.approval.approvers', { operation: props.question.operation });
const approve = useCommand('base.approval.approve');

const people = computed(() => data.value?.people ?? []);
const loading = computed(() => data.value === undefined && !readFailed(status.value, readError.value, data.value !== undefined));
const failed = computed(() => data.value === undefined && readFailed(status.value, readError.value, data.value !== undefined));
const action = computed(() => props.question.label || t('base.approval.unnamed'));
const busy = ref(false);
const error = ref('');

const REFUSALS: Record<string, string> = {
  'base.approval_refused': 'base.approval.errors.refused',
  'base.approver_cannot': 'base.approval.errors.cannot',
  'base.approval_not_needed': 'base.approval.errors.notNeeded',
  'base.approval_not_offered': 'base.approval.errors.notOffered',
};

/** A refusal in this person's words: from its code; the brake's own, which says how long to wait. */
function refusalOf(failure: unknown): string {
  if (failure instanceof ApiError) {
    if (failure.code === 'base.too_many_attempts') return failure.message;
    const key = REFUSALS[failure.code];
    if (key) return t(key);
  }
  return t('base.approval.errors.failed');
}

async function send(entry: { person: string; pin: string } | { badge: string }): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  const input: ApprovalIn = { operation: props.question.operation, fingerprint: props.question.fingerprint, ...entry };
  try {
    const pass = await approve.run(input);
    toastSuccess(t('base.approval.approvedBy', { name: pass.approver }));
    await modalController.dismiss(pass.token, APPROVED);
  } catch (failure) {
    error.value = refusalOf(failure);
  } finally {
    busy.value = false;
  }
}

function cancel(): void {
  void modalController.dismiss(null, 'cancel');
}

let stopReader: () => void = () => {};
onMounted(() => {
  stopReader = createBadgeReader((badge) => void send({ badge }));
});
onBeforeUnmount(() => stopReader());
</script>

<template>
  <IonHeader>
    <IonToolbar>
      <IonTitle>{{ t('base.approval.title') }}</IonTitle>
      <IonButtons slot="end">
        <IonButton
          data-testid="approval-cancel"
          @click="cancel"
        >
          {{ t('base.approval.cancel') }}
        </IonButton>
      </IonButtons>
    </IonToolbar>
  </IonHeader>
  <div class="approval-dialog__body ion-padding">
    <div class="approval-dialog">
      <p
        class="approval-dialog__action"
        data-testid="approval-action"
      >
        {{ t('base.approval.approving', { action }) }}
      </p>
      <p class="approval-dialog__hint">
        {{ t('base.approval.askPin') }}
        <br>
        {{ t('base.approval.orBadge') }}
      </p>
      <IonSpinner
        v-if="loading"
        name="crescent"
        data-testid="approval-loading"
      />
      <InlineFeedback
        v-else-if="failed"
        tone="danger"
        data-testid="approval-failed"
      >
        {{ t('base.approval.loadFailed') }}
        <template #actions>
          <IonButton
            size="small"
            fill="outline"
            data-testid="approval-retry"
            @click="refresh()"
          >
            {{ t('base.approval.retry') }}
          </IonButton>
        </template>
      </InlineFeedback>
      <template v-else-if="people.length > 0">
        <PinDoor
          :people="people"
          :choose-label="t('base.approval.who')"
          :back-label="t('base.approval.another')"
          :error="error"
          :busy="busy"
          @enter="send"
          @choose="error = ''"
        />
      </template>
      <template v-else>
        <p
          class="approval-dialog__nobody"
          data-testid="approval-nobody"
        >
          {{ t('base.approval.nobody') }}
        </p>
        <p
          v-if="error"
          class="approval-dialog__error"
          role="alert"
        >
          {{ error }}
        </p>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* What scrolls when the screen is too short for the whole pad (a phone on its side): the content, under the title. */
.approval-dialog__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

.approval-dialog {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  max-width: 28rem;
  margin: 0 auto;
}

.approval-dialog__action {
  margin: 0;
  align-self: stretch;
  font-weight: 600;
}

.approval-dialog__hint,
.approval-dialog__nobody {
  margin: 0;
  align-self: stretch;
  color: var(--ion-color-medium);
  font-size: 0.875rem;
}

.approval-dialog__error {
  margin: 0;
  color: var(--ion-color-danger);
  font-size: 0.875rem;
}
</style>

<style>
/* Not scoped: Ionic moves the dialog to ion-app, and every rule hangs from its own class (APPROVAL_DIALOG_CLASS of
   lib/approval.ts). From a tablet up it is as tall as its content, the whole PIN pad with the 0 and erase in view, as
   Square's and Toast's manager override, never Ionic's fixed 600×600 card, which cut that row; a screen too short for
   it scrolls the content under the title. Capped by the page it covers, never by `vh`, which in Chrome on a tablet also
   counts the address bar. A phone keeps the full-screen dialog. */
@media only screen and (min-width: 768px) and (min-height: 600px) {
  ion-modal.approval-dialog-modal {
    --height: auto;
    --max-height: calc(100% - 32px);
  }

  ion-modal.approval-dialog-modal::part(content) {
    display: flex;
    flex-direction: column;
  }

  ion-modal.approval-dialog-modal .ion-page {
    min-height: 0;
  }
}
</style>
