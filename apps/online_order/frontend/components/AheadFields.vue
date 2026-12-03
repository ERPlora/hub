<script setup lang="ts">
// Who orders ahead, how and when, today (ONLINE_ORDER-F09, ONLINE_ORDER-F14): pickup or delivery when the business
// offers both; their name, their phone, for delivery their address and its postal code, and the time, each with the
// server's reason under it when it refused that field. The fields are named after the way, as the server names them.
import { ChoiceButton, ChoiceGroup, TimeField } from '@erplora/ui/components';
import { IonInput } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { AheadDetails, Way } from '../lib/ahead';

const props = defineProps<{ fieldErrors: Readonly<Record<string, string>>; ways: readonly Way[] }>();
const details = defineModel<AheadDetails>({ required: true });
const { t } = useBaseI18n();

const block = computed(() => details.value.way);
const errorOf = (field: string): string | undefined => props.fieldErrors[`${block.value}.${field}`];

function set(field: keyof AheadDetails, value: unknown): void {
  details.value = { ...details.value, [field]: String(value ?? '') };
}
const invalid = (field: string) => ({ 'ion-invalid': !!errorOf(field), 'ion-touched': !!errorOf(field) });
</script>

<template>
  <ChoiceGroup
    v-if="ways.length > 1"
    class="ion-margin-top"
    :label="t('online_order.ahead.way')"
  >
    <ChoiceButton
      v-for="way in ways"
      :key="way"
      :pressed="details.way === way"
      :data-testid="`oo-ahead-way-${way}`"
      @click="set('way', way)"
    >
      {{ t(`online_order.${way}.title`) }}
    </ChoiceButton>
  </ChoiceGroup>
  <ion-input
    data-testid="oo-pickup-name"
    class="ion-margin-vertical"
    :name="`${block}.name`"
    :value="details.name"
    :label="t('online_order.pickup.name')"
    label-placement="floating"
    fill="outline"
    mode="md"
    autocomplete="name"
    :maxlength="100"
    :error-text="errorOf('name')"
    :class="invalid('name')"
    @ion-input="set('name', $event.detail.value)"
  />
  <ion-input
    data-testid="oo-pickup-phone"
    class="ion-margin-bottom"
    :name="`${block}.phone`"
    type="tel"
    :value="details.phone"
    :label="t('online_order.pickup.phone')"
    label-placement="floating"
    fill="outline"
    mode="md"
    autocomplete="tel"
    :maxlength="30"
    :error-text="errorOf('phone')"
    :class="invalid('phone')"
    @ion-input="set('phone', $event.detail.value)"
  />
  <template v-if="block === 'delivery'">
    <ion-input
      data-testid="oo-delivery-address"
      class="ion-margin-bottom"
      name="delivery.address"
      :value="details.address"
      :label="t('online_order.delivery.address')"
      :helper-text="t('online_order.delivery.addressHelp')"
      label-placement="floating"
      fill="outline"
      mode="md"
      autocomplete="street-address"
      :maxlength="255"
      :error-text="errorOf('address')"
      :class="invalid('address')"
      @ion-input="set('address', $event.detail.value)"
    />
    <ion-input
      data-testid="oo-delivery-postal-code"
      class="ion-margin-bottom"
      name="delivery.postal_code"
      :value="details.postal_code"
      :label="t('online_order.delivery.postalCode')"
      label-placement="floating"
      fill="outline"
      mode="md"
      autocomplete="postal-code"
      :maxlength="10"
      :error-text="errorOf('postal_code')"
      :class="invalid('postal_code')"
      @ion-input="set('postal_code', $event.detail.value)"
    />
  </template>
  <TimeField
    :model-value="details.time"
    testid="oo-pickup-time"
    :name="`${block}.time`"
    :label="t(`online_order.${block}.time`)"
    :minute-step="5"
    required
    :error-text="errorOf('time')"
    @update:model-value="set('time', $event)"
  />
</template>
