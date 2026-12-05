<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';
import { shallowRef } from 'vue';

import type { ReportRowOut } from '../operations';
import './reports-list.css';

const props = defineProps<{
  report: ReportRowOut;
  canManage: boolean;
  calculated: string;
}>();
const emit = defineEmits<{
  open: [report: ReportRowOut];
  rename: [report: ReportRowOut];
  duplicate: [report: ReportRowOut];
  delete: [report: ReportRowOut];
}>();
const menuOpen = shallowRef(false);
// What was picked runs once the menu has gone: a dialog opened while it still closes loses the keyboard to it.
let picked: 'rename' | 'duplicate' | 'delete' | undefined;

function choose(action: 'rename' | 'duplicate' | 'delete'): void {
  picked = action;
  menuOpen.value = false;
}

function dismissed(): void {
  const action = picked;
  picked = undefined;
  if (action === 'rename') emit('rename', props.report);
  else if (action === 'duplicate') emit('duplicate', props.report);
  else if (action === 'delete') emit('delete', props.report);
}
</script>

<template>
  <article
    class="report-card ep-surface"
    :data-report-id="report.id"
  >
    <header class="report-card__head">
      <h2 class="report-card__title">
        <ion-button
          class="report-card__open"
          fill="clear"
          :data-testid="`report-open-${report.id}`"
          :aria-label="$t('reports.card.open', { title: report.title })"
          :title="report.title"
          @click="emit('open', report)"
        >
          {{ report.title }}
        </ion-button>
      </h2>
      <ion-button
        v-if="canManage"
        fill="clear"
        class="report-card__menu-button"
        :data-testid="`report-menu-${report.id}`"
        :aria-label="$t('reports.card.actions')"
        :title="$t('reports.card.actions')"
        :aria-expanded="menuOpen"
        aria-haspopup="menu"
        @click="menuOpen = !menuOpen"
      >
        <HubIcon
          slot="icon-only"
          name="ion:ellipsis-vertical"
        />
      </ion-button>
    </header>
    <p class="report-card__meta">
      {{ $t('reports.card.blocks', { count: report.blocks }, report.blocks) }}
    </p>
    <p class="report-card__meta">
      {{ $t('reports.card.savedBy', { name: report.saved_by }) }}
    </p>
    <p class="report-card__meta">
      {{ calculated ? $t('reports.card.calculated', { at: calculated }) : $t('reports.card.neverCalculated') }}
    </p>
    <ion-popover
      :is-open="menuOpen"
      :aria-label="$t('reports.card.actions')"
      @will-dismiss="menuOpen = false"
      @did-dismiss="dismissed"
    >
      <ion-list
        class="report-card__menu"
        role="menu"
      >
        <ion-item
          button
          role="menuitem"
          :data-testid="`report-rename-${report.id}`"
          @click="choose('rename')"
        >
          <HubIcon
            slot="start"
            name="ion:create-outline"
          />
          <ion-label>{{ $t('reports.card.rename') }}</ion-label>
        </ion-item>
        <ion-item
          button
          role="menuitem"
          :data-testid="`report-duplicate-${report.id}`"
          @click="choose('duplicate')"
        >
          <HubIcon
            slot="start"
            name="ion:copy-outline"
          />
          <ion-label>{{ $t('reports.card.duplicate') }}</ion-label>
        </ion-item>
        <ion-item
          button
          role="menuitem"
          color="danger"
          :data-testid="`report-delete-${report.id}`"
          @click="choose('delete')"
        >
          <HubIcon
            slot="start"
            name="ion:trash-outline"
          />
          <ion-label>{{ $t('reports.card.delete') }}</ion-label>
        </ion-item>
      </ion-list>
    </ion-popover>
  </article>
</template>
