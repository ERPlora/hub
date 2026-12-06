<script setup lang="ts">
// The help window of the screen in view, beside the pane: one for every page Ionic keeps mounted, and it outlives the
// bar's «⋮». The bar's «?» that asks for it is base's piece of the topbar (HelpButton).
import { useMyApps } from '@erplora/ui/shell';
import { computed, watch } from 'vue';

import { helpOpen, PLATFORM, PLATFORM_NAME, useScreenHelp } from '../lib/help';

import HelpWindow from './HelpWindow.vue';

const apps = useMyApps();
const { app, available } = useScreenHelp();
const current = computed(() => apps.value.find((candidate) => candidate.id === app.value));
const icon = computed(() => current.value?.icon ?? 'ion:help-circle-outline');
const appName = computed(() => current.value?.name ?? (app.value === PLATFORM ? PLATFORM_NAME : (app.value ?? '')));

watch(app, () => {
  helpOpen.value = false;
});
</script>

<template>
  <HelpWindow
    v-if="available && app"
    v-model:open="helpOpen"
    :app="app"
    :app-name="appName"
    :icon="icon"
  />
</template>
