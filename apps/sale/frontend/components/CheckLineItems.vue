<script lang="ts">
/** A line of a check as another app reads it from Sales (Redsys's `CheckLineOut`). Quantity in decimal text. */
export interface CheckLine {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  modifiers: string[];
  components: string[];
  is_child: boolean;
  amount: number;
}
</script>

<script setup lang="ts">
// The items of a check's lines, read-only, inside the list of whoever shows them: each line with its quantity, what
// it comes with and its amount; an option charged on a line of its own goes under its dish.
import { formatMoney, type Money, orderTicketQuantity } from '@erplora/ui/components';
import { IonItem, IonLabel, IonNote } from '@ionic/vue';

import { useLocale } from '../composables/useT';

const props = defineProps<{ lines: CheckLine[]; money: Money | undefined; testid: string }>();
const locale = useLocale();

const served = (line: CheckLine): string => [...line.modifiers, ...line.components].join(', ');
const amount = (line: CheckLine): string => formatMoney(line.amount, locale.value, props.money);
</script>

<template>
  <ion-item
    v-for="line in lines"
    :key="line.id"
    :class="{ 'ion-padding-start': line.is_child }"
    :data-child="String(line.is_child)"
    :data-testid="`${testid}-${line.id}`"
  >
    <ion-label class="ion-text-wrap">
      <h3>{{ orderTicketQuantity(line.quantity, line.unit, locale) }} {{ line.name }}</h3>
      <p v-if="served(line)">
        {{ served(line) }}
      </p>
    </ion-label>
    <ion-note slot="end">
      {{ amount(line) }}
    </ion-note>
  </ion-item>
</template>
