<script setup lang="ts">
// «Void» a charged sale (SALE-F30; the old `erp-sale-void`): «Void sale <number>», the explanation,
// «Reason (required)» and «Void» / «Cancel». Without a reason it says so under it and sends nothing; with one it
// runs `sale.sale.void`, says «Sale voided» and closes (the row turns Voided and «Voided» goes up by
// themselves, live). A refusal (a full invoice, a sale with refunds, voided elsewhere at the same time)
// is read inside the window, in the server's words (a failure it did not word: «The sale could not be
// voided»), and the window stays open. Whoever voids with a manager's approval (BASE-F84) reads so while the window is
// open and is asked for it on «Void»: approved with the manager's PIN, the very same void goes once; «Cancel» leaves its
// refusal here.
import { FormModal, type FormModalError, InlineFeedback } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { IonTextarea } from '@ionic/vue';
import { computed } from 'vue';

import { useRequiredReason } from '../../../../../base/frontend/lib/required-reason';
import { useUnsavedFormOnOpen } from '../../../../../base/frontend/lib/unsaved-changes';
import { useAccess } from '../../../../../base/frontend/lib/use-access';

import { useT } from '../../composables/useT';
import { withApproval } from '../../lib/approval';
import { refusal } from '../../lib/refusal';
import type { SaleRow } from '../../../../../frontend/generated/operation-types/sale';

const props = defineProps<{ sale: Pick<SaleRow, 'id' | 'number'> | null }>();

const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{ voided: [] }>();

const t = useT();
const access = useAccess('sale.void_sale');
const command = useCommand('sale.sale.void');
const { reason, judgement, take } = useRequiredReason(() => t('sale.void.reasonRequired'), { open, command });

const error = computed<FormModalError | null>(() => judgement.value ?? refusal(command.error.value, t('sale.void.failed')));

async function confirm(): Promise<void> {
  const sale = props.sale;
  if (!sale) return;
  const text = take();
  if (!text) return;
  try {
    await withApproval(() => command.run({ sale_id: sale.id, reason: text }));
  } catch {
    return; // The window shows `command.error`.
  }
  toastSuccess(t('sale.void.done'));
  open.value = false;
  emit('voided');
}

const canDismiss = useUnsavedFormOnOpen('sale-void', () => reason.value, open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    size="sm"
    testid="sale-void"
    role="alertdialog"
    submit-color="danger"
    :title="$t('sale.void.title', { number: sale?.number ?? '' })"
    :submit-label="$t('sale.void.confirm')"
    :cancel-label="$t('sale.void.cancel')"
    :pending="command.pending.value"
    :error="error"
    @submit="confirm"
  >
    <template #default="{ fieldErrors }">
      <p
        class="sale-void__explain"
        data-testid="sale-void-explain"
      >
        {{ $t('sale.void.explain') }}
      </p>
      <InlineFeedback
        v-if="access === 'approval'"
        class="sale-void__approval"
        data-testid="void-approval"
      >
        {{ $t('sale.void.withApproval') }}
      </InlineFeedback>
      <ion-textarea
        data-testid="sale-void-reason"
        name="reason"
        :label="$t('sale.void.reason')"
        label-placement="stacked"
        fill="outline"
        mode="md"
        :maxlength="500"
        :auto-grow="true"
        :value="reason"
        :error-text="fieldErrors.reason"
        :class="{ 'ion-invalid': !!fieldErrors.reason, 'ion-touched': !!fieldErrors.reason }"
        @ion-input="reason = String($event.detail.value ?? '')"
      />
    </template>
  </FormModal>
</template>

<style scoped>
.sale-void__explain {
  margin: 0 0 0.85rem;
  color: var(--ion-color-medium-shade, #5f5f5f);
  font-size: 0.9rem;
}
.sale-void__approval {
  margin-bottom: 0.85rem;
}
</style>
