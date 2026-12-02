<script setup lang="ts">
// «Declare shift tips» (TIP-F07): the cash tips received in hand during today's working day. Declaring again in the same
// working day replaces what was declared; the server says when there is no working day to declare in.
import { FormModal, MoneyInput } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { computed, shallowRef, watch } from 'vue';

import { useT } from '../../../sale/frontend/composables/useT';
import { refusal } from '../../../sale/frontend/lib/refusal';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useAmountSave } from '../composables/useAmountSave';
import { declareInput } from '../lib/tipInput';

const open = defineModel<boolean>('open', { required: true });

const t = useT();
const money = useBusinessMoney();
const command = useCommand('tip.declaration.add');

const amount = shallowRef('');
const { amountError, save: submit } = useAmountSave(command, open);

watch(
  open,
  (now) => {
    if (!now) return;
    amount.value = '';
    amountError.value = '';
    command.error.value = null;
  },
  { immediate: true },
);

const error = computed(() => refusal(command.error.value, t('tip.declare.failed')));

async function save(): Promise<void> {
  await submit(declareInput(amount.value, money.value), t('tip.declare.done'));
}

const canDismiss = useUnsavedFormOnOpen('tip-declare', () => amount.value, open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    size="sm"
    testid="tip-declare"
    :title="$t('tip.declare.title')"
    :submit-label="$t('tip.declare.save')"
    :cancel-label="$t('tip.declare.cancel')"
    :pending="command.pending.value"
    :error="error"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <MoneyInput
        v-model="amount"
        testid="tip-declare-amount"
        name="amount"
        :label="$t('tip.declare.amount')"
        :helper-text="$t('tip.declare.hint')"
        :money="money"
        :error-text="amountError ? $t(amountError) : fieldErrors.amount"
        :show-error="!!amountError || !!fieldErrors.amount"
      />
    </template>
  </FormModal>
</template>
