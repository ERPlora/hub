<script setup lang="ts">
// The booked customer's allergies, read on screen from Customers' «Health and allergies» (customer.health.detail,
// customer.view): health data (GDPR art. 9) never travels through the appointment read, which the assistant and API
// keys can reach. A warning when she has allergies, for whoever does the service; nothing when she has none.
import { InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ customerId: string }>();

const { data, status, error } = useLive(
  'customer.health.detail',
  computed(() => ({ customer_id: props.customerId })),
);

const allergies = computed(() => data.value?.allergies ?? '');
/** The card is gone or the person may not view it: the warning does not apply, not an error to show. */
const blocked = computed(
  () => error.value?.code === 'permission_denied' || error.value?.code === 'customer.customer_unavailable',
);
const failed = computed(() => readFailed(status.value, error.value, data.value !== undefined) && !blocked.value && !allergies.value);
</script>

<template>
  <InlineFeedback
    v-if="allergies"
    tone="warning"
    class="written-lines"
    data-testid="appointment-allergy-notice"
  >
    {{ $t('appointment.form.allergies', { text: allergies }) }}
  </InlineFeedback>
  <InlineFeedback
    v-else-if="failed"
    tone="danger"
    data-testid="appointment-allergy-error"
  >
    {{ $t('appointment.form.allergiesError') }}
  </InlineFeedback>
</template>
