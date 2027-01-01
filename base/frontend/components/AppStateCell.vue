<script setup lang="ts">
// An app's state in the Apps table, apart from its switch: the pill, whether the country requires the app, «Upgrade
// plan» or «Retry» when they apply and, under them, why the switch cannot move. Its column may wait under the row.
import { StatusPill } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { appStateLabel, appStateTone, type AppsTableState, appWhy, offersRetry, offersUpgrade } from '../lib/apps-table';
import type { AppOut } from '../../../frontend/generated/operation-types/base';

const props = defineProps<{
  row: AppOut;
  table: AppsTableState;
  /** «Mandatory in Spain». */
  mandatory: string;
}>();

const emit = defineEmits<{ action: [id: 'plans' | 'retry'] }>();

const why = computed(() => appWhy(props.table, props.row));
const buyName = computed(() => props.table.t('base.appsPage.buyApp', { app: props.row.name }));
const retryName = computed(() => props.table.t('base.appsPage.toggle.retryApp', { app: props.row.name }));
</script>

<template>
  <div class="app-state">
    <div class="app-state__line">
      <StatusPill
        size="sm"
        data-testid="apps-state"
        :tone="appStateTone(row)"
        :label="appStateLabel(table.t, row)"
      />
      <StatusPill
        v-if="row.mandatory"
        size="sm"
        data-testid="apps-mandatory"
        tone="info"
        :label="mandatory"
      />
      <ion-button
        v-if="offersUpgrade(table, row)"
        size="small"
        fill="outline"
        :data-testid="`apps-row-${row.id}-plans`"
        :aria-label="buyName"
        :title="buyName"
        @click.stop="emit('action', 'plans')"
      >
        <HubIcon
          slot="start"
          name="ion:storefront-outline"
        />
        {{ table.t('base.appsPage.buy') }}
      </ion-button>
      <ion-button
        v-if="offersRetry(table, row)"
        size="small"
        fill="outline"
        :data-testid="`apps-row-${row.id}-retry`"
        :disabled="table.pending !== null"
        :aria-label="retryName"
        :title="retryName"
        @click.stop="emit('action', 'retry')"
      >
        <HubIcon
          slot="start"
          name="ion:refresh-outline"
        />
        {{ table.t('base.appsPage.toggle.retry') }}
      </ion-button>
    </div>
    <span
      v-if="why"
      data-testid="apps-why"
      :class="['app-state__why', `app-state__why--${why.tone}`]"
    >{{ why.text }}</span>
  </div>
</template>

<style scoped>
.app-state { flex: 1 1 0; min-width: 0; }
.app-state__line { display: flex; flex-wrap: wrap; align-items: center; gap: 0.375rem; }
/* The reason wraps in the width its column has. The table measures it as 15rem and never as its whole sentence, so the
   column neither grows to it nor lends its room to another. */
.app-state__why { display: block; margin-top: 0.25rem; contain: inline-size; contain-intrinsic-inline-size: 15rem; color: var(--ep-text-muted); font-size: 12px; line-height: 1.35; }
.app-state__why--danger { color: var(--ep-danger-text, var(--ion-color-danger)); }
</style>
