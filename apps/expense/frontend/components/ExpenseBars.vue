<script setup lang="ts">
import { InlineFeedback, type StatCardTone } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonSkeletonText } from '@ionic/vue';
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

/** One row: its name, its amount (the bar) and the amount as the page writes it; with `to`, the row opens it. */
export interface ExpenseBar {
  key: string;
  label: string;
  value: number | null;
  text: string;
  to?: RouteLocationRaw;
}

const props = defineProps<{ items: readonly ExpenseBar[]; tone: StatCardTone; testid: string; emptyLabel: string; loading?: boolean; error?: boolean }>();
const emit = defineEmits<{ retry: [] }>();
const largest = computed(() => Math.max(1, ...props.items.map((item) => item.value ?? 0)));

function width(item: ExpenseBar): string {
  return `${Math.round(((item.value ?? 0) / largest.value) * 10000) / 100}%`;
}
</script>

<template>
  <ion-skeleton-text
    v-if="loading"
    animated
    class="expense-bars__bone"
  />
  <InlineFeedback
    v-else-if="error"
    tone="danger"
  >
    {{ $t('expense.balance.loadError') }}
    <template #actions>
      <ion-button
        fill="clear"
        :data-testid="`${testid}-retry`"
        @click="emit('retry')"
      >
        {{ $t('expense.live.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>
  <p
    v-else-if="!items.length"
    class="expense-bars__empty"
  >
    {{ emptyLabel }}
  </p>
  <ul
    v-else
    class="expense-bars"
    role="list"
    :style="{ '--expense-bars-tone': `var(--ep-data-${tone})` }"
  >
    <li
      v-for="item in items"
      :key="item.key"
    >
      <component
        :is="item.to ? 'RouterLink' : 'div'"
        class="expense-bars__row"
        :to="item.to"
        :data-testid="`${testid}-${item.key}`"
      >
        <span class="expense-bars__name">{{ item.label }}</span>
        <span
          class="expense-bars__track"
          aria-hidden="true"
        ><span
          class="expense-bars__fill"
          :style="{ width: width(item) }"
        /></span>
        <span class="expense-bars__value">{{ item.text }}</span>
        <HubIcon
          v-if="item.to"
          class="expense-bars__go"
          name="ion:chevron-forward-outline"
        />
      </component>
    </li>
  </ul>
</template>

<style scoped>
.expense-bars {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.expense-bars__row {
  display: grid;
  grid-template-columns: minmax(7rem, 1.1fr) minmax(4rem, 1.4fr) auto 16px;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 4px 6px;
  border-radius: var(--ep-radius);
  color: inherit;
  font-size: 0.875rem;
  text-decoration: none;
}
a.expense-bars__row:hover {
  background: var(--ep-primary-tint);
}
a.expense-bars__row:focus-visible {
  outline: 3px solid var(--ep-primary-text);
  outline-offset: 1px;
}
.expense-bars__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.expense-bars__track {
  height: 8px;
  border-radius: 4px;
  background: var(--ep-surface-muted);
}
.expense-bars__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--expense-bars-tone);
}
.expense-bars__value {
  font-variant-numeric: tabular-nums;
  font-weight: 650;
  white-space: nowrap;
}
.expense-bars__go {
  color: var(--ep-text-muted);
  font-size: 16px;
}
.expense-bars__empty {
  margin: 0;
  padding-block: 1.5rem;
  color: var(--ep-text-muted);
  font-size: 0.875rem;
  text-align: center;
}
.expense-bars__bone {
  height: 10rem;
  margin: 0;
  border-radius: var(--ep-radius-md);
}
/* Narrow (a phone, or a column of the tablet): the name and its amount on a line, the bar under them, so a long name
   («Reparaciones y mantenimiento») is read whole. */
@container (max-width: 40rem) {
  .expense-bars__row {
    grid-template-columns: minmax(0, 1fr) auto 16px;
    row-gap: 6px;
    padding-block: 8px;
  }
  .expense-bars__name {
    white-space: normal;
  }
  .expense-bars__track {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}
</style>
