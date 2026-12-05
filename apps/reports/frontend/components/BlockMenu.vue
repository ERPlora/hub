<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';
import { shallowRef } from 'vue';

import type { BlockOut, ChartKind, ChartView } from '../operations';
import { CHART_ICONS } from '../lib/outputs';
import './report-block.css';

withDefaults(defineProps<{
  block: BlockOut;
  first: boolean;
  last: boolean;
  views?: ChartKind[];
  chartView?: ChartView;
  folded?: boolean;
  canExportCsv?: boolean;
  pinnable?: boolean;
}>(), { views: () => [], chartView: '', folded: false, canExportCsv: false, pinnable: false });
const emit = defineEmits<{
  edit: [];
  chart: [block: BlockOut, chart: ChartView];
  data: [];
  code: [];
  csv: [];
  duplicate: [block: BlockOut];
  up: [block: BlockOut];
  down: [block: BlockOut];
  home: [block: BlockOut, pinned: boolean];
  delete: [block: BlockOut];
}>();
const open = shallowRef(false);
// What was picked runs once the menu has gone: moving its block, or opening a dialog, while it still closes would leave
// its focus trap holding the keyboard on an option nobody sees.
let picked: (() => void) | undefined;

function pick(action: () => void): void {
  picked = action;
  open.value = false;
}

function dismissed(): void {
  const action = picked;
  picked = undefined;
  action?.();
}
</script>

<template>
  <ion-button
    class="block-menu__toggle"
    fill="clear"
    :data-testid="`block-${block.id}-menu`"
    :aria-label="$t('reports.block.menu')"
    :title="$t('reports.block.menu')"
    aria-haspopup="menu"
    :aria-expanded="open"
    @click="open = !open"
  >
    <HubIcon
      slot="icon-only"
      name="ion:ellipsis-vertical"
    />
  </ion-button>
  <ion-popover
    :is-open="open"
    :aria-label="$t('reports.block.menu')"
    @will-dismiss="open = false"
    @did-dismiss="dismissed"
  >
    <ion-list
      class="block-menu__list"
      role="menu"
    >
      <ion-item
        v-for="view in folded ? views : []"
        :key="view"
        button
        role="menuitem"
        :data-testid="`block-${block.id}-chart-${view}`"
        :aria-current="chartView === view ? 'true' : undefined"
        @click="pick(() => emit('chart', block, view))"
      >
        <HubIcon
          slot="start"
          :name="CHART_ICONS[view]"
        />
        <ion-label>{{ $t(`reports.block.charts.${view}`) }}</ion-label>
        <HubIcon
          v-if="chartView === view"
          slot="end"
          name="ion:checkmark-outline"
        />
      </ion-item>
      <ion-item
        v-if="folded && views.length"
        button
        role="menuitem"
        :data-testid="`block-${block.id}-data`"
        @click="pick(() => emit('data'))"
      >
        <HubIcon
          slot="start"
          name="ion:file-tray-outline"
        />
        <ion-label>{{ $t('reports.block.data') }}</ion-label>
      </ion-item>
      <ion-item
        v-if="folded"
        button
        role="menuitem"
        :data-testid="`block-${block.id}-code`"
        @click="pick(() => emit('code'))"
      >
        <HubIcon
          slot="start"
          name="ion:code-slash-outline"
        />
        <ion-label>{{ $t('reports.block.code') }}</ion-label>
      </ion-item>
      <ion-item
        v-if="canExportCsv"
        button
        role="menuitem"
        :data-testid="`block-${block.id}-csv`"
        @click="pick(() => emit('csv'))"
      >
        <HubIcon
          slot="start"
          name="ion:download-outline"
        />
        <ion-label>{{ $t('reports.block.csv') }}</ion-label>
      </ion-item>
      <ion-item
        button
        role="menuitem"
        :data-testid="`block-${block.id}-edit`"
        @click="pick(() => emit('edit'))"
      >
        <HubIcon
          slot="start"
          name="ion:create-outline"
        />
        <ion-label>{{ $t('reports.block.change') }}</ion-label>
      </ion-item>
      <ion-item
        button
        role="menuitem"
        :data-testid="`block-${block.id}-duplicate`"
        @click="pick(() => emit('duplicate', block))"
      >
        <HubIcon
          slot="start"
          name="ion:copy-outline"
        />
        <ion-label>{{ $t('reports.block.duplicate') }}</ion-label>
      </ion-item>
      <ion-item
        button
        role="menuitem"
        :disabled="first"
        :data-testid="`block-${block.id}-up`"
        @click="pick(() => emit('up', block))"
      >
        <HubIcon
          slot="start"
          name="ion:chevron-up-outline"
        />
        <ion-label>{{ $t('reports.block.up') }}</ion-label>
      </ion-item>
      <ion-item
        button
        role="menuitem"
        :disabled="last"
        :data-testid="`block-${block.id}-down`"
        @click="pick(() => emit('down', block))"
      >
        <HubIcon
          slot="start"
          name="ion:chevron-down-outline"
        />
        <ion-label>{{ $t('reports.block.down') }}</ion-label>
      </ion-item>
      <ion-item
        v-if="pinnable"
        button
        role="menuitem"
        :data-testid="`block-${block.id}-home`"
        @click="pick(() => emit('home', block, !block.pinned))"
      >
        <HubIcon
          slot="start"
          :name="block.pinned ? 'ion:close-circle-outline' : 'ion:home-outline'"
        />
        <ion-label>{{ $t(block.pinned ? 'reports.block.unpin' : 'reports.block.pin') }}</ion-label>
      </ion-item>
      <ion-item
        button
        role="menuitem"
        color="danger"
        :data-testid="`block-${block.id}-delete`"
        @click="pick(() => emit('delete', block))"
      >
        <HubIcon
          slot="start"
          name="ion:trash-outline"
        />
        <ion-label>{{ $t('reports.block.delete') }}</ion-label>
      </ion-item>
    </ion-list>
  </ion-popover>
</template>
