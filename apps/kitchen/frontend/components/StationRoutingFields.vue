<script setup lang="ts">
// The two selections of a station's window (WORKBOOK «Pantallas · Estaciones»; KITCHEN-F04): «Categories it receives»
// and «Single products» of Inventory's catalogue, several at once, waiting while the catalogue loads; a note when it
// could not be read; and, in line under them, what the ticks move from another station or leave without one.
import { InlineFeedback } from '@erplora/ui/components';
import { IonNote, IonSelect, IonSelectOption } from '@ionic/vue';

import type { CatalogState, Picked, RoutingKind, RoutingOption } from '../composables/useStationRouting';
import { useT } from '../composables/useT';

defineProps<{
  options: Record<RoutingKind, RoutingOption[]>;
  picked: Picked;
  state: CatalogState;
  notices: string[];
}>();

const emit = defineEmits<{ pick: [kind: RoutingKind, ids: string[]] }>();

const t = useT();
const KINDS: readonly RoutingKind[] = ['categories', 'products'];

function pick(kind: RoutingKind, value: unknown): void {
  emit('pick', kind, Array.isArray(value) ? value.map(String) : []);
}
</script>

<template>
  <ion-select
    v-for="kind in KINDS"
    :key="kind"
    :data-testid="`kitchen-station-form-${kind}`"
    :value="picked[kind]"
    :label="t(`kitchen.stations.form.${kind}`)"
    label-placement="floating"
    fill="outline"
    mode="md"
    interface="popover"
    multiple
    :disabled="state !== 'ready'"
    @ion-change="pick(kind, $event.detail.value)"
  >
    <ion-select-option
      v-for="option in options[kind]"
      :key="option.value"
      :value="option.value"
    >
      {{ option.label }}
    </ion-select-option>
  </ion-select>
  <ion-note
    v-if="state === 'failed'"
    color="danger"
    role="alert"
    data-testid="kitchen-station-form-catalog-error"
  >
    {{ t('kitchen.stations.form.catalogFailed') }}
  </ion-note>
  <InlineFeedback
    v-if="notices.length"
    tone="info"
    role="status"
    data-testid="kitchen-station-form-routing-notice"
  >
    <div
      v-for="notice in notices"
      :key="notice"
      data-testid="kitchen-station-form-routing-notice-line"
    >
      {{ notice }}
    </div>
  </InlineFeedback>
</template>
