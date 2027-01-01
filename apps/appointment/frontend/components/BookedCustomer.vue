<script setup lang="ts">
// The booked customer at the top of «Edit appointment» (APPOINTMENT-F04): her name opens her card in Customers
// (only who may view customers), with the appointment's number, its status and the panel's hint. Her allergies,
// when she has them, warn below. An erased customer keeps the erased label and no link.
// Her card is another screen and the panel would stay on top of it: the name asks the panel first (`mayLeave`, its
// question about what was typed), closes it (`leave`) and only then opens the card.
import { StatusPill } from '@erplora/ui/components';
import { useSession } from '@erplora/ui/shell';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import { STATUS_TONE } from '../lib/states';
import type { AppointmentOut } from '../../../../frontend/generated/operation-types/appointment';
import CustomerAllergyNotice from './CustomerAllergyNotice.vue';

const props = defineProps<{ appointment: AppointmentOut; mayLeave: () => Promise<boolean> }>();
const emit = defineEmits<{ leave: [] }>();

const session = useSession();
/** The card opens only for who may view customers, and only while the customer is named (an erased one has no card). */
const canViewCard = computed(
  () => session.can('customer.view') && !!props.appointment.customer_name && !!props.appointment.customer_id,
);

async function openCard(navigate: () => Promise<unknown>): Promise<void> {
  if (!(await props.mayLeave())) return;
  emit('leave');
  await navigate();
}
</script>

<template>
  <div
    class="booked-customer"
    data-testid="appointment-form-booked"
  >
    <RouterLink
      v-if="canViewCard"
      v-slot="{ href, navigate }"
      custom
      :to="`/customer/customers/${appointment.customer_id}`"
    >
      <a
        class="booked-customer__name"
        data-testid="appointment-customer-card-link"
        :href="href"
        @click.prevent="openCard(navigate)"
      >{{ appointment.customer_name }}</a>
    </RouterLink>
    <strong
      v-else
      class="booked-customer__name"
    >{{ appointment.customer_name || $t('appointment.list.erasedCustomer') }}</strong>
    <span class="booked-customer__number">
      {{ appointment.number }}
      <StatusPill
        size="sm"
        :tone="STATUS_TONE[appointment.status]"
        :label="$t(`appointment.status.${appointment.status}`)"
      />
    </span>
    <CustomerAllergyNotice
      v-if="canViewCard"
      :customer-id="appointment.customer_id"
    />
    <p class="booked-customer__hint">
      {{ $t('appointment.form.hint') }}
    </p>
  </div>
</template>

<style scoped>
.booked-customer {
  display: grid;
  gap: 4px;
}
.booked-customer__name {
  font-size: 1.05rem;
}
a.booked-customer__name {
  color: var(--ion-color-primary);
  font-weight: 600;
  text-decoration: none;
}
a.booked-customer__name:hover {
  text-decoration: underline;
}
.booked-customer__number {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--ep-text-muted, #646b78);
  font-variant-numeric: tabular-nums;
}
.booked-customer__hint {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ep-text-muted, #646b78);
}
</style>
