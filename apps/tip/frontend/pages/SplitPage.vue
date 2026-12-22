<script setup lang="ts">
// Tips → Tip pooling (TIP-F08 to TIP-F10; WORKBOOK «Pantallas · Reparto»): «Rules», how the day's tips are shared, and
// «Preview», what each person would get on a day under them.
import { AppPage } from '@erplora/ui/shell';
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';

import { useAddressChoice } from '../../../../base/frontend/lib/address-choice';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import SplitPreview from '../components/SplitPreview.vue';
import SplitRules from '../components/SplitRules.vue';

type View = 'rules' | 'preview';
const VIEWS: readonly View[] = ['rules', 'preview'];

const tabs = useAppTabs('tip');
/** «Rules» takes the preview's day out of the address with it: the rules have no day. */
const view = useAddressChoice('view', VIEWS, { alongside: (next): Record<string, null> => (next === 'rules' ? { day: null } : {}) });

function pick(value: unknown): void {
  if (VIEWS.includes(value as View)) view.value = value as View;
}
</script>

<template>
  <AppPage
    :title="$t('tip.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('tip.tabs.label')"
  >
    <ion-segment
      class="ion-margin-bottom"
      data-testid="tip-split-view"
      :value="view"
      :aria-label="$t('tip.split.views.label')"
      @ion-change="pick($event.detail.value)"
    >
      <ion-segment-button
        v-for="value in VIEWS"
        :key="value"
        :value="value"
        :data-testid="`tip-split-view-${value}`"
      >
        <ion-label>{{ $t(`tip.split.views.${value}`) }}</ion-label>
      </ion-segment-button>
    </ion-segment>
    <SplitRules v-if="view === 'rules'" />
    <SplitPreview v-else />
  </AppPage>
</template>
