<script setup lang="ts">
// The page of a new automation (`/flow/automations/new`): blank, or the assistant's draft of the link (`?draft=<id>`),
// on the tab of the link (`?tab=`).
// Ionic keeps this page mounted under the screens opened over it, and opening a new automation again shows this same
// page. What it showed was discarded on the way out, so it goes once the page is out of sight, and back on view the page
// starts again from the address it is opened at.
import { AppPage } from '@erplora/ui/shell';
import { onIonViewDidLeave, onIonViewWillEnter } from '@ionic/vue';
import { ref, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import NewFlowBody from '../components/NewFlowBody.vue';
import { provideBusinessClock } from '../composables/usePhrasing';

const HERE = '/flow/automations/new';

provideBusinessClock();
const route = useRoute();

function addressed(): { draft: string; tab: string } {
  const { draft, tab } = route.query;
  return { draft: typeof draft === 'string' ? draft : '', tab: typeof tab === 'string' ? tab : 'steps' };
}
const opened = shallowRef(addressed());
const onView = ref(true);
/** Out of sight until the address is back here: Ionic tells the page it is on view again sometimes before that. */
let away = false;
onIonViewDidLeave(() => {
  away = true;
  onView.value = false;
});
onIonViewWillEnter(() => (onView.value = true));
watch(
  () => route.fullPath,
  () => {
    if (!away || route.path !== HERE) return;
    away = false;
    opened.value = addressed();
  },
);
</script>

<template>
  <AppPage
    :title="$t('flow.list.new')"
  >
    <NewFlowBody
      v-if="onView"
      :key="`${opened.draft}?${opened.tab}`"
      :draft-id="opened.draft"
      :tab="opened.tab"
    />
  </AppPage>
</template>
