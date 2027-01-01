<script setup lang="ts">
// «Pay <name>» (TIP-F12): what is pending to a person of the team, in cash out of the open drawer or another way (a
// bank transfer, the payroll), all of it unless another amount is typed. «Pay» runs `tip.payout.add`; the server says
// when the drawer is closed or the amount goes beyond what is pending. An answer lost on its way says that it could not
// be confirmed, and «Pay» again is the same attempt, which the server does not pay twice.
import { ChoiceButton, ChoiceGroup, FormModal, MoneyInput, moneyFieldText } from '@erplora/ui/components';
import { IonNote } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import { formatMoney } from '../../../sale/frontend/lib/format';
import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useAmountSave } from '../composables/useAmountSave';
import { payoutInput } from '../lib/tipInput';
import type { PayoutOut, PendingRowOut } from '../../../../frontend/generated/operation-types/tip';

const WAYS: readonly PayoutOut['way'][] = ['cash', 'other'];

const props = defineProps<{ person: Pick<PendingRowOut, 'member_id' | 'member_name' | 'pending'> | null }>();

const open = defineModel<boolean>('open', { required: true });

const t = useT();
const locale = useLocale();
const money = useBusinessMoney();
const command = useAttemptedWrite('tip.payout.add', 'tip-payout', () => t('tip.payout.unknown'));

const way = shallowRef<PayoutOut['way']>('cash');
const wayChanged = useGroupChange('wayGroup');

function choose(option: PayoutOut['way']): void {
  way.value = option;
  wayChanged();
}
const amount = shallowRef('');
const { judgement, save: submit } = useAmountSave(command, open, t);

watch(
  open,
  (now) => {
    if (!now) return;
    way.value = 'cash';
    amount.value = moneyFieldText(props.person?.pending ?? 0, locale.value, money.value);
    command.start();
  },
  { immediate: true },
);

const pendingText = computed(() =>
  t('tip.payout.pending', { amount: formatMoney(props.person?.pending ?? 0, locale.value, money.value) }),
);
const error = computed(() => judgement.value ?? command.error.value);

async function save(): Promise<void> {
  const person = props.person;
  if (!person) return;
  await submit(payoutInput({ memberId: person.member_id, way: way.value, amount: amount.value }, money.value), t('tip.payout.done'));
}

const canDismiss = useUnsavedFormOnOpen('tip-payout', () => [way.value, amount.value], open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    size="sm"
    testid="tip-payout"
    :title="$t('tip.payout.title', { name: person?.member_name ?? '' })"
    :submit-label="$t('tip.payout.pay')"
    :cancel-label="$t('tip.payout.cancel')"
    :pending="command.pending.value"
    :error="error"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <FieldGroup
        ref="wayGroup"
        name="way"
      >
        <ChoiceGroup :label="$t('tip.payout.way')">
          <ChoiceButton
            v-for="option in WAYS"
            :key="option"
            :pressed="way === option"
            :data-testid="`tip-payout-way-${option}`"
            @click="choose(option)"
          >
            {{ $t(`tip.payout.ways.${option}`) }}
          </ChoiceButton>
          <template
            v-if="way === 'other'"
            #below
          >
            <ion-note>{{ $t('tip.payout.otherHint') }}</ion-note>
          </template>
        </ChoiceGroup>
      </FieldGroup>
      <MoneyInput
        v-model="amount"
        testid="tip-payout-amount"
        name="amount"
        :label="$t('tip.payout.amount')"
        :helper-text="pendingText"
        :money="money"
        :error-text="fieldErrors.amount"
      />
    </template>
  </FormModal>
</template>
