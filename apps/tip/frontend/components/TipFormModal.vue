<script setup lang="ts">
// «Record tip» (TIP-F03, TIP-F04, TIP-F05): «Of a sale» — its number, the payment method it was paid by (the active
// ones of Sales, as the tip settings list them) and the amount, for whoever served it — or «To the pool, no receipt»,
// only the cash counted from the jar, offered only to whoever manages the tips.
// «Save» runs `tip.tip.add`; what is missing, a voided sale or a closed drawer is said by the server, inside the
// window. An answer lost on its way says that it could not be confirmed, and «Save» again is the same attempt, which
// the server does not record twice. What it changes comes back through the page's stream.
import { FormModal, MoneyInput } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonInput, IonLabel, IonSegment, IonSegmentButton, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useT } from '../../../sale/frontend/composables/useT';
import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useAmountSave } from '../composables/useAmountSave';
import { type Built, type RecordForm, recordInput } from '../lib/tipInput';
import type { TipAddIn } from '../../../../frontend/generated/operation-types/tip';

const open = defineModel<boolean>('open', { required: true });

const t = useT();
const money = useBusinessMoney();
const session = useSession();
const canPool = computed(() => session.can('tip.manage'));
const settings = useLive('tip.settings.get', {});
const methods = computed(() => settings.data.value?.methods ?? []);
const command = useAttemptedWrite('tip.tip.add', 'tip', () => t('tip.form.unknown'));

const EMPTY: RecordForm = { target: 'sale', sale: '', methodId: '', amount: '' };
const form = shallowRef<RecordForm>({ ...EMPTY });
const { judgement, save: submit } = useAmountSave(command, open, t);

function set<K extends keyof RecordForm>(field: K, value: RecordForm[K]): void {
  form.value = { ...form.value, [field]: value };
}

watch(
  open,
  (now) => {
    if (!now) return;
    form.value = { ...EMPTY };
    command.start();
  },
  { immediate: true },
);

const error = computed(() => judgement.value ?? command.error.value);

async function save(): Promise<void> {
  // What was left empty does not travel: the server says what is missing in its own words.
  const built = recordInput(form.value, money.value) as Built<TipAddIn>;
  await submit(built, t('tip.form.done'));
}

const canDismiss = useUnsavedFormOnOpen('tip-form', form, open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    size="sm"
    testid="tip-form"
    :title="$t('tip.form.title')"
    :submit-label="$t('tip.form.save')"
    :cancel-label="$t('tip.form.cancel')"
    :pending="command.pending.value"
    :error="error"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <ion-segment
        v-if="canPool"
        data-testid="tip-form-target"
        :value="form.target"
        :aria-label="$t('tip.form.target.label')"
        @ion-change="set('target', $event.detail.value === 'pool' ? 'pool' : 'sale')"
      >
        <ion-segment-button
          value="sale"
          data-testid="tip-form-target-sale"
        >
          <ion-label>{{ $t('tip.form.target.sale') }}</ion-label>
        </ion-segment-button>
        <ion-segment-button
          value="pool"
          data-testid="tip-form-target-pool"
        >
          <ion-label>{{ $t('tip.form.target.pool') }}</ion-label>
        </ion-segment-button>
      </ion-segment>
      <template v-if="form.target === 'sale'">
        <ion-input
          class="ion-margin-top"
          :class="{ 'ion-invalid': !!fieldErrors.sale, 'ion-touched': !!fieldErrors.sale }"
          data-testid="tip-form-sale"
          name="sale"
          :label="$t('tip.form.sale')"
          label-placement="stacked"
          fill="outline"
          mode="md"
          :maxlength="24"
          :value="form.sale"
          :error-text="fieldErrors.sale"
          @ion-input="set('sale', String($event.detail.value ?? ''))"
        />
        <ion-select
          class="ion-margin-top"
          data-testid="tip-form-method"
          name="method_id"
          :label="$t('tip.form.method')"
          label-placement="stacked"
          fill="outline"
          mode="md"
          interface="popover"
          :value="form.methodId"
          :error-text="fieldErrors.method_id"
          :class="{ 'ion-invalid': !!fieldErrors.method_id, 'ion-touched': !!fieldErrors.method_id }"
          @ion-change="set('methodId', String($event.detail.value ?? ''))"
        >
          <ion-select-option
            v-for="method in methods"
            :key="method.method_id"
            :value="method.method_id"
          >
            {{ method.method_name }}
          </ion-select-option>
        </ion-select>
      </template>
      <p
        v-else
        class="ion-margin-top"
        data-testid="tip-form-pool-hint"
      >
        {{ $t('tip.form.poolHint') }}
      </p>
      <div class="ion-margin-top">
        <MoneyInput
          :model-value="form.amount"
          testid="tip-form-amount"
          name="amount"
          :label="$t('tip.form.amount')"
          :money="money"
          :error-text="fieldErrors.amount"
          @update:model-value="set('amount', $event)"
        />
      </div>
    </template>
  </FormModal>
</template>
