<script setup lang="ts">
// Who orders ahead for pickup and when they come today (ONLINE_ORDER-F09): their name, their phone and the pickup time,
// each with the server's reason under it when it refused that field.
import { TimeField } from '@erplora/ui/components';
import { IonInput } from '@ionic/vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';

export interface PickupDetails {
  name: string;
  phone: string;
  time: string;
}

defineProps<{ fieldErrors: Readonly<Record<string, string>> }>();
const details = defineModel<PickupDetails>({ required: true });
const { t } = useBaseI18n();

function set(field: keyof PickupDetails, value: unknown): void {
  details.value = { ...details.value, [field]: String(value ?? '') };
}
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
</script>

<template>
  <ion-input
    data-testid="oo-pickup-name"
    class="ion-margin-vertical"
    name="pickup.name"
    :value="details.name"
    :label="t('online_order.pickup.name')"
    label-placement="floating"
    fill="outline"
    mode="md"
    autocomplete="name"
    :maxlength="100"
    :error-text="fieldErrors['pickup.name']"
    :class="invalid(fieldErrors['pickup.name'])"
    @ion-input="set('name', $event.detail.value)"
  />
  <ion-input
    data-testid="oo-pickup-phone"
    class="ion-margin-bottom"
    name="pickup.phone"
    type="tel"
    :value="details.phone"
    :label="t('online_order.pickup.phone')"
    label-placement="floating"
    fill="outline"
    mode="md"
    autocomplete="tel"
    :maxlength="30"
    :error-text="fieldErrors['pickup.phone']"
    :class="invalid(fieldErrors['pickup.phone'])"
    @ion-input="set('phone', $event.detail.value)"
  />
  <TimeField
    :model-value="details.time"
    testid="oo-pickup-time"
    name="pickup.time"
    :label="t('online_order.pickup.time')"
    :minute-step="5"
    required
    :error-text="fieldErrors['pickup.time']"
    @update:model-value="set('time', $event)"
  />
</template>
