<script setup lang="ts">
// SERVICE-F18 «Regalar sesiones, alargar la caducidad o corregir el saldo»: «Adjust this voucher» adds
// or removes sessions (only a voucher with a limit; removing, up to what is left) and/or extends the
// expiry (only one that expires; up to 366 days), with a required Reason and the preview «After the
// adjustment: 3 sessions left · expires {when}» (one session in the singular). Adjust sends `service.grant.adjust` with
// the sessions signed (removing is negative) and closes; a refusal stays in the dialog. An answer lost on its way says
// the adjustment could not be confirmed, and Adjust again is the same attempt, which the server does not make twice.
import { DecimalInput, FormModal, InlineFeedback, missingOf, serverWhole } from '@erplora/ui/components';
import { ApiError } from '@erplora/ui/sdk';
import { IonLabel, IonSegment, IonSegmentButton, IonTextarea } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';

import { useLocale, useT } from '../composables/useT';
import { formatDate } from '../lib/format';
import type { GrantOut } from '../../../../frontend/generated/operation-types/service';

const props = defineProps<{ grant: GrantOut | null }>();
const open = defineModel<boolean>('open', { default: false });

const canDismiss = useUnsavedFormOnOpen('service-grant-adjust', () => ({ direction: direction.value, uses: uses.value, days: days.value, reason: reason.value }), open);

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const adjusting = useAttemptedWrite('service.grant.adjust', 'voucher-adjustment');
const error = computed(() => (adjusting.lost.value ? new ApiError(0, 'answer_lost', t('service.adjust.unknown')) : adjusting.error.value));
const direction = ref<'add' | 'remove'>('add');
const uses = ref('');
const days = ref('');
const reason = ref('');

watch(open, (isOpen) => {
  if (!isOpen) return;
  direction.value = 'add';
  uses.value = '';
  days.value = '';
  reason.value = '';
  adjusting.start();
});

const limited = computed(() => props.grant?.max_uses !== null && props.grant?.max_uses !== undefined);
const expires = computed(() => !!props.grant?.expires_at);
/** A typed count as the server takes it (empty = 0): a whole number, or what was typed for the server to refuse. */
const count = (text: string): number | string => serverWhole(text) ?? 0;
const usesDelta = computed(() => {
  const n = count(uses.value);
  return typeof n === 'number' && direction.value === 'remove' ? -n : n;
});
const daysDelta = computed(() => count(days.value));
/** The deltas as numbers, for the preview; 0 while one is no whole number. */
const asNumber = (delta: number | string): number => (typeof delta === 'number' ? delta : 0);
const moves = computed(() => usesDelta.value !== 0 || daysDelta.value !== 0);

const remaining = computed(() => props.grant?.remaining ?? 0);
/** Taking away more than is left: no balance to preview; Adjust lets the server say why. */
const overdrawn = computed(() => remaining.value + asNumber(usesDelta.value) < 0);
const expiryAfter = computed(() => {
  const at = props.grant?.expires_at;
  if (!at) return null;
  const date = new Date(at);
  date.setUTCDate(date.getUTCDate() + asNumber(daysDelta.value));
  return date.toISOString();
});
const preview = computed(() => {
  const expiry = expiryAfter.value
    ? t('service.adjust.expiresOn', { when: formatDate(expiryAfter.value, locale.value, zone.value) })
    : t('service.adjust.neverExpires');
  return limited.value
    ? t('service.adjust.preview', { count: remaining.value + asNumber(usesDelta.value), expiry })
    : t('service.adjust.previewUnlimited', { expiry });
});
const usesHelp = computed(() =>
  direction.value === 'remove'
    ? t('service.adjust.usesRemoveHelp', { count: remaining.value })
    : t('service.adjust.usesAddHelp', { count: remaining.value }),
);

const customer = computed(() => props.grant?.customer_name ?? props.grant?.customer_id ?? '');

async function confirm(): Promise<void> {
  if (!props.grant || !moves.value || !reason.value.trim()) return;
  try {
    await adjusting.run({ id: props.grant.id, uses_delta: usesDelta.value as number, days_delta: daysDelta.value as number, reason: reason.value.trim() });
  } catch {
    return; // The dialog paints the error.
  }
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="service-grant-adjust"
    :title="t('service.adjust.title')"
    :submit-label="t('service.adjust.confirm')"
    :cancel-label="t('service.cancel')"
    :pending="adjusting.pending.value"
    :error="error"
    :missing="missingOf({ uses_delta: !limited || moves, days_delta: limited || !expires || moves, reason })"
    :submit-disabled="!limited && !expires"
    @submit="confirm"
  >
    <template #default="{ fieldErrors }">
      <div
        class="service-grant-adjust"
      >
        <p data-testid="service-grant-adjust-message">
          {{ t('service.adjust.message', { customer }) }}
        </p>
        <template v-if="limited">
          <ion-segment
            data-testid="service-grant-adjust-direction"
            :value="direction"
            @ion-change="direction = $event.detail.value === 'remove' ? 'remove' : 'add'"
          >
            <ion-segment-button value="add">
              <ion-label>{{ t('service.adjust.addSessions') }}</ion-label>
            </ion-segment-button>
            <ion-segment-button value="remove">
              <ion-label>{{ t('service.adjust.removeSessions') }}</ion-label>
            </ion-segment-button>
          </ion-segment>
          <DecimalInput
            whole
            testid="service-grant-adjust-uses"
            name="uses_delta"
            :model-value="uses"
            :label="direction === 'remove' ? t('service.adjust.usesRemove') : t('service.adjust.usesAdd')"
            :helper-text="usesHelp"
            :error-text="fieldErrors.uses_delta"
            @update:model-value="uses = $event"
          />
        </template>
        <DecimalInput
          v-if="expires"
          whole
          testid="service-grant-adjust-days"
          name="days_delta"
          :model-value="days"
          :label="t('service.adjust.days')"
          :helper-text="t('service.adjust.daysHelp', { when: formatDate(grant?.expires_at, locale, zone) })"
          :error-text="fieldErrors.days_delta"
          @update:model-value="days = $event"
        />
        <ion-textarea
          data-testid="service-grant-adjust-reason"
          name="reason"
          :value="reason"
          :label="t('service.adjust.reason')"
          :helper-text="t('service.adjust.reasonHelp')"
          label-placement="floating"
          fill="outline"
          mode="md"
          auto-grow
          :maxlength="500"
          :error-text="fieldErrors.reason"
          :class="{ 'ion-invalid': !!fieldErrors.reason, 'ion-touched': !!fieldErrors.reason }"
          @ion-input="reason = String($event.detail.value ?? '')"
        />
        <InlineFeedback
          v-if="!overdrawn"
          tone="info"
          data-testid="service-grant-adjust-preview"
        >
          {{ preview }}
        </InlineFeedback>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.service-grant-adjust {
  display: grid;
  gap: 12px;
}
.service-grant-adjust p {
  margin: 0;
}
</style>
